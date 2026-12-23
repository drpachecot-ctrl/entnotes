import { NextResponse } from "next/server";
import { getAwsRuntimeConfig } from "@/lib/aws/config";
import { transcribeAudioWithAws } from "@/lib/aws/transcribe";
import { SAMPLE_CONSULTATIONS } from "@/lib/demo/sampleConsultations";
import type { ConsultationLanguage, TranscribeResponse } from "@/types/clinical";

export async function POST(request: Request) {
  const started = Date.now();
  try {
    const formData = await request.formData();
    const audioFile = formData.get("audio");
    const language = (formData.get("language")?.toString() ||
      "es") as ConsultationLanguage;
    const mode = formData.get("mode")?.toString() || "auto";

    if (!audioFile || !(audioFile instanceof File)) {
      return NextResponse.json(
        { error: "Debes adjuntar un archivo de audio válido en el campo 'audio'." },
        { status: 400 }
      );
    }

    const awsCfg = getAwsRuntimeConfig();
    const canUseAwsTranscribe = awsCfg.hasCredentials && awsCfg.hasS3Bucket;

    if (mode === "aws" && !canUseAwsTranscribe) {
      return NextResponse.json(
        {
          error:
            "Para usar Amazon Transcribe en modo AWS Live configura AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY y AWS_TRANSCRIBE_S3_BUCKET en .env.local.",
        },
        { status: 400 }
      );
    }

    if (mode !== "demo" && canUseAwsTranscribe) {
      const arrayBuffer = await audioFile.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      const { transcript, speakerCount } = await transcribeAudioWithAws({
        buffer,
        filename: audioFile.name || "consulta.webm",
        mimeType: audioFile.type || "audio/webm",
        language,
      });

      const payload: TranscribeResponse = {
        modeUsed: "aws",
        transcript,
        durationMs: Date.now() - started,
        speakerCount,
      };
      return NextResponse.json(payload);
    }

    // Modo Demo: devuelve una transcripción diarizada de muestra tras una breve simulación
    await new Promise((resolve) => setTimeout(resolve, 650));
    const sample = SAMPLE_CONSULTATIONS[0];
    const payload: TranscribeResponse = {
      modeUsed: "demo",
      transcript: sample.transcript,
      durationMs: Date.now() - started,
      speakerCount: 2,
      warning:
        "Transcripción simulada (Modo Demo). Configura AWS_TRANSCRIBE_S3_BUCKET y credenciales AWS en .env.local para transcribir archivos reales con Amazon Transcribe, o usa el micrófono en vivo del navegador.",
    };
    return NextResponse.json(payload);
  } catch (err) {
    console.error("[/api/transcribe]", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Error inesperado al transcribir el audio.",
      },
      { status: 500 }
    );
  }
}
