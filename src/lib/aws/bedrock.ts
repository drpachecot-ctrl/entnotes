import {
  BedrockRuntimeClient,
  ConverseCommand,
} from "@aws-sdk/client-bedrock-runtime";
import type {
  ClinicalNote,
  ClinicalTask,
  ComprehendMedicalResult,
  ConsultationLanguage,
  NoteTemplateId,
} from "@/types/clinical";
import { DEFAULT_SPECIALTY, getTemplateById } from "@/lib/templates";
import { getAwsClientOptions, getAwsRuntimeConfig } from "./config";

interface BedrockNotePayload {
  title: string;
  summary: string;
  sections: Array<{ id?: string; title: string; content: string }>;
  tasks: Array<{
    text: string;
    category?: "rx" | "lab" | "followup" | "referral" | "education";
  }>;
}

function extractJsonObject(raw: string): BedrockNotePayload {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : raw.trim();
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end === -1) {
    throw new Error("La respuesta de Bedrock no contenía un JSON válido.");
  }
  return JSON.parse(candidate.slice(start, end + 1)) as BedrockNotePayload;
}

function sanitizePlainClinicalText(text: string): string {
  return text
    .replace(/^#{1,6}\s*/gm, "") // quita hashtags de encabezados
    .replace(/^\s*[-*_]{3,}\s*$/gm, "") // quita líneas separadoras --- o ***
    .replace(/\*\*(.*?)\*\*/g, "$1") // quita negritas **texto**
    .replace(/__(.*?)__/g, "$1") // quita __texto__
    .replace(/(^|\s)\*([^*\n]+)\*(?=\s|[.,;:!?]|$)/g, "$1$2") // quita cursivas *texto*
    .replace(/`([^`]+)`/g, "$1") // quita backticks
    .replace(/^\s*\*\s+/gm, "- ") // convierte viñetas * en guion simple -
    .replace(/\p{Extended_Pictographic}/gu, "") // quita emojis
    .replace(/\uFE0F/g, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export async function generateClinicalNoteWithBedrock(params: {
  transcript: string;
  contextNotes?: string;
  specialty?: string;
  language?: ConsultationLanguage;
  templateId: NoteTemplateId;
  comprehend: ComprehendMedicalResult;
  customInstructions?: string;
}): Promise<ClinicalNote> {
  const cfg = getAwsRuntimeConfig();
  const client = new BedrockRuntimeClient(getAwsClientOptions());
  const template = getTemplateById(params.templateId);
  const specialty = params.specialty || DEFAULT_SPECIALTY;

  const entitySummary = {
    conditions: params.comprehend.entities
      .filter((e) => e.category === "MEDICAL_CONDITION")
      .slice(0, 25)
      .map((e) => ({
        text: e.text,
        traits: e.traits.map((t) => t.name),
        score: Number(e.score.toFixed(2)),
      })),
    medications: params.comprehend.entities
      .filter((e) => e.category === "MEDICATION")
      .slice(0, 20)
      .map((e) => ({
        text: e.text,
        attributes: e.attributes.map((a) => `${a.type}: ${a.text}`),
      })),
    procedures: params.comprehend.entities
      .filter((e) => e.category === "TEST_TREATMENT_PROCEDURE")
      .slice(0, 20)
      .map((e) => e.text),
    icd10: params.comprehend.icd10.slice(0, 12).map((c) => ({
      code: c.code,
      description: c.description,
      entity: c.entityText,
    })),
    rxNorm: params.comprehend.rxNorm.slice(0, 12).map((c) => ({
      code: c.code,
      description: c.description,
      dosage: c.dosage,
      frequency: c.frequency,
    })),
  };

  const systemPrompt = `Eres un escribiente médico especialista en Otorrinolaringología (ORL).
Tu tarea es redactar una nota clínica precisa, estructurada y lista para historia clínica en español, basándote EXCLUSIVAMENTE en:
1. La HISTORIA PREVIA pegada por el médico (antecedentes, cirugías previas, estudios anteriores, medicación habitual).
2. La TRANSCRIPCIÓN de la consulta de hoy (que puede provenir de dictado de voz en vivo).
3. Las entidades y códigos clínicos extraídos por Amazon Comprehend Medical.

Reglas clínicas estrictas:
- Usa la HISTORIA PREVIA como contexto para desambiguar y corregir términos técnicos ORL mal captados por el reconocimiento de voz (ej. lateralidad OD/OI, nombres de cirugías, fármacos o estudios previos como FEES, NFL, TC SPN, Brodsky).
- Distingue claramente los antecedentes/hallazgos de la HISTORIA PREVIA respecto a los hallazgos y decisiones de la CONSULTA DE HOY, reflejando la evolución clínica.
- NO inventes hallazgos de otoscopía, rinoscopía, NFL, FEES ni dosis que no figuren en la consulta o la historia previa.
- Respeta rigurosamente las negaciones (ej. "niega fiebre", "sin epistaxis", "sin aspiración con néctar").
- Incorpora los códigos ICD-10-CM relevantes cuando correspondan al diagnóstico.
- Redacta el texto en español plano y limpio: NO uses asteriscos (**), hashtags (#) ni emojis dentro de los campos de texto.
- Responde ÚNICAMENTE con un objeto JSON válido con esta estructura exacta:
{
  "title": "Título clínico breve del encuentro ORL",
  "summary": "Resumen ejecutivo de 1-2 frases",
  "sections": [
    { "id": "sec-1", "title": "Nombre de la sección", "content": "Contenido clínico claro y preciso" }
  ],
  "tasks": [
    { "text": "Acción concreta (receta, estudio ORL, derivación fonoaudiología, control)", "category": "rx | lab | followup | referral | education" }
  ]
}`;

  const userPrompt = `Especialidad: ${specialty}
Plantilla ORL seleccionada: ${template.label}
Secciones esperadas: ${template.sectionTitles.join(" | ")}
Guía clínica de la plantilla: ${template.promptGuidance}
${
  params.customInstructions?.trim()
    ? `Instrucciones adicionales del médico: ${params.customInstructions.trim()}\n`
    : ""
}
${
  params.contextNotes?.trim()
    ? `--- HISTORIA PREVIA DEL PACIENTE (USAR COMO CONTEXTO PARA INTERPRETAR LA TRANSCRIPCIÓN Y EVOLUCIÓN) ---\n${params.contextNotes.trim()}\n\n`
    : ""
}--- TRANSCRIPCIÓN DE LA CONSULTA DE HOY ---
${params.transcript}

${
  params.comprehend.entities.length > 0
    ? `--- ENTIDADES Y CÓDIGOS DE AMAZON COMPREHEND MEDICAL ---\n${JSON.stringify(entitySummary, null, 2)}`
    : `--- MODO RÁPIDO (SIN COMPREHEND MEDICAL) ---\nRedacta la nota clínica directamente a partir de la transcripción y la Historia Previa, sin inventar códigos ICD-10 ni datos que no estén presentes.`
}

Devuelve solo el JSON.`;

  const response = await client.send(
    new ConverseCommand({
      modelId: cfg.bedrockModelId,
      system: [{ text: systemPrompt }],
      messages: [
        {
          role: "user",
          content: [{ text: userPrompt }],
        },
      ],
      inferenceConfig: {
        temperature: 0.2,
        maxTokens: 2500,
      },
    })
  );

  const outputText =
    response.output?.message?.content
      ?.map((block) => ("text" in block ? block.text : ""))
      .join("\n") ?? "";

  const parsed = extractJsonObject(outputText);

  const sections = (parsed.sections ?? []).map((sec, idx) => ({
    id: sec.id || `sec-${idx + 1}`,
    title: sanitizePlainClinicalText(
      sec.title || template.sectionTitles[idx] || `Sección ${idx + 1}`
    ),
    content: sanitizePlainClinicalText(sec.content || ""),
  }));

  const tasks: ClinicalTask[] = (parsed.tasks ?? []).map((t, idx) => ({
    id: `task-${idx + 1}`,
    text: t.text,
    category: t.category || "followup",
    completed: false,
  }));

  return {
    templateId: template.id,
    templateLabel: template.label,
    title: parsed.title || `${template.label} — ${specialty}`,
    summary: parsed.summary || "",
    sections,
    tasks,
    generatedAt: new Date().toISOString(),
    modelUsed: `Amazon Bedrock (${cfg.bedrockModelId})`,
  };
}

export async function askClinicalAssistantWithBedrock(params: {
  question: string;
  transcript: string;
  contextNotes?: string;
  note?: ClinicalNote | null;
  comprehend?: ComprehendMedicalResult | null;
}): Promise<string> {
  const cfg = getAwsRuntimeConfig();
  const client = new BedrockRuntimeClient(getAwsClientOptions());

  const systemPrompt = `Eres el asistente clínico de Otorrinolaringología de ENTNotes.
Ayudas al médico ORL a consultar detalles de la consulta actual e historia previa, redactar documentos derivados (certificados médicos, recetas, indicaciones para padres/pacientes, derivaciones a fonoaudiología o neumonología, pautas postoperatorias) y verificar códigos ICD-10-CM / RxNorm de Amazon Comprehend Medical.

REGLAS ESTRICTAS DE FORMATO (OBLIGATORIAS):
1. Responde SIEMPRE en TEXTO PLANO SIMPLE, limpio y listo para copiar y pegar directamente en Word, historia clínica o un certificado oficial.
2. PROHIBIDO usar Markdown: NO uses asteriscos (* o **), NO uses hashtags (# o ##), NO uses guiones bajos para formato, NO uses líneas divisoras (---) y NO uses comillas invertidas.
3. PROHIBIDO usar emojis o íconos Unicode.
4. Para títulos o encabezados usa simplemente MAYÚSCULAS o texto normal seguido de dos puntos. Para listas usa guiones simples (- ) o números (1., 2.).
5. Basa tus respuestas únicamente en los datos clínicos proporcionados; si falta algún dato (como fecha o DNI para un certificado), deja un espacio limpio entre corchetes como [DNI] o [Fecha].`;

  const contextPayload = `${
    params.contextNotes?.trim()
      ? `--- HISTORIA PREVIA ---\n${params.contextNotes.trim()}\n\n`
      : ""
  }--- TRANSCRIPCIÓN DE HOY ---
${params.transcript}

${
  params.note
    ? `--- NOTA CLÍNICA ACTUAL (${params.note.templateLabel}) ---\n${params.note.sections
        .map((s) => `## ${s.title}\n${s.content}`)
        .join("\n\n")}\n`
    : ""
}
${
  params.comprehend
    ? `--- CÓDIGOS COMPREHEND MEDICAL ---\nICD-10-CM: ${params.comprehend.icd10
        .map((c) => `${c.code} (${c.description})`)
        .join(", ")}\nRxNorm: ${params.comprehend.rxNorm
        .map((r) => `${r.code} ${r.description}`)
        .join(", ")}`
    : ""
}

--- SOLICITUD DEL MÉDICO ---
${params.question}`;

  const response = await client.send(
    new ConverseCommand({
      modelId: cfg.bedrockModelId,
      system: [{ text: systemPrompt }],
      messages: [
        {
          role: "user",
          content: [{ text: contextPayload }],
        },
      ],
      inferenceConfig: {
        temperature: 0.25,
        maxTokens: 1600,
      },
    })
  );

  const raw =
    response.output?.message?.content
      ?.map((block) => ("text" in block ? block.text : ""))
      .join("\n")
      .trim() || "No se obtuvo respuesta del modelo.";

  return sanitizePlainClinicalText(raw);
}
