"use client";

import React, { useMemo, useState } from "react";
import {
  ClipboardCheck,
  Search,
  RotateCcw,
  Copy,
  Check,
  Printer,
  FilePlus2,
  Trash2,
  ArrowLeft,
  Info,
  Menu,
} from "lucide-react";
import {
  ORL_SCALES,
  formatScaleSummaryForChart,
  type ScaleCategory,
  type ScaleSeverity,
} from "@/lib/scales/orlScales";
import type { CompletedScaleRecord } from "@/types/clinical";
import { NasofibroReportBuilder } from "./NasofibroReportBuilder";
import { FeesReportBuilder } from "./FeesReportBuilder";

interface ScalesRepositoryViewProps {
  patientLabel: string;
  completedScales: CompletedScaleRecord[];
  onAttachToConsultation: (record: CompletedScaleRecord) => void;
  onDeleteCompletedScale: (recordId: string) => void;
  onBackToConsultation: () => void;
  onOpenMobileMenu?: () => void;
}

const CATEGORY_TABS: Array<{
  id: "all" | "informes" | ScaleCategory;
  label: string;
}> = [
  { id: "all", label: "Todos (10)" },
  { id: "informes", label: "Informes (2)" },
  { id: "sueno", label: "Sueño / SAHOS" },
  { id: "pediatrica", label: "ORL Pediátrica" },
  { id: "rinologia", label: "Rinología" },
  { id: "laringologia", label: "Laringología / Voz" },
  { id: "disfagia", label: "Disfagia Infantil" },
];

const SEVERITY_STYLES: Record<
  ScaleSeverity,
  { badge: string; card: string; score: string }
> = {
  normal: {
    badge: "bg-emerald-50 text-emerald-800 border-emerald-200",
    card: "bg-emerald-50/50 border-emerald-200",
    score: "text-emerald-800",
  },
  mild: {
    badge: "bg-sky-50 text-sky-800 border-sky-200",
    card: "bg-sky-50/50 border-sky-200",
    score: "text-sky-800",
  },
  moderate: {
    badge: "bg-amber-50 text-amber-900 border-amber-200",
    card: "bg-amber-50/60 border-amber-200",
    score: "text-amber-800",
  },
  severe: {
    badge: "bg-rose-50 text-rose-800 border-rose-200",
    card: "bg-rose-50/60 border-rose-200",
    score: "text-rose-800",
  },
};

