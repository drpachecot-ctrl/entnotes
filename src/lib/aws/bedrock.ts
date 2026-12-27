import {
  BedrockRuntimeClient,
  ConverseCommand,
} from "@aws-sdk/client-bedrock-runtime";
import type {
  ClinicalNote,
  ClinicalTask,
  CompletedScaleRecord,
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
  completedScales?: CompletedScaleRecord[];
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
3. Los CUESTIONARIOS, ESCALAS E INFORMES realizados en la consulta de hoy (Epworth/ESS, PSQ, STOP-BANG, SNOT-22, NOSE, VHI-10, RSI, Pedi-EAT-10, NFL, FEES).
4. Las entidades y códigos clínicos extraídos por Amazon Comprehend Medical (cuando estén disponibles).

Reglas clínicas estrictas:
- ANAMNESIS EN FORMATO MÉDICO FORMAL (OBLIGATORIO): En la sección de Motivo de Consulta / Anamnesis / Enfermedad Actual / Evolución, redacta SIEMPRE una anamnesis clínica concisa en tercera persona con terminología semiológica ORL formal (ej. "Paciente escolar de 5 años que consulta por cuadro de ronquido habitual nocturno, pausas respiratorias presenciadas y respiración bucal de 4 meses de evolución, asociado a episodios recurrentes de otitis media aguda e hipoacusia subjetiva."). PROHIBIDO transcribir diálogo, citas textuales o relatos literales de los padres o del paciente (no escribas "la mamá refiere que al principio...", "el padre dice que...", ni frases coloquiales literales). Traduce las expresiones coloquiales a semiología médica precisa (ej. "se atraganta con agua" -> "episodios de tos y atragantamiento con líquidos claros"; "sube mucho el volumen de la tele" -> "sospecha de hipoacusia con repercusión conductual"; "bultitos en el cuello" -> "adenopatías cervicales palpables").
- Usa la HISTORIA PREVIA como contexto para desambiguar y corregir términos técnicos ORL mal captados por el reconocimiento de voz (ej. lateralidad OD/OI, nombres de cirugías, fármacos o estudios previos como FEES, NFL, TC SPN, Brodsky).
- Distingue claramente los antecedentes/hallazgos de la HISTORIA PREVIA respecto a los hallazgos y decisiones de la CONSULTA DE HOY, reflejando la evolución clínica.
- ANAMNESIS CON ESCALAS (OBLIGATORIO): Si hay cuestionarios o escalas adjuntas (Epworth/ESS, PSQ, STOP-BANG, SNOT-22, NOSE, VHI-10, RSI, Pedi-EAT-10), DEBES incorporar explícitamente sus resultados (nombre de la escala, puntaje exacto, subescalas relevantes e interpretación) dentro de la sección de Anamnesis / Motivo de Consulta y Enfermedad Actual. Si hay informes endoscópicos (NFL o FEES), integra sus hallazgos en Examen Físico / Estudios.
- HIPÓTESIS DIAGNÓSTICA INTEGRADA (OBLIGATORIO): DEBES tomar en cuenta activamente los puntajes de las escalas y cuestionarios junto con la entrevista y el examen físico al formular la Impresión / Hipótesis Diagnóstica y justificar la conducta terapéutica (por ejemplo: PSQ >= 0.33 apoya sospecha de SAHOS pediátrico; ESS >= 13 o STOP-BANG >= 5 apoya SAHOS adulto; SNOT-22 > 50 o NOSE >= 55 cuantifica severidad nasosinusal; VHI-10 > 11 y RSI > 13 orientan a disfonía significativa y reflujo faringolaríngeo; Pedi-EAT-10 >= 4 y FEES PAS/Murray orientan a disfagia orofaríngea y riesgo de aspiración).
- NO inventes hallazgos de otoscopía, rinoscopía, NFL, FEES ni dosis que no figuren en la consulta, las escalas o la historia previa.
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
${params.transcript || "(Sin transcripción de voz; basar en las escalas/cuestionarios e historia previa)"}

${
  params.completedScales && params.completedScales.length > 0
    ? `--- CUESTIONARIOS, ESCALAS E INFORMES DE ESTA CONSULTA (INCLUIR EN ANAMNESIS Y USAR EN HIPÓTESIS DIAGNÓSTICA) ---\n${params.completedScales
        .map((s) => s.summaryText || `${s.acronym} (${s.title}): ${s.scoreDisplay} — ${s.interpretation}`)
        .join("\n\n")}\n\n`
    : ""
}${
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
  completedScales?: CompletedScaleRecord[];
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
  params.completedScales && params.completedScales.length > 0
    ? `--- CUESTIONARIOS, ESCALAS E INFORMES DE HOY ---\n${params.completedScales
        .map((s) => s.summaryText || `${s.acronym}: ${s.scoreDisplay} — ${s.interpretation}`)
        .join("\n\n")}\n\n`
    : ""
}${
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
