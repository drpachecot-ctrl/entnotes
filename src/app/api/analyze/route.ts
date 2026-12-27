import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/authServer";
import { getAwsRuntimeConfig } from "@/lib/aws/config";
import { translateSpanishToEnglish } from "@/lib/aws/translate";
import { analyzeWithComprehendMedical } from "@/lib/aws/comprehendMedical";
import { generateClinicalNoteWithBedrock } from "@/lib/aws/bedrock";
import { runDemoAnalysisPipeline } from "@/lib/demo/simulator";
import { DEFAULT_SPECIALTY } from "@/lib/templates";
import type {
  AnalysisResponse,
  CompletedScaleRecord,
  ConsultationLanguage,
  ExecutionMode,
  NoteTemplateId,
  PipelineStepTelemetry,
} from "@/types/clinical";

interface AnalyzeRequestBody {
  transcript: string;
  contextNotes?: string;
  completedScales?: CompletedScaleRecord[];
  specialty?: string;
  language?: ConsultationLanguage;
  templateId?: NoteTemplateId;
  mode?: ExecutionMode;
  useComprehendMedical?: boolean;
  includeOntologies?: boolean;
  detectPhi?: boolean;
  customInstructions?: string;
}

export async function POST(request: Request) {
  const auth = await requireApiAuth();
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const body = (await request.json()) as AnalyzeRequestBody;
    const transcript = body.transcript?.trim() ?? "";
    const completedScales = Array.isArray(body.completedScales)
      ? body.completedScales
      : [];

    if (!transcript && completedScales.length === 0) {
      return NextResponse.json(
        {
          error:
            "Ingresa una transcripción o adjunta al menos una escala/cuestionario para generar la nota.",
        },
        { status: 400 }
      );
    }

    const language: ConsultationLanguage = "es";
    const templateId: NoteTemplateId = body.templateId || "orl_general";
    const specialty = body.specialty || DEFAULT_SPECIALTY;
    const mode: ExecutionMode = body.mode || "auto";
    const contextNotes = body.contextNotes?.trim() || "";
    const awsCfg = getAwsRuntimeConfig();

    if (mode === "aws" && !awsCfg.hasCredentials) {
      return NextResponse.json(
        {
          error:
            "No hay credenciales de AWS configuradas en .env.local. Configura AWS_ACCESS_KEY_ID y AWS_SECRET_ACCESS_KEY o cambia a Modo Demo.",
        },
        { status: 400 }
      );
    }

    const useAws = mode !== "demo" && awsCfg.hasCredentials;

    if (!useAws) {
      const demoResult = runDemoAnalysisPipeline({
        transcript,
        contextNotes,
        completedScales,
        specialty,
        language,
        templateId,
        includeOntologies: body.includeOntologies,
        detectPhi: body.detectPhi,
      });
      return NextResponse.json(demoResult);
    }

    const telemetry: PipelineStepTelemetry[] = [];
    const warnings: string[] = [];

    const useComprehendMedical = body.useComprehendMedical !== false;
    const scalesBlock =
      completedScales.length > 0
        ? `ESCALAS Y CUESTIONARIOS:\n${completedScales
            .map((s) => s.summaryText || `${s.acronym}: ${s.scoreDisplay} - ${s.interpretation}`)
            .join("\n")}`
        : "";
    const textForComprehendSource = [
      contextNotes ? `HISTORIA PREVIA:\n${contextNotes}` : "",
      scalesBlock,
      transcript ? `CONSULTA ACTUAL:\n${transcript}` : "",
    ]
      .filter(Boolean)
      .join("\n\n");

    let comprehend: AnalysisResponse["comprehend"] = {
      sourceLanguage: language,
      translatedTextEn: "",
      entities: [],
      icd10: [],
      rxNorm: [],
      snomedCt: [],
      phi: [],
    };
    let comprehendLive = false;

    if (!useComprehendMedical) {
      telemetry.push({
        step: "comprehend_medical",
        service: "Comprehend Medical (desactivado)",
        status: "skipped",
        durationMs: 0,
        detail: "Modo rápido solo Amazon Bedrock",
      });
    } else {
    const t0 = Date.now();
    try {
      const englishText = await translateSpanishToEnglish(
        textForComprehendSource
      );
      telemetry.push({
        step: "translate",
        service: "Amazon Translate (ES → EN)",
        status: "completed",
        durationMs: Date.now() - t0,
        detail: `${englishText.length} caracteres traducidos a en-US`,
      });

      const t1 = Date.now();
      const { result: liveComprehend, warnings: cmWarnings } =
        await analyzeWithComprehendMedical(englishText, {
          sourceLanguage: language,
          includeOntologies: body.includeOntologies,
          detectPhi: body.detectPhi,
        });
      comprehend = liveComprehend;
      comprehendLive = true;
      warnings.push(...cmWarnings);

      telemetry.push({
        step: "comprehend_medical",
        service: "Amazon Comprehend Medical",
        status: "completed",
        durationMs: Date.now() - t1,
        detail: `${comprehend.entities.length} entidades, ${comprehend.icd10.length} ICD-10-CM, ${comprehend.rxNorm.length} RxNorm, ${comprehend.snomedCt.length} SNOMED CT`,
      });
    } catch (awsNlpErr) {
      const errMsg =
        awsNlpErr instanceof Error ? awsNlpErr.message : String(awsNlpErr);
      const isScpDeny = /service control policy|explicit deny|AccessDenied/i.test(
        errMsg
      );

      if (!isScpDeny) {
        throw awsNlpErr;
      }

      // Si Translate/Comprehend Medical siguen bloqueados por la SCP del Free->Paid Plan,
      // usamos el extractor ORL local como respaldo para que Amazon Bedrock corra en vivo.
      const localFallback = runDemoAnalysisPipeline({
        transcript,
        contextNotes,
        completedScales,
        specialty,
        language,
        templateId,
        includeOntologies: body.includeOntologies,
        detectPhi: body.detectPhi,
      });
      comprehend = localFallback.comprehend;

      telemetry.push({
        step: "translate",
        service: "Amazon Translate (SCP pendiente)",
        status: "error",
        durationMs: Date.now() - t0,
        detail: "Esperando liberación de SCP de AWS Paid Plan",
      });
      telemetry.push({
        step: "comprehend_medical",
        service: "Comprehend Medical (respaldo ORL)",
        status: "simulated",
        durationMs: 0,
        detail: `${comprehend.entities.length} entidades ORL locales mientras AWS libera la SCP`,
      });
      warnings.push(
        "Amazon Bedrock está corriendo EN VIVO en tu cuenta AWS. Amazon Translate y Comprehend Medical aún muestran la política SCP pendiente del cambio a Paid Plan; se usó el extractor ORL local de respaldo y se activarán solos cuando AWS termine de liberar la cuenta."
      );
    }
    }

    const t2 = Date.now();
    let note;
    try {
      note = await generateClinicalNoteWithBedrock({
        transcript,
        contextNotes,
        completedScales,
        specialty,
        language,
        templateId,
        comprehend,
        customInstructions: body.customInstructions,
      });
      telemetry.push({
        step: "bedrock",
        service: `Amazon Bedrock (${awsCfg.bedrockModelId})`,
        status: "completed",
        durationMs: Date.now() - t2,
        detail: `Nota ${note.templateLabel} generada en vivo (${note.sections.length} secciones)`,
      });
    } catch (bedrockErr) {
      const msg =
        bedrockErr instanceof Error ? bedrockErr.message : String(bedrockErr);
      warnings.push(
        `${
          comprehendLive
            ? "Amazon Comprehend Medical se ejecutó en vivo correctamente, pero "
            : ""
        }Amazon Bedrock falló (${msg}). Se generó una nota estructurada local de respaldo.`
      );
      const fallback = runDemoAnalysisPipeline({
        transcript,
        contextNotes,
        completedScales,
        specialty,
        language,
        templateId,
        includeOntologies: body.includeOntologies,
        detectPhi: body.detectPhi,
      });
      note = {
        ...fallback.note,
        modelUsed: "Respaldo estructurado (Bedrock no disponible)",
      };
      telemetry.push({
        step: "bedrock",
        service: "Amazon Bedrock",
        status: "error",
        durationMs: Date.now() - t2,
        detail: "Error al invocar modelo; respaldo local utilizado",
      });
    }

    const payload: AnalysisResponse = {
      modeUsed: "aws",
      comprehend,
      note,
      telemetry,
      warnings,
    };

    return NextResponse.json(payload);
  } catch (err) {
    console.error("[/api/analyze]", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Error inesperado al procesar la consulta clínica.",
      },
      { status: 500 }
    );
  }
}
