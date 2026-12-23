"use client";

import React, { useState } from "react";
import {
  Activity,
  Pill,
  Stethoscope,
  ShieldAlert,
  FileCode2,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  Languages,
} from "lucide-react";
import type { ComprehendMedicalResult, MedicalEntity } from "@/types/clinical";

interface ComprehendMedicalPanelProps {
  comprehend: ComprehendMedicalResult | null;
}

const CATEGORY_META: Record<
  string,
  { label: string; badgeClass: string; borderClass: string }
> = {
  MEDICAL_CONDITION: {
    label: "Condiciones y Síntomas",
    badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
    borderClass: "border-l-rose-500",
  },
  MEDICATION: {
    label: "Medicamentos",
    badgeClass: "bg-teal-50 text-teal-700 border-teal-200",
    borderClass: "border-l-teal-500",
  },
  TEST_TREATMENT_PROCEDURE: {
    label: "Estudios y Procedimientos",
    badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200",
    borderClass: "border-l-indigo-500",
  },
  ANATOMY: {
    label: "Anatomía",
    badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
    borderClass: "border-l-amber-500",
  },
  PROTECTED_HEALTH_INFORMATION: {
    label: "PHI",
    badgeClass: "bg-purple-50 text-purple-700 border-purple-200",
    borderClass: "border-l-purple-500",
  },
};

