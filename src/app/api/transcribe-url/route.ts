import { NextResponse } from "next/server";
import { HttpRequest } from "@smithy/protocol-http";
import { SignatureV4 } from "@smithy/signature-v4";
import { Sha256 } from "@aws-crypto/sha256-js";
import { requireApiAuth } from "@/lib/authServer";
import { getAwsRuntimeConfig } from "@/lib/aws/config";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const auth = await requireApiAuth();
  if (auth.errorResponse) return auth.errorResponse;

  const cfg = getAwsRuntimeConfig();
  if (!cfg.hasCredentials || !cfg.credentials) {
    return NextResponse.json(
      {
        error:
          "No hay credenciales AWS configuradas para Amazon Transcribe Streaming.",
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
    url: wsUrl,
    region,
    languageCode,
    sampleRate: 16000,
  });
}
