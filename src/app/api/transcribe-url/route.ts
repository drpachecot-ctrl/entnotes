import { NextResponse } from "next/server";
import { HttpRequest } from "@smithy/protocol-http";
import { SignatureV4 } from "@smithy/signature-v4";
import { Sha256 } from "@aws-crypto/sha256-js";
import { requireApiAuth } from "@/lib/authServer";
import { getAwsRuntimeConfig } from "@/lib/aws/config";

export const dynamic = "force-dynamic";

function getDeepgramApiKey(): string {
  return (
    process.env.ENTNOTES_DEEPGRAM_API_KEY?.trim() ||
    process.env.DEEPGRAM_API_KEY?.trim() ||
    ""
  );
}

async function mintDeepgramSession(apiKey: string, mode: "container" | "pcm16") {
  let authScheme: "bearer" | "token" = "token";
  let token = apiKey;

  try {
    const grantRes = await fetch("https://api.deepgram.com/v1/auth/grant", {
      method: "POST",
      headers: {
        Authorization: `Token ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ ttl_seconds: 60 }),
    });
    if (grantRes.ok) {
      const grantData = (await grantRes.json()) as { access_token?: string };
      if (grantData.access_token) {
        authScheme = "bearer";
        token = grantData.access_token;
      }
    }
  } catch {
    // Fallback limpio a ["token", apiKey]
  }

  const params: Record<string, string> = {
    model: "nova-3",
    language: "es",
    smart_format: "true",
    punctuate: "true",
    diarize: "true",
    interim_results: "true",
    endpointing: "500",
    utterance_end_ms: "1500",
  };

  // Si el navegador envía PCM crudo (Safari iOS), especificar encoding y sample_rate.
  // Si envía WebM/Opus desde MediaRecorder (Chrome/Edge/Firefox), Deepgram detecta el contenedor automáticamente.
  if (mode === "pcm16") {
    params.encoding = "linear16";
    params.sample_rate = "16000";
    params.channels = "1";
  }

  const query = new URLSearchParams(params);

  return {
    provider: "deepgram" as const,
    audioMode: mode,
    url: `wss://api.deepgram.com/v1/listen?${query.toString()}`,
    authScheme,
    token,
    sampleRate: 16000,
    languageCode: "es",
  };
}

export async function POST(request: Request) {
  const auth = await requireApiAuth();
  if (auth.errorResponse) return auth.errorResponse;

  let languageCode = "es-US";
  let preferredAudioMode: "container" | "pcm16" = "container";

  try {
    const body = (await request.json().catch(() => ({}))) as {
      languageCode?: string;
      audioMode?: "container" | "pcm16";
    };
    if (body.languageCode === "es-ES" || body.languageCode === "es-US") {
      languageCode = body.languageCode;
    }
    if (body.audioMode === "pcm16" || body.audioMode === "container") {
      preferredAudioMode = body.audioMode;
    }
  } catch {
    // defaults
  }

  // 1. Prioridad: Deepgram Nova-3 Streaming si ENTNOTES_DEEPGRAM_API_KEY está configurada
  const deepgramKey = getDeepgramApiKey();
  if (deepgramKey) {
    const session = await mintDeepgramSession(deepgramKey, preferredAudioMode);
    return NextResponse.json(session);
  }

  // 2. Respaldo: Amazon Transcribe Streaming (SigV4 presigned WebSocket PCM 16kHz)
  const cfg = getAwsRuntimeConfig();
  if (!cfg.hasCredentials || !cfg.credentials) {
    return NextResponse.json(
      {
        error:
          "Configura ENTNOTES_DEEPGRAM_API_KEY (recomendado) o credenciales AWS para activar la captura de voz.",
      },
      { status: 400 }
    );
  }

  const region = cfg.region;
  const hostnameWithPort = `transcribestreaming.${region}.amazonaws.com:8443`;

  const httpRequest = new HttpRequest({
    protocol: "https:",
    hostname: hostnameWithPort,
    path: "/stream-transcription-websocket",
    method: "GET",
    query: {
      "language-code": languageCode,
      "media-encoding": "pcm",
      "sample-rate": "16000",
      "show-speaker-label": "true",
      "enable-partial-results-stabilization": "true",
      "partial-results-stability": "medium",
    },
    headers: {
      host: hostnameWithPort,
    },
  });

  const signer = new SignatureV4({
    credentials: cfg.credentials,
    region,
    service: "transcribe",
    sha256: Sha256,
  });

  const presigned = await signer.presign(httpRequest, { expiresIn: 300 });

  const params: string[] = [];
  if (presigned.query) {
    for (const [key, value] of Object.entries(presigned.query)) {
      if (typeof value === "string") {
        params.push(`${encodeURIComponent(key)}=${encodeURIComponent(value)}`);
      }
    }
  }

  const wsUrl = `wss://${presigned.hostname}${presigned.path}?${params.join("&")}`;

  return NextResponse.json({
    provider: "aws_transcribe" as const,
    audioMode: "pcm16" as const,
    url: wsUrl,
    region,
    languageCode,
    sampleRate: 16000,
  });
}
