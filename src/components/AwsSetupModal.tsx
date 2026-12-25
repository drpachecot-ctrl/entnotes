"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  Cloud,
  Copy,
  Check,
  ShieldCheck,
  X,
  AlertCircle,
  Loader2,
  Zap,
  XCircle,
} from "lucide-react";
import type { AwsStatusResponse } from "@/types/clinical";

interface AwsSetupModalProps {
  open: boolean;
  onClose: () => void;
  status: AwsStatusResponse | null;
}

interface TestServiceItem {
  service: string;
  ok: boolean;
  durationMs: number;
  detail: string;
}

const IAM_POLICY_SNIPPET = `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ClinicaScribeORL",
      "Effect": "Allow",
      "Action": [
        "comprehendmedical:DetectEntitiesV2",
        "comprehendmedical:InferICD10CM",
        "comprehendmedical:InferRxNorm",
        "comprehendmedical:InferSNOMEDCT",
        "comprehendmedical:DetectPHI",
        "translate:TranslateText",
        "bedrock:InvokeModel",
        "transcribe:StartStreamTranscriptionWebSocket",
        "transcribe:StartStreamTranscription",
        "dynamodb:GetItem",
        "dynamodb:PutItem",
        "dynamodb:Query",
        "dynamodb:DeleteItem"
      ],
      "Resource": "*"
    }
  ]
}`;

export function AwsSetupModal({ open, onClose, status }: AwsSetupModalProps) {
  const [copiedPolicy, setCopiedPolicy] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResults, setTestResults] = useState<TestServiceItem[] | null>(null);
  const [testError, setTestError] = useState<string | null>(null);

  if (!open) return null;

  const handleCopyPolicy = async () => {
    await navigator.clipboard.writeText(IAM_POLICY_SNIPPET);
    setCopiedPolicy(true);
    setTimeout(() => setCopiedPolicy(false), 2000);
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setTestError(null);
    setTestResults(null);
    try {
      const res = await fetch("/api/aws-test", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setTestError(data.error || "Error al probar la conexión AWS.");
      } else {
        setTestResults(data.results || []);
      }
    } catch (err) {
      setTestError(
        err instanceof Error ? err.message : "Error de red al probar AWS."
      );
    } finally {
      setTesting(false);
    }
  };

  const serviceRows = [
    {
      name: "Amazon Comprehend Medical",
      desc: "DetectEntitiesV2, InferICD10CM, InferRxNorm, InferSNOMEDCT y DetectPHI",
      active: Boolean(status?.services?.comprehendMedical),
    },
    {
      name: "Amazon Translate (ES → EN)",
      desc: "Traduce automáticamente consultas ORL en español al inglés para Comprehend Medical",
      active: Boolean(status?.services?.translate),
    },
    {
      name: "Amazon Bedrock",
      desc: `Redacción de notas ORL y Asistente AI (${status?.bedrockModelId || "Amazon Nova Pro"})`,
      active: Boolean(status?.services?.bedrock),
    },
    {
      name: "Voz en Vivo — Deepgram Nova-3",
      desc: status?.services?.deepgram
        ? "Conectado (ENTNOTES_DEEPGRAM_API_KEY) — captura PCM 16kHz en tiempo real"
        : "Agrega ENTNOTES_DEEPGRAM_API_KEY en Amplify para dictado continuo tipo Heidi",
      active: Boolean(status?.services?.deepgram),
    },
    {
      name: "Amazon DynamoDB (Sincronización Nube)",
      desc: status?.dynamoDbTable
        ? `Tabla activa: ${status.dynamoDbTable}`
        : "Sincroniza consultas y escalas entre tu PC y celular (ENTNOTES_DYNAMODB_TABLE)",
      active: Boolean(status?.services?.dynamodb),
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 sticky top-0 bg-white z-10">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-teal-50 text-teal-700">
              <Cloud className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Conexión con Amazon Comprehend Medical & AWS
              </h2>
              <p className="text-xs text-slate-500">
                Región activa:{" "}
                <span className="font-mono">{status?.region || "us-east-1"}</span>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Status + Live test button */}
          <div>
            <div className="flex items-center justify-between mb-3 gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Estado en .env.local
              </h3>
              <button
                type="button"
                onClick={handleTestConnection}
                disabled={testing}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold transition disabled:opacity-50"
              >
                {testing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Zap className="w-3.5 h-3.5" />
                )}
                {testing ? "Probando AWS..." : "Probar conexión AWS ahora"}
              </button>
            </div>

            <div className="space-y-2">
              {serviceRows.map((svc) => (
                <div
                  key={svc.name}
                  className="flex items-start justify-between gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50/70"
                >
                  <div>
                    <div className="text-sm font-medium text-slate-800">
                      {svc.name}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {svc.desc}
                    </div>
                  </div>
                  {svc.active ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Credenciales OK
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200 shrink-0">
                      <AlertCircle className="w-3.5 h-3.5" />
                      Sin claves
                    </span>
                  )}
                </div>
              ))}
            </div>

            {testError && (
              <div className="mt-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                {testError}
              </div>
            )}

            {testResults && (
              <div className="mt-3 space-y-2">
                {testResults.map((r) => (
                  <div
                    key={r.service}
                    className={`p-3 rounded-xl border text-xs flex items-start gap-2.5 ${
                      r.ok
                        ? "bg-emerald-50/70 border-emerald-200 text-emerald-900"
                        : "bg-rose-50/70 border-rose-200 text-rose-900"
                    }`}
                  >
                    {r.ok ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <div className="font-semibold">
                        {r.service} · {r.durationMs} ms
                      </div>
                      <div className="mt-0.5 break-words">{r.detail}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Setup steps */}
          <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-4 space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-teal-900">
              <ShieldCheck className="w-4 h-4 text-teal-700" />
              Pasos para activar AWS Live
            </div>
            <ol className="text-xs text-teal-900/90 space-y-1.5 list-decimal list-inside leading-relaxed">
              <li>
                En la consola de AWS, entra a <strong>IAM → Usuarios → Crear usuario</strong> (ej. <code className="px-1 py-0.5 bg-white rounded border border-teal-200">clinica-scribe-orl</code>).
              </li>
              <li>
                Adjunta una política inline con el JSON de abajo (solo permisos de Comprehend Medical, Translate y Bedrock).
              </li>
              <li>
                Crea un par de <strong>Access Keys</strong> (Application running outside AWS) y pégalas en{" "}
                <code className="px-1 py-0.5 bg-white rounded border border-teal-200">.env.local</code>.
              </li>
              <li>
                Reinicia el servidor local y pulsa <strong>Probar conexión AWS ahora</strong> arriba.
              </li>
            </ol>
          </div>

          {/* IAM Policy */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Política IAM mínima recomendada
              </h3>
              <button
                onClick={handleCopyPolicy}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 hover:text-teal-800"
              >
                {copiedPolicy ? (
                  <>
                    <Check className="w-3.5 h-3.5" /> Copiado
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" /> Copiar JSON
                  </>
                )}
              </button>
            </div>
            <pre className="text-[11px] font-mono bg-slate-900 text-slate-100 p-4 rounded-xl overflow-x-auto leading-relaxed">
              {IAM_POLICY_SNIPPET}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
