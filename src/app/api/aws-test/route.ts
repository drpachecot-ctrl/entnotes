import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/authServer";
import {
  ComprehendMedicalClient,
  DetectEntitiesV2Command,
  InferICD10CMCommand,
} from "@aws-sdk/client-comprehendmedical";
import {
  TranslateClient,
  TranslateTextCommand,
} from "@aws-sdk/client-translate";
import {
  BedrockRuntimeClient,
  ConverseCommand,
} from "@aws-sdk/client-bedrock-runtime";
import { getAwsClientOptions, getAwsRuntimeConfig } from "@/lib/aws/config";

interface ServiceTestResult {
  service: string;
  ok: boolean;
  durationMs: number;
  detail: string;
}

export async function POST() {
  const auth = await requireApiAuth();
  if (auth.errorResponse) return auth.errorResponse;
  const cfg = getAwsRuntimeConfig();

  if (!cfg.hasCredentials) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "No se detectaron AWS_ACCESS_KEY_ID ni AWS_SECRET_ACCESS_KEY en .env.local. Guárdalas y reinicia el servidor.",
        results: [],
      },
      { status: 400 }
    );
  }

  const clientOpts = getAwsClientOptions();
  const results: ServiceTestResult[] = [];

  // 1. Amazon Translate
  const t0 = Date.now();
  try {
    const translateClient = new TranslateClient(clientOpts);
    const res = await translateClient.send(
      new TranslateTextCommand({
        Text: "Otitis media aguda bilateral tratada con amoxicilina 500 mg.",
        SourceLanguageCode: "es",
        TargetLanguageCode: "en",
      })
    );
    results.push({
      service: "Amazon Translate (ES → EN)",
      ok: true,
      durationMs: Date.now() - t0,
      detail: `Traducido OK: "${res.TranslatedText ?? ""}"`,
    });
  } catch (err) {
    results.push({
      service: "Amazon Translate (ES → EN)",
      ok: false,
      durationMs: Date.now() - t0,
      detail: err instanceof Error ? err.message : String(err),
    });
  }

  // 2. Amazon Comprehend Medical (DetectEntitiesV2 + InferICD10CM)
  const t1 = Date.now();
  try {
    const cmClient = new ComprehendMedicalClient(clientOpts);
    const [entRes, icdRes] = await Promise.all([
      cmClient.send(
        new DetectEntitiesV2Command({
          Text: "Bilateral acute otitis media treated with amoxicillin 500 mg twice daily.",
        })
      ),
      cmClient.send(
        new InferICD10CMCommand({
          Text: "Bilateral acute otitis media.",
        })
      ),
    ]);
    const topCode = icdRes.Entities?.[0]?.ICD10CMConcepts?.[0];
    results.push({
      service: "Amazon Comprehend Medical",
      ok: true,
      durationMs: Date.now() - t1,
      detail: `${entRes.Entities?.length ?? 0} entidades detectadas${
        topCode ? ` · ICD-10: ${topCode.Code} (${topCode.Description})` : ""
      }`,
    });
  } catch (err) {
    results.push({
      service: "Amazon Comprehend Medical",
      ok: false,
      durationMs: Date.now() - t1,
      detail: err instanceof Error ? err.message : String(err),
    });
  }

  // 3. Amazon Bedrock
  const t2 = Date.now();
  try {
    const bedrockClient = new BedrockRuntimeClient(clientOpts);
    const res = await bedrockClient.send(
      new ConverseCommand({
        modelId: cfg.bedrockModelId,
        messages: [
          {
            role: "user",
            content: [{ text: "Responde únicamente con: OK ORL" }],
          },
        ],
        inferenceConfig: { maxTokens: 20, temperature: 0 },
      })
    );
    const text =
      res.output?.message?.content
        ?.map((b) => ("text" in b ? b.text : ""))
        .join("")
        .trim() || "OK";
    results.push({
      service: `Amazon Bedrock (${cfg.bedrockModelId})`,
      ok: true,
      durationMs: Date.now() - t2,
      detail: `Modelo activo — respuesta: "${text}"`,
    });
  } catch (err) {
    results.push({
      service: `Amazon Bedrock (${cfg.bedrockModelId})`,
      ok: false,
      durationMs: Date.now() - t2,
      detail: err instanceof Error ? err.message : String(err),
    });
  }

  return NextResponse.json({
    ok: results.every((r) => r.ok),
    region: cfg.region,
    results,
  });
}
