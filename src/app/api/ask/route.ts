import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/authServer";
import { getAwsRuntimeConfig } from "@/lib/aws/config";
import { askClinicalAssistantWithBedrock } from "@/lib/aws/bedrock";
import { runDemoAskAssistant } from "@/lib/demo/simulator";
import type {
  ClinicalNote,
  CompletedScaleRecord,
  ComprehendMedicalResult,
  ExecutionMode,
} from "@/types/clinical";

interface AskRequestBody {
  question: string;
  transcript: string;
  contextNotes?: string;
  completedScales?: CompletedScaleRecord[];
  note?: ClinicalNote | null;
  comprehend?: ComprehendMedicalResult | null;
  mode?: ExecutionMode;
}

export async function POST(request: Request) {
  const auth = await requireApiAuth();
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const body = (await request.json()) as AskRequestBody;
    const question = body.question?.trim() ?? "";

    if (!question) {
      return NextResponse.json(
        { error: "Escribe una pregunta o instrucción para el asistente." },
        { status: 400 }
      );
    }

    const awsCfg = getAwsRuntimeConfig();
    const useAws = body.mode !== "demo" && awsCfg.hasCredentials;

    if (body.mode === "aws" && !awsCfg.hasCredentials) {
      return NextResponse.json(
        {
          error:
            "Configura tus credenciales AWS en .env.local para usar el asistente con Amazon Bedrock.",
        },
        { status: 400 }
      );
    }

    if (useAws) {
      const answer = await askClinicalAssistantWithBedrock({
        question,
        transcript: body.transcript || "",
        contextNotes: body.contextNotes,
        completedScales: Array.isArray(body.completedScales)
          ? body.completedScales
          : [],
        note: body.note,
        comprehend: body.comprehend,
      });
      return NextResponse.json({ answer, modeUsed: "aws" });
    }

    const answer = runDemoAskAssistant({
      question,
      transcript: body.transcript || "",
      note: body.note,
      comprehend: body.comprehend,
    });
    return NextResponse.json({ answer, modeUsed: "demo" });
  } catch (err) {
    console.error("[/api/ask]", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Error inesperado al consultar al asistente clínico.",
      },
      { status: 500 }
    );
  }
}