export function ComprehendMedicalPanel({
  comprehend,
}: ComprehendMedicalPanelProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [showTranslation, setShowTranslation] = useState(false);

  if (!comprehend) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-center p-8 text-slate-500">
        <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center mb-3 text-slate-400">
          <FileCode2 className="w-6 h-6" />
        </div>
        <p className="text-sm font-medium text-slate-700">
          Sin análisis de Amazon Comprehend Medical todavía
        </p>
        <p className="text-xs text-slate-500 mt-1 max-w-sm">
          Haz clic en <strong>Analizar y Generar Nota</strong> para extraer
          entidades médicas, dosis, códigos ICD-10-CM, RxNorm, SNOMED CT y datos
          sensibles (PHI).
        </p>
      </div>
    );
  }

  const handleCopyCode = async (code: string) => {
    await navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 1500);
  };

  const countByCat = (cat: string) =>
    comprehend.entities.filter((e) => e.category === cat).length;

  const filteredEntities: MedicalEntity[] =
    selectedCategory === "ALL"
      ? comprehend.entities
      : comprehend.entities.filter((e) => e.category === selectedCategory);

  return (
    <div className="space-y-5 pb-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="p-3 rounded-xl bg-rose-50/60 border border-rose-100">
          <div className="flex items-center justify-between text-rose-700 text-xs font-medium">
            <span>Condiciones</span>
            <Activity className="w-3.5 h-3.5" />
          </div>
          <div className="text-xl font-bold text-slate-900 mt-1">
            {countByCat("MEDICAL_CONDITION")}
          </div>
          <div className="text-[11px] text-slate-500">
            {comprehend.icd10.length} códigos ICD-10
          </div>
        </div>

        <div className="p-3 rounded-xl bg-teal-50/60 border border-teal-100">
          <div className="flex items-center justify-between text-teal-700 text-xs font-medium">
            <span>Medicamentos</span>
            <Pill className="w-3.5 h-3.5" />
          </div>
          <div className="text-xl font-bold text-slate-900 mt-1">
            {countByCat("MEDICATION")}
          </div>
          <div className="text-[11px] text-slate-500">
            {comprehend.rxNorm.length} códigos RxNorm
          </div>
        </div>

        <div className="p-3 rounded-xl bg-indigo-50/60 border border-indigo-100">
          <div className="flex items-center justify-between text-indigo-700 text-xs font-medium">
            <span>Estudios / Proc.</span>
            <Stethoscope className="w-3.5 h-3.5" />
          </div>
          <div className="text-xl font-bold text-slate-900 mt-1">
            {countByCat("TEST_TREATMENT_PROCEDURE")}
          </div>
          <div className="text-[11px] text-slate-500">
            {comprehend.snomedCt.length} SNOMED CT
          </div>
        </div>

        <div className="p-3 rounded-xl bg-purple-50/60 border border-purple-100">
          <div className="flex items-center justify-between text-purple-700 text-xs font-medium">
            <span>Alertas PHI</span>
            <ShieldAlert className="w-3.5 h-3.5" />
          </div>
          <div className="text-xl font-bold text-slate-900 mt-1">
            {comprehend.phi.length}
          </div>
          <div className="text-[11px] text-slate-500">DetectPHI (HIPAA)</div>
        </div>
      </div>

      {/* Ontologies: ICD-10-CM */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
            Codificación ICD-10-CM (InferICD10CM)
          </span>
          <span className="text-xs text-slate-400">
            {comprehend.icd10.length} resultados
          </span>
        </div>
        {comprehend.icd10.length === 0 ? (
          <p className="p-4 text-xs text-slate-500">
            No se infirieron códigos ICD-10-CM en este texto.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {comprehend.icd10.map((item, idx) => {
              const isNegated = item.traits.includes("NEGATION");
              return (
                <div
                  key={`${item.code}-${idx}`}
                  className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50/70"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200">
                        {item.code}
                      </span>
                      <span className="text-sm font-medium text-slate-800 truncate">
                        {item.description}
                      </span>
                      {isNegated && (
                        <span className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                          Negado
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      Entidad: <span className="italic">{item.entityText}</span>{" "}
                      · Confianza: {Math.round(item.score * 100)}%
                    </div>
                  </div>
                  <button
                    onClick={() =>
                      handleCopyCode(`${item.code} - ${item.description}`)
                    }
                    className="p-1.5 rounded-lg text-slate-400 hover:text-teal-700 hover:bg-teal-50 shrink-0"
                    title="Copiar código ICD-10"
                  >
                    {copiedCode === `${item.code} - ${item.description}` ? (
                      <Check className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Ontologies: RxNorm */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
            Medicación RxNorm (InferRxNorm)
          </span>
          <span className="text-xs text-slate-400">
            {comprehend.rxNorm.length} resultados
          </span>
        </div>
        {comprehend.rxNorm.length === 0 ? (
          <p className="p-4 text-xs text-slate-500">
            No se detectaron medicamentos vinculados a RxNorm.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {comprehend.rxNorm.map((med, idx) => (
              <div
                key={`${med.code}-${idx}`}
                className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50/70"
              >
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-teal-50 text-teal-700 border border-teal-200">
                      RxNorm {med.code}
                    </span>
                    <span className="text-sm font-medium text-slate-800">
                      {med.description}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap gap-2">
                    <span>Entidad: {med.entityText}</span>
                    {med.dosage && (
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">
                        Dosis: {med.dosage}
                      </span>
                    )}
                    {med.frequency && (
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">
                        Frecuencia: {med.frequency}
                      </span>
                    )}
                    <span>· {Math.round(med.score * 100)}%</span>
                  </div>
                </div>
                <button
                  onClick={() => handleCopyCode(`${med.code} ${med.description}`)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-teal-700 hover:bg-teal-50 shrink-0"
                  title="Copiar código RxNorm"
                >
                  {copiedCode === `${med.code} ${med.description}` ? (
                    <Check className="w-4 h-4 text-emerald-600" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Ontologies: SNOMED CT */}
      {comprehend.snomedCt.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
              Conceptos SNOMED CT (InferSNOMEDCT)
            </span>
            <span className="text-xs text-slate-400">
              {comprehend.snomedCt.length} conceptos
            </span>
          </div>
          <div className="p-3 flex flex-wrap gap-2">
            {comprehend.snomedCt.map((item, idx) => (
              <button
                key={`${item.code}-${idx}`}
                onClick={() =>
                  handleCopyCode(`${item.code} | ${item.description}`)
                }
                className="text-left px-2.5 py-1.5 rounded-lg border border-indigo-100 bg-indigo-50/40 hover:bg-indigo-50 transition"
                title="Clic para copiar concepto SNOMED CT"
              >
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-[11px] font-bold text-indigo-700">
                    {item.code}
                  </span>
                  <span className="text-xs font-medium text-slate-800">
                    {item.description}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* DetectEntitiesV2 Explorer */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
            Entidades DetectEntitiesV2 ({filteredEntities.length})
          </span>
          <div className="flex flex-wrap gap-1">
            {[
              { id: "ALL", label: "Todas" },
              { id: "MEDICAL_CONDITION", label: "Condiciones" },
              { id: "MEDICATION", label: "Fármacos" },
              { id: "TEST_TREATMENT_PROCEDURE", label: "Estudios" },
              { id: "ANATOMY", label: "Anatomía" },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setSelectedCategory(tab.id)}
                className={`px-2 py-0.5 rounded-md text-[11px] font-medium transition ${
                  selectedCategory === tab.id
                    ? "bg-teal-700 text-white"
                    : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
          {filteredEntities.map((ent) => {
            const meta = CATEGORY_META[ent.category] ?? {
              label: ent.category,
              badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
              borderClass: "border-l-slate-400",
            };
            return (
              <div
                key={ent.id}
                className={`p-2.5 rounded-lg border border-slate-200 border-l-4 ${meta.borderClass} bg-white`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-800">
                    {ent.text}
                  </span>
                  <span className="text-[11px] font-mono text-slate-500 shrink-0">
                    {Math.round(ent.score * 100)}%
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1 mt-1.5">
                  <span
                    className={`text-[10px] font-medium px-1.5 py-0.5 rounded border ${meta.badgeClass}`}
                  >
                    {ent.type}
                  </span>
                  {ent.traits.map((tr, i) => (
                    <span
                      key={i}
                      className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                        tr.name === "NEGATION"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {tr.name}
                    </span>
                  ))}
                </div>
                {ent.attributes.length > 0 && (
                  <div className="mt-1.5 pt-1.5 border-t border-slate-100 flex flex-wrap gap-1.5">
                    {ent.attributes.map((attr, i) => (
                      <span
                        key={i}
                        className="text-[11px] text-slate-600 bg-slate-50 px-1.5 py-0.5 rounded"
                      >
                        <strong className="text-slate-700">{attr.type}:</strong>{" "}
                        {attr.text}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* PHI Detected */}
      {comprehend.phi.length > 0 && (
        <div className="bg-purple-50/60 rounded-xl border border-purple-200 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-purple-800 mb-2">
            <ShieldAlert className="w-4 h-4" />
            Datos Sensibles Detectados (DetectPHI)
          </div>
          <div className="flex flex-wrap gap-2">
            {comprehend.phi.map((item) => (
              <span
                key={item.id}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-purple-200 text-xs text-purple-900"
              >
                <span className="font-mono text-[10px] font-bold px-1 py-0.5 rounded bg-purple-100 text-purple-800">
                  {item.type}
                </span>
                <span>{item.text}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Collapsible translated text */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <button
          type="button"
          onClick={() => setShowTranslation((v) => !v)}
          className="w-full px-4 py-2.5 flex items-center justify-between text-left hover:bg-slate-50"
        >
          <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
            <Languages className="w-4 h-4 text-teal-600" />
            Auditoría: texto en inglés enviado a Amazon Comprehend Medical
          </span>
          {showTranslation ? (
            <ChevronUp className="w-4 h-4 text-slate-400" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-400" />
          )}
        </button>
        {showTranslation && (
          <div className="px-4 pb-4 pt-1 border-t border-slate-100">
            <pre className="text-xs text-slate-600 whitespace-pre-wrap font-mono bg-slate-50 p-3 rounded-lg border border-slate-200 leading-relaxed">
              {comprehend.translatedTextEn}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}
