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
  ChevronDown,
  ChevronUp,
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
        "dynamodb:DeleteItem",
        "dynamodb:DescribeTable"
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
  const [showAdvanced, setShowAdvanced] = useState(false);

  if (!open) return null;

  const isConfigured = Boolean(status?.configured);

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
      name: "Amazon Bedrock (Redacción ORL)",
      desc: status?.bedrockModelId || "us.anthropic.claude-sonnet-4-6",
      active: Boolean(status?.services?.bedrock),
    },
    {
      name: "Amazon Comprehend Medical + Translate",
      desc: "Entidades médicas, ICD-10-CM, RxNorm, SNOMED CT y DetectPHI",
      active: Boolean(status?.services?.comprehendMedical),
    },
    {
      name: "Voz en Vivo — Deepgram Nova-3 / AWS Transcribe",
      desc: status?.services?.deepgram
        ? "Deepgram Nova-3 activo (streaming PCM 16 kHz)"
        : "Amazon Transcribe Streaming (streaming PCM 16 kHz)",
      active: Boolean(status?.services?.deepgram || status?.configured),
    },
    {
      name: "Amazon DynamoDB (Sincronización Nube)",
      desc: status?.dynamoDbTable
        ? `Tabla activa: ${status.dynamoDbTable}`
        : "Guardado local en el navegador",
      active: Boolean(status?.services?.dynamodb),
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-xl w-full max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 sticky top-0 bg-white z-10">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-teal-50 text-teal-700">
              <Cloud className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Estado de Conexión — ENTNotes Cloud
              </h2>
              <p className="text-xs text-slate-500">
                Región AWS:{" "}
                <span className="font-mono font-semibold text-slate-700">
                  {status?.region || "us-east-2"}
                </span>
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

        <div className="p-5 space-y-4">
          {/* Primary Live Test CTA */}
          <button
            type="button"
            onClick={handleTestConnection}
            disabled={testing}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold shadow-sm transition disabled:opacity-50"
          >
            {testing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Zap className="w-4 h-4" />
            )}
            {testing
              ? "Probando servicios en vivo..."
              : "Probar conexión AWS ahora"}
          </button>

          {testError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
              {testError}
            </div>
          )}

          {testResults && (
            <div className="space-y-2">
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

          {/* Compact Services List */}
          <div className="space-y-2">
            {serviceRows.map((svc) => (
              <div
                key={svc.name}
                className="flex items-start justify-between gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50/70"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-800">
                    {svc.name}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                    {svc.desc}
                  </div>
                </div>
                {svc.active ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                    <CheckCircle2 className="w-3 h-3" />
                    Activo
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-700 border border-amber-200 shrink-0">
                    <AlertCircle className="w-3 h-3" />
                    Pendiente
                  </span>
                )}
              </div>
            ))}
          </div>

          {/* Collapsible Advanced IAM Guide (hidden by default when already configured) */}
          <div className="rounded-xl border border-slate-200 overflow-hidden">
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className="w-full px-4 py-2.5 bg-slate-50 hover:bg-slate-100/80 flex items-center justify-between text-xs font-semibold text-slate-600 transition"
            >
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-teal-700" />
                Configuración técnica y Política IAM
              </span>
              {showAdvanced || !isConfigured ? (
                <ChevronUp className="w-4 h-4 text-slate-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400" />
              )}
            </button>

            {(showAdvanced || !isConfigured) && (
              <div className="p-4 space-y-3 border-t border-slate-200 bg-white">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Política IAM recomendada
                  </span>
                  <button
                    onClick={handleCopyPolicy}
                    className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800"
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
                <pre className="text-[11px] font-mono bg-slate-900 text-slate-100 p-3.5 rounded-xl overflow-x-auto leading-relaxed">
                  {IAM_POLICY_SNIPPET}
                </pre>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