export function ScalesRepositoryView({
  patientLabel,
  completedScales,
  onAttachToConsultation,
  onDeleteCompletedScale,
  onBackToConsultation,
  onOpenMobileMenu,
}: ScalesRepositoryViewProps) {
  const [category, setCategory] = useState<"all" | "informes" | ScaleCategory>(
    "all"
  );
  const [search, setSearch] = useState("");
  const [selectedScaleId, setSelectedScaleId] = useState<string>(
    "informe_nfl"
  );
  // Mantiene respuestas por escala para poder cambiar de encuesta sin perder lo marcado
  const [answersByScale, setAnswersByScale] = useState<
    Record<string, Record<string, number>>
  >({});
  const [copied, setCopied] = useState(false);
  const [justAttached, setJustAttached] = useState(false);

  const showNflReportInList = useMemo(() => {
    const q = search.trim().toLowerCase();
    const matchesCat =
      category === "all" ||
      category === "informes" ||
      category === "laringologia";
    if (!matchesCat) return false;
    if (!q) return true;
    return (
      "informe de nasofibroscopia nasofibrolaringoscopia nfl rfs belafsky".includes(
        q
      ) || q.includes("nfl") || q.includes("naso")
    );
  }, [category, search]);

  const showFeesReportInList = useMemo(() => {
    const q = search.trim().toLowerCase();
    const matchesCat =
      category === "all" ||
      category === "informes" ||
      category === "disfagia";
    if (!matchesCat) return false;
    if (!q) return true;
    return (
      "informe fees fibroendoscopia deglucion disfagia infantil pas rosenbek murray iddsi".includes(
        q
      ) || q.includes("fees") || q.includes("deglu") || q.includes("disfag")
    );
  }, [category, search]);

  const filteredScales = useMemo(() => {
    if (category === "informes") return [];
    const q = search.trim().toLowerCase();
    return ORL_SCALES.filter((s) => {
      if (category !== "all" && s.category !== category) return false;
      if (!q) return true;
      return (
        s.acronym.toLowerCase().includes(q) ||
        s.title.toLowerCase().includes(q) ||
        s.categoryLabel.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q)
      );
    });
  }, [category, search]);

  const activeScale = useMemo(
    () =>
      ORL_SCALES.find((s) => s.id === selectedScaleId) ??
      filteredScales[0] ??
      ORL_SCALES[0],
    [selectedScaleId, filteredScales]
  );

  const currentAnswers = answersByScale[activeScale.id] ?? {};
  const result = useMemo(
    () => activeScale.calculate(currentAnswers),
    [activeScale, currentAnswers]
  );

  const severityStyle = SEVERITY_STYLES[result.severity];

  const handleSelectOption = (itemId: string, value: number) => {
    setJustAttached(false);
    setAnswersByScale((prev) => ({
      ...prev,
      [activeScale.id]: {
        ...(prev[activeScale.id] ?? {}),
        [itemId]: value,
      },
    }));
  };

  const handleReset = () => {
    setJustAttached(false);
    setAnswersByScale((prev) => ({
      ...prev,
      [activeScale.id]: {},
    }));
  };

  const handleCopySummary = async () => {
    const text = formatScaleSummaryForChart(activeScale, result, patientLabel);
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleAttach = () => {
    const summaryText = formatScaleSummaryForChart(
      activeScale,
      result,
      patientLabel
    );
    const record: CompletedScaleRecord = {
      id: `scale-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      scaleId: activeScale.id,
      acronym: activeScale.acronym,
      title: activeScale.title,
      scoreDisplay: result.scoreDisplay,
      severity: result.severity,
      interpretation: result.interpretation,
      summaryText,
      completedAt: new Date().toISOString(),
    };
    onAttachToConsultation(record);
    setJustAttached(true);
  };

  const progressPct = Math.round(
    (result.answeredCount / result.totalItems) * 100
  );

  // Agrupar ítems por subescala si corresponde
  const groupedItems = useMemo(() => {
    const groups: Array<{ subscale: string | null; items: typeof activeScale.items }> = [];
    for (const item of activeScale.items) {
      const key = item.subscale ?? null;
      const last = groups[groups.length - 1];
      if (!last || last.subscale !== key) {
        groups.push({ subscale: key, items: [item] });
      } else {
        last.items.push(item);
      }
    }
    return groups;
  }, [activeScale]);

  return (
    <div className="flex-1 flex flex-col min-w-0 overflow-hidden bg-slate-50">
      {/* Header */}
      <header className="no-print bg-white border-b border-slate-200 px-3 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 sm:gap-3">
          {onOpenMobileMenu && (
            <button
              type="button"
              onClick={onOpenMobileMenu}
              className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 shrink-0"
              aria-label="Abrir menú"
            >
              <Menu className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onBackToConsultation}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Volver a consulta</span>
            <span className="sm:hidden">Consulta</span>
          </button>
          <div>
            <h1 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <ClipboardCheck className="w-4 h-4 text-teal-700" />
              Repositorio de Documentos y Escalas ORL
            </h1>
            <p className="text-xs text-slate-500">
              Paciente activo:{" "}
              <strong className="text-slate-700">{patientLabel}</strong> ·
              Informes estructurados y escalas con cálculo automático de puntaje
            </p>
          </div>
        </div>

        <div className="relative w-60">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar Epworth, PSQ, SNOT-22..."
            className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/30"
          />
        </div>
      </header>

      {/* Category filter strip */}
      <div className="no-print px-5 py-2.5 bg-white border-b border-slate-200 flex items-center gap-1.5 overflow-x-auto">
        {CATEGORY_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setCategory(tab.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium shrink-0 transition ${
              category === tab.id
                ? "bg-teal-700 text-white shadow-sm"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Mobile quick document/scale selector */}
      <div className="no-print lg:hidden px-3 py-2 bg-slate-50 border-b border-slate-200">
        <select
          value={selectedScaleId}
          onChange={(e) => {
            setSelectedScaleId(e.target.value);
            setJustAttached(false);
          }}
          className="w-full text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-teal-500/30"
        >
          {showNflReportInList && (
            <option value="informe_nfl">
              [INFORME] Nasofibrolaringoscopía (NFL + RFS)
            </option>
          )}
          {showFeesReportInList && (
            <option value="informe_fees">
              [INFORME] Fibroendoscopía de la Deglución (FEES)
            </option>
          )}
          {filteredScales.map((s) => (
            <option key={s.id} value={s.id}>
              [{s.acronym}] {s.title}
            </option>
          ))}
        </select>
      </div>

      {/* Body Split */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 p-3 sm:p-5 overflow-hidden">
        {/* Scale Directory List (Desktop) */}
        <aside className="no-print hidden lg:flex lg:col-span-4 flex-col min-h-0 gap-3 overflow-y-auto pr-1">
          <div className="space-y-2">
            {showNflReportInList && (
              <button
                type="button"
                onClick={() => {
                  setSelectedScaleId("informe_nfl");
                  setJustAttached(false);
                }}
                className={`w-full text-left p-3.5 rounded-xl border transition ${
                  selectedScaleId === "informe_nfl"
                    ? "bg-white border-indigo-500 ring-2 ring-indigo-500/15 shadow-sm"
                    : "bg-white border-slate-200 hover:border-indigo-300"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`font-mono text-xs font-bold px-2 py-0.5 rounded-md ${
                      selectedScaleId === "informe_nfl"
                        ? "bg-indigo-700 text-white"
                        : "bg-indigo-50 text-indigo-800 border border-indigo-200"
                    }`}
                  >
                    INFORME NFL
                  </span>
                  <span className="text-[11px] text-slate-400">
                    6 regiones + RFS
                  </span>
                </div>
                <div className="text-sm font-semibold text-slate-900 mt-1.5">
                  Informe de Nasofibrolaringoscopía
                </div>
                <div className="text-[11px] text-indigo-700 font-medium mt-0.5">
                  Informe Estructurado · Laringología / Rinología
                </div>
                <p className="text-xs text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                  Checklist anatómico completo (fosas nasales, cavum, glotis,
                  subglotis), puntaje RFS opcional e informe listo para PDF.
                </p>
              </button>
            )}

            {showFeesReportInList && (
              <button
                type="button"
                onClick={() => {
                  setSelectedScaleId("informe_fees");
                  setJustAttached(false);
                }}
                className={`w-full text-left p-3.5 rounded-xl border transition ${
                  selectedScaleId === "informe_fees"
                    ? "bg-white border-indigo-500 ring-2 ring-indigo-500/15 shadow-sm"
                    : "bg-white border-slate-200 hover:border-indigo-300"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`font-mono text-xs font-bold px-2 py-0.5 rounded-md ${
                      selectedScaleId === "informe_fees"
                        ? "bg-indigo-700 text-white"
                        : "bg-indigo-50 text-indigo-800 border border-indigo-200"
                    }`}
                  >
                    INFORME FEES
                  </span>
                  <span className="text-[11px] text-slate-400">
                    IDDSI + PAS + Murray
                  </span>
                </div>
                <div className="text-sm font-semibold text-slate-900 mt-1.5">
                  Informe de Fibroendoscopía de la Deglución (FEES)
                </div>
                <div className="text-[11px] text-indigo-700 font-medium mt-0.5">
                  Informe Estructurado · Disfagia Infantil / Adultos
                </div>
                <p className="text-xs text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                  Escala de Murray, prueba de consistencias IDDSI con PAS de
                  Rosenbek (1–8), residuo Yale y plan de dieta segura.
                </p>
              </button>
            )}

            {filteredScales.map((scale) => {
              const isSelected = scale.id === activeScale.id;
              const answered = Object.keys(
                answersByScale[scale.id] ?? {}
              ).length;
              return (
                <button
                  key={scale.id}
                  type="button"
                  onClick={() => {
                    setSelectedScaleId(scale.id);
                    setJustAttached(false);
                  }}
                  className={`w-full text-left p-3.5 rounded-xl border transition ${
                    isSelected
                      ? "bg-white border-teal-500 ring-2 ring-teal-500/15 shadow-sm"
                      : "bg-white border-slate-200 hover:border-teal-300"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`font-mono text-xs font-bold px-2 py-0.5 rounded-md ${
                        isSelected
                          ? "bg-teal-700 text-white"
                          : "bg-teal-50 text-teal-800 border border-teal-200"
                      }`}
                    >
                      {scale.acronym}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {answered > 0
                        ? `${answered}/${scale.items.length} marcados`
                        : `${scale.items.length} ítems`}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-slate-900 mt-1.5">
                    {scale.title}
                  </div>
                  <div className="text-[11px] text-teal-700 font-medium mt-0.5">
                    {scale.categoryLabel}
                  </div>
                  <p className="text-xs text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                    {scale.description}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Saved scales for current patient */}
          {completedScales.length > 0 && (
            <div className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-2.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Escalas adjuntas a {patientLabel} ({completedScales.length})
              </div>
              <div className="space-y-2">
                {completedScales.map((rec) => (
                  <div
                    key={rec.id}
                    className="p-2.5 rounded-lg border border-slate-200 bg-slate-50/70 flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-mono text-[11px] font-bold text-teal-800">
                          {rec.acronym}
                        </span>
                        <span className="text-xs font-bold text-slate-900">
                          {rec.scoreDisplay}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 mt-0.5 line-clamp-2">
                        {rec.interpretation}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteCompletedScale(rec.id)}
                      className="p-1 text-slate-400 hover:text-rose-600 shrink-0"
                      title="Quitar registro"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </aside>

        {/* Interactive Checklist / Report Runner */}
        {selectedScaleId === "informe_nfl" && showNflReportInList ? (
          <div className="lg:col-span-8 flex flex-col min-h-0">
            <NasofibroReportBuilder
              patientLabel={patientLabel}
              onAttachToConsultation={onAttachToConsultation}
            />
          </div>
        ) : selectedScaleId === "informe_fees" && showFeesReportInList ? (
          <div className="lg:col-span-8 flex flex-col min-h-0">
            <FeesReportBuilder
              patientLabel={patientLabel}
              onAttachToConsultation={onAttachToConsultation}
            />
          </div>
        ) : (
        <section className="lg:col-span-8 flex flex-col min-h-0 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          {/* Scale title + live score summary */}
          <div className="p-5 border-b border-slate-200 space-y-4 bg-white">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-teal-700 text-white">
                    {activeScale.acronym}
                  </span>
                  <span className="text-xs font-medium text-teal-700">
                    {activeScale.categoryLabel}
                  </span>
                </div>
                <h2 className="text-lg font-bold text-slate-900 mt-1">
                  {activeScale.title}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {activeScale.description}
                </p>
              </div>

              <div className="no-print flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50"
                  title="Reiniciar respuestas"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Limpiar
                </button>
                <button
                  type="button"
                  onClick={handleCopySummary}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      Copiado
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copiar
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                  title="Imprimir / Guardar PDF"
                >
                  <Printer className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Live calculated score banner */}
            <div
              className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${severityStyle.card}`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Puntaje final:
                  </span>
                  <span className={`text-2xl font-extrabold ${severityStyle.score}`}>
                    {result.scoreDisplay}
                  </span>
                  <span
                    className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${severityStyle.badge}`}
                  >
                    {result.severityLabel}
                  </span>
                </div>
                <p className="text-xs text-slate-700 leading-relaxed">
                  {result.interpretation}
                </p>
                {result.subscales && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {result.subscales.map((sub) => (
                      <span
                        key={sub.label}
                        className="text-[11px] font-medium px-2 py-0.5 rounded bg-white/90 border border-slate-200 text-slate-700"
                      >
                        <strong>{sub.label}:</strong> {sub.display}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="no-print flex flex-col items-stretch sm:items-end gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleAttach}
                  disabled={result.answeredCount === 0}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold shadow-sm transition disabled:opacity-40"
                >
                  {justAttached ? (
                    <>
                      <Check className="w-4 h-4" />
                      Adjuntado a Historia Previa
                    </>
                  ) : (
                    <>
                      <FilePlus2 className="w-4 h-4" />
                      Adjuntar a consulta activa
                    </>
                  )}
                </button>
                <span className="text-[11px] text-slate-500 text-right">
                  Progreso: {result.answeredCount} / {result.totalItems} ({progressPct}%)
                </span>
              </div>
            </div>

            {/* Option Legend */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-semibold text-slate-600">Escala:</span>
                {activeScale.options.map((opt) => (
                  <span
                    key={opt.value}
                    className="px-2 py-0.5 rounded bg-slate-100 text-slate-700"
                  >
                    {opt.label}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Scrollable checklist items */}
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {groupedItems.map((group, gIdx) => (
              <div key={gIdx} className="space-y-2">
                {group.subscale && (
                  <div className="text-xs font-bold uppercase tracking-wider text-teal-800 pb-1 border-b border-teal-100">
                    Dominio: {group.subscale}
                  </div>
                )}
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                  {group.items.map((item) => {
                    const globalNumber =
                      activeScale.items.findIndex((i) => i.id === item.id) + 1;
                    const selectedVal = currentAnswers[item.id];
                    return (
                      <div
                        key={item.id}
                        className={`p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition ${
                          selectedVal !== undefined
                            ? "bg-teal-50/25"
                            : "bg-white hover:bg-slate-50/70"
                        }`}
                      >
                        <div className="text-sm text-slate-800 flex items-start gap-2.5 pr-2">
                          <span className="font-mono text-xs font-semibold text-slate-400 mt-0.5 w-5 shrink-0">
                            {globalNumber}.
                          </span>
                          <span>{item.text}</span>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                          {activeScale.options.map((opt) => {
                            const isActive = selectedVal === opt.value;
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                onClick={() =>
                                  handleSelectOption(item.id, opt.value)
                                }
                                title={opt.label}
                                className={`min-w-[38px] px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
                                  isActive
                                    ? opt.value >= 3 ||
                                      (activeScale.inputType !== "likert" &&
                                        opt.value === 1)
                                      ? "bg-teal-700 text-white border-teal-700 shadow-sm"
                                      : "bg-teal-600 text-white border-teal-600 shadow-sm"
                                    : "bg-white text-slate-700 border-slate-200 hover:border-teal-400 hover:bg-teal-50/40"
                                }`}
                              >
                                {opt.shortLabel ?? opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}

            {/* Reference note */}
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 flex items-start gap-2 text-xs text-slate-600">
              <Info className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
              <span>{activeScale.referenceNote}</span>
            </div>
          </div>
        </section>
        )}
      </div>
    </div>
  );
}
