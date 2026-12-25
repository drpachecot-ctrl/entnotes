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

async function mintDeepgramSession(apiKey: string) {
  // Intentar emitir un JWT temporal (30s) para no exponer la API Key maestra al navegador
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
    // Fallback limpio a subprotocolo ["token", apiKey] si el endpoint grant no responde
  }

  const query = new URLSearchParams({
    model: "nova-3",
    language: "es",
    encoding: "linear16",
    sample_rate: "16000",
    channels: "1",
    smart_format: "true",
    punctuate: "true",
    diarize: "true",
    interim_results: "true",
    endpointing: "400",
  });

  return {
    provider: "deepgram" as const,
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

  // 1. Prioridad: Deepgram Nova-3 Streaming si ENTNOTES_DEEPGRAM_API_KEY está configurada
  const deepgramKey = getDeepgramApiKey();
  if (deepgramKey) {
    const session = await mintDeepgramSession(deepgramKey);
    return NextResponse.json(session);
  }

  // 2. Respaldo: Amazon Transcribe Streaming (SigV4 presigned WebSocket)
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

  let languageCode = "es-US";
  try {
    const body = (await request.json().catch(() => ({}))) as {
      languageCode?: string;
    };
    if (body.languageCode === "es-ES" || body.languageCode === "es-US") {
      languageCode = body.languageCode;
    }
  } catch {
    // default es-US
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
    url: wsUrl,
    region,
    languageCode,
    sampleRate: 16000,
  });
}
