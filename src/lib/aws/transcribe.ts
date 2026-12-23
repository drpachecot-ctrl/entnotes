import {
  DeleteObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import {
  DeleteTranscriptionJobCommand,
  GetTranscriptionJobCommand,
  LanguageCode,
  MediaFormat,
  StartTranscriptionJobCommand,
  TranscribeClient,
} from "@aws-sdk/client-transcribe";
import type { ConsultationLanguage } from "@/types/clinical";
import { getAwsClientOptions, getAwsRuntimeConfig } from "./config";

interface TranscribeTranscriptJson {
  results?: {
    transcripts?: Array<{ transcript?: string }>;
    speaker_labels?: {
      speakers?: number;
      segments?: Array<{
        speaker_label?: string;
        start_time?: string;
        end_time?: string;
        items?: Array<{ start_time?: string; speaker_label?: string }>;
      }>;
    };
    items?: Array<{
      start_time?: string;
      type?: "pronunciation" | "punctuation";
      alternatives?: Array<{ content?: string }>;
    }>;
  };
}

function inferMediaFormat(filename: string, mimeType: string): MediaFormat {
  const lower = `${filename} ${mimeType}`.toLowerCase();
  if (lower.includes("wav")) return MediaFormat.WAV;
  if (lower.includes("mp3") || lower.includes("mpeg")) return MediaFormat.MP3;
  if (lower.includes("mp4") || lower.includes("m4a")) return MediaFormat.MP4;
  if (lower.includes("ogg")) return MediaFormat.OGG;
  if (lower.includes("flac")) return MediaFormat.FLAC;
  return MediaFormat.WEBM;
}

function formatDiarizedTranscript(json: TranscribeTranscriptJson): {
  transcript: string;
  speakerCount: number;
} {
  const results = json.results;
  const fallbackText = results?.transcripts?.[0]?.transcript?.trim() || "";
  const segments = results?.speaker_labels?.segments;
  const items = results?.items;

  if (!segments?.length || !items?.length) {
    return { transcript: fallbackText, speakerCount: 1 };
  }

  const timeToSpeaker = new Map<string, string>();
  for (const seg of segments) {
    const label = seg.speaker_label || "spk_0";
    for (const item of seg.items ?? []) {
      if (item.start_time) {
        timeToSpeaker.set(item.start_time, item.speaker_label || label);
      }
    }
  }

  const speakerNames: Record<string, string> = {
    spk_0: "Médico",
    spk_1: "Paciente",
    spk_2: "Acompañante",
  };

  const turns: Array<{ speaker: string; words: string[] }> = [];
  let currentSpeaker = "spk_0";

  for (const item of items) {
    const token = item.alternatives?.[0]?.content ?? "";
    if (!token) continue;

    if (item.type === "punctuation") {
      if (turns.length > 0) {
        const lastWords = turns[turns.length - 1].words;
        if (lastWords.length > 0) {
          lastWords[lastWords.length - 1] += token;
        }
      }
      continue;
    }

    const spk = (item.start_time && timeToSpeaker.get(item.start_time)) || currentSpeaker;
    currentSpeaker = spk;

    if (turns.length === 0 || turns[turns.length - 1].speaker !== spk) {
      turns.push({ speaker: spk, words: [token] });
    } else {
      turns[turns.length - 1].words.push(token);
    }
  }

  const formatted = turns
    .map(
      (turn) =>
        `${speakerNames[turn.speaker] ?? turn.speaker}: ${turn.words.join(" ")}`
    )
    .join("\n");

  return {
    transcript: formatted || fallbackText,
    speakerCount: results?.speaker_labels?.speakers ?? 2,
  };
}

export async function transcribeAudioWithAws(params: {
  buffer: Buffer;
  filename: string;
  mimeType: string;
  language: ConsultationLanguage;
}): Promise<{ transcript: string; speakerCount: number }> {
  const cfg = getAwsRuntimeConfig();
  if (!cfg.hasCredentials || !cfg.s3Bucket) {
    throw new Error(
      "AWS Transcribe requiere credenciales AWS y un bucket S3 configurado en AWS_TRANSCRIBE_S3_BUCKET."
    );
  }

  const clientOpts = getAwsClientOptions();
  const s3 = new S3Client(clientOpts);
  const transcribe = new TranscribeClient(clientOpts);

  const mediaFormat = inferMediaFormat(params.filename, params.mimeType);
  const jobId = `clinica-scribe-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
  const s3Key = `clinica-scribe-tmp/${jobId}.${mediaFormat}`;
  const mediaUri = `s3://${cfg.s3Bucket}/${s3Key}`;

  await s3.send(
    new PutObjectCommand({
      Bucket: cfg.s3Bucket,
      Key: s3Key,
      Body: params.buffer,
      ContentType: params.mimeType || "audio/webm",
    })
  );

  try {
    await transcribe.send(
      new StartTranscriptionJobCommand({
        TranscriptionJobName: jobId,
        LanguageCode:
          params.language === "es" ? LanguageCode.ES_ES : LanguageCode.EN_US,
        MediaFormat: mediaFormat,
        Media: { MediaFileUri: mediaUri },
        Settings: {
          ShowSpeakerLabels: true,
          MaxSpeakerLabels: 2,
        },
      })
    );

    const maxWaitMs = 180_000;
    const pollIntervalMs = 2_500;
    const started = Date.now();
    let transcriptUrl = "";

    while (Date.now() - started < maxWaitMs) {
      const statusRes = await transcribe.send(
        new GetTranscriptionJobCommand({ TranscriptionJobName: jobId })
      );
      const job = statusRes.TranscriptionJob;
      if (job?.TranscriptionJobStatus === "COMPLETED") {
        transcriptUrl = job.Transcript?.TranscriptFileUri || "";
        break;
      }
      if (job?.TranscriptionJobStatus === "FAILED") {
        throw new Error(
          `Amazon Transcribe falló: ${job.FailureReason || "Motivo desconocido"}`
        );
      }
      await new Promise((resolve) => setTimeout(resolve, pollIntervalMs));
    }

    if (!transcriptUrl) {
      throw new Error(
        "Tiempo de espera agotado esperando la transcripción de Amazon Transcribe."
      );
    }

    const res = await fetch(transcriptUrl);
    if (!res.ok) {
      throw new Error(
        `No se pudo descargar el resultado de Amazon Transcribe (${res.status}).`
      );
    }

    const json = (await res.json()) as TranscribeTranscriptJson;
    return formatDiarizedTranscript(json);
  } finally {
    // Política zero-retention: eliminar audio temporal y trabajo tras extraer el texto
    await Promise.allSettled([
      s3.send(
        new DeleteObjectCommand({
          Bucket: cfg.s3Bucket,
          Key: s3Key,
        })
      ),
      transcribe.send(
        new DeleteTranscriptionJobCommand({
          TranscriptionJobName: jobId,
        })
      ),
    ]);
  }
}
