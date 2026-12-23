"use client";

import React, { useMemo, useState } from "react";
import {
  Check,
  Copy,
  FilePlus2,
  FileText,
  Printer,
  RotateCcw,
} from "lucide-react";
import type { CompletedScaleRecord } from "@/types/clinical";

interface FeesReportBuilderProps {
  patientLabel: string;
  onAttachToConsultation: (record: CompletedScaleRecord) => void;
}

interface ConsistencyEval {
  id: string;
  label: string;
  iddsi: string;
  tested: boolean;
  trigger: string;
  pas: number;
  residue: string;
  maneuver: string;
}

const FEES_INDICATIONS = [
  "Sospecha de disfagia orofaríngea",
  "Tos / ahogos con líquidos",
  "Neumonías / infecciones respiratorias recurrentes",
  "Prematurez / antecedente de intubación",
  "Voz húmeda / estancamiento de secreciones",
  "Evaluación de progresión de dieta / retiro de SNG",
  "Patología neurológica / neuromuscular",
  "Control evolutivo de terapia deglutoria",
];

const MURRAY_OPTIONS = [
  {
    value: 0,
    short: "0 — Normal",
    desc: "Sin secreciones retenidas o mínima humedad normal",
  },
  {
    value: 1,
    short: "1 — Valéculas/Piriformes",
    desc: "Secreciones en valéculas o senos piriformes sin ingreso a vestíbulo laríngeo",
  },
  {
    value: 2,
    short: "2 — Ingreso transitorio",
    desc: "Secreciones con ingreso transitorio a vestíbulo laríngeo, aclaradas con tos o deglución",
  },
  {
    value: 3,
    short: "3 — Vestíbulo persistente",
    desc: "Secreciones persistentes en vestíbulo laríngeo / cuerdas vocales sin aclaramiento (alto riesgo)",
  },
];

const PAS_OPTIONS: Array<{ value: number; short: string; label: string }> = [
  { value: 1, short: "PAS 1", label: "PAS 1 — Normal (sin ingreso a vía aérea)" },
  { value: 2, short: "PAS 2", label: "PAS 2 — Penetración sobre CV, expulsado" },
  { value: 3, short: "PAS 3", label: "PAS 3 — Penetración sobre CV, no expulsado" },
  { value: 4, short: "PAS 4", label: "PAS 4 — Contacta CV, expulsado" },
  { value: 5, short: "PAS 5", label: "PAS 5 — Contacta CV, no expulsado" },
  { value: 6, short: "PAS 6", label: "PAS 6 — Aspiración bajo CV, expulsado" },
  { value: 7, short: "PAS 7", label: "PAS 7 — Aspiración bajo CV, no expulsado" },
  { value: 8, short: "PAS 8", label: "PAS 8 — Aspiración silente (sin tos)" },
];

const TRIGGER_OPTIONS = [
  "Oportuno (valéculas)",
  "Retardado (senos piriformes)",
  "Muy retardado / ineficaz",
];

const RESIDUE_OPTIONS = [
  "1 — Ninguno",
  "2 — Traza",
  "3 — Leve",
  "4 — Moderado",
  "5 — Severo",
];

const EXTRA_CONDUCTS = [
  "Postura erguida a 90° durante y 30 min post-ingesta",
  "Control de volumen (bocados pequeños) y ritmo pausado",
  "Terapia fonoaudiológica deglutoria",
  "Flexión cervical (chin tuck) / maniobras compensatorias",
  "Solicitar videodeglución (VFSS) complementaria",
  "Coordinar seguimiento nutricional y curva ponderal",
  "Control FEES evolutivo",
];

function buildDefaultConsistencies(): ConsistencyEval[] {
  return [
    {
      id: "liq_claro",
      label: "Líquido claro",
      iddsi: "IDDSI 0",
      tested: true,
      trigger: TRIGGER_OPTIONS[0],
      pas: 1,
      residue: RESIDUE_OPTIONS[0],
      maneuver: "",
    },
    {
      id: "liq_nectar",
      label: "Líquido ligeramente espeso / Néctar",
      iddsi: "IDDSI 1–2",
      tested: true,
      trigger: TRIGGER_OPTIONS[0],
      pas: 1,
      residue: RESIDUE_OPTIONS[0],
      maneuver: "",
    },
    {
      id: "liq_miel",
      label: "Líquido moderadamente espeso / Miel",
      iddsi: "IDDSI 3",
      tested: false,
      trigger: TRIGGER_OPTIONS[0],
      pas: 1,
      residue: RESIDUE_OPTIONS[0],
      maneuver: "",
    },
    {
      id: "pure",
      label: "Puré / Semisólido",
      iddsi: "IDDSI 4",
      tested: true,
      trigger: TRIGGER_OPTIONS[0],
      pas: 1,
      residue: RESIDUE_OPTIONS[0],
      maneuver: "",
    },
    {
      id: "solido",
      label: "Sólido blando / Masticable",
      iddsi: "IDDSI 6–7",
      tested: false,
      trigger: TRIGGER_OPTIONS[0],
      pas: 1,
      residue: RESIDUE_OPTIONS[0],
      maneuver: "",
    },
  ];
}

function classifyPas(pas: number): {
  label: string;
  severity: "normal" | "mild" | "moderate" | "severe";
  badgeClass: string;
} {
  if (pas === 8) {
    return {
      label: "Aspiración silente (PAS 8)",
      severity: "severe",
      badgeClass: "bg-rose-100 text-rose-900 border-rose-300",
    };
  }
  if (pas >= 6) {
    return {
      label: `Aspiración traqueal (PAS ${pas})`,
      severity: "severe",
      badgeClass: "bg-rose-50 text-rose-800 border-rose-200",
    };
  }
  if (pas >= 4) {
    return {
      label: `Penetración laríngea profunda (PAS ${pas})`,
      severity: "moderate",
      badgeClass: "bg-amber-50 text-amber-900 border-amber-200",
    };
  }
  if (pas >= 2) {
    return {
      label: `Penetración laríngea leve (PAS ${pas})`,
      severity: "mild",
      badgeClass: "bg-sky-50 text-sky-800 border-sky-200",
    };
  }
  return {
    label: "Deglución segura sin penetración ni aspiración (PAS 1)",
    severity: "normal",
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
  };
}

export function FeesReportBuilder({
  patientLabel,
  onAttachToConsultation,
}: FeesReportBuilderProps) {
  const [population, setPopulation] = useState<"pediatrico" | "adulto">(
    "pediatrico"
  );
  const [indications, setIndications] = useState<string[]>([
    "Sospecha de disfagia orofaríngea",
    "Tos / ahogos con líquidos",
  ]);
  const [approach, setApproach] = useState(
    "Fosa nasal derecha, sin anestesia tópica (para preservar sensibilidad laringofaríngea)"
  );
  const [collaboration, setCollaboration] = useState(
    "Buena colaboración, estudio completo sin complicaciones."
  );

  // Fase 1: Anatomía y Murray
  const [velopharynx, setVelopharynx] = useState(
    "Cierre velofaríngeo competente, sin regurgitación nasal"
  );
  const [larynxAnatomy, setLarynxAnatomy] = useState(
    "Anatomía laríngea normal, movilidad cordal bilateral simétrica, sin hendidura posterior visible"
  );
  const [sensitivity, setSensitivity] = useState(
    "Conservada bilateralmente (reflejo aductor laríngeo presente)"
  );
  const [murrayScore, setMurrayScore] = useState<number>(0);

  // Fase 2: Consistencias IDDSI + PAS
  const [consistencies, setConsistencies] = useState<ConsistencyEval[]>(() =>
    buildDefaultConsistencies()
  );

  // Fase 3: Recomendaciones
  const [feedingRoute, setFeedingRoute] = useState(
    "Vía oral segura con adaptación de consistencias"
  );
  const [safeLiquid, setSafeLiquid] = useState(
    "Líquido espesado a consistencia néctar (IDDSI 2)"
  );
  const [safeSolid, setSafeSolid] = useState("Puré / semisólido (IDDSI 4)");
  const [conducts, setConducts] = useState<string[]>([
    "Postura erguida a 90° durante y 30 min post-ingesta",
    "Terapia fonoaudiológica deglutoria",
  ]);
  const [extraNotes, setExtraNotes] = useState("");
  const [copied, setCopied] = useState(false);
  const [justAttached, setJustAttached] = useState(false);

  const testedConsistencies = useMemo(
    () => consistencies.filter((c) => c.tested),
    [consistencies]
  );

  const worstPas = useMemo(() => {
    if (testedConsistencies.length === 0) return 1;
    return Math.max(...testedConsistencies.map((c) => c.pas));
  }, [testedConsistencies]);

  const pasStatus = useMemo(() => classifyPas(worstPas), [worstPas]);

  const handleResetNormal = () => {
    setJustAttached(false);
    setMurrayScore(0);
    setVelopharynx("Cierre velofaríngeo competente, sin regurgitación nasal");
    setLarynxAnatomy(
      "Anatomía laríngea normal, movilidad cordal bilateral simétrica, sin hendidura posterior visible"
    );
    setSensitivity(
      "Conservada bilateralmente (reflejo aductor laríngeo presente)"
    );
    setConsistencies(buildDefaultConsistencies());
    setFeedingRoute("Vía oral completa segura sin restricciones");
    setSafeLiquid("Líquido claro libre (IDDSI 0)");
    setSafeSolid("Acorde a edad / dieta general");
    setExtraNotes("");
  };

  const updateConsistency = (
    id: string,
    patch: Partial<ConsistencyEval>
  ) => {
    setJustAttached(false);
    setConsistencies((prev) =>
      prev.map((c) => (c.id === id ? { ...c, ...patch } : c))
    );
  };

  const toggleItem = (
    list: string[],
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    val: string
  ) => {
    setJustAttached(false);
    setter(list.includes(val) ? list.filter((x) => x !== val) : [...list, val]);
  };

  const generatedReportText = useMemo(() => {
    const dateStr = new Date().toLocaleDateString("es-ES");
    const murrayObj =
      MURRAY_OPTIONS.find((m) => m.value === murrayScore) ?? MURRAY_OPTIONS[0];

    const consistLines =
      testedConsistencies.length > 0
        ? testedConsistencies
            .map((c) => {
              const pasText =
                PAS_OPTIONS.find((p) => p.value === c.pas)?.label ??
                `PAS ${c.pas}`;
              const manText = c.maneuver.trim()
                ? ` | Estrategia/utensilio: ${c.maneuver.trim()}`
                : "";
              return `- ${c.label} (${c.iddsi}): Disparo ${c.trigger.toLowerCase()}; ${pasText}; Residuo faríngeo (Yale): ${c.residue}${manText}.`;
            })
            .join("\n")
        : "- No se administraron bolos de prueba durante la exploración.";

    const conductLines =
      conducts.length > 0
        ? conducts.map((c) => `- ${c}.`).join("\n")
        : "- Seguimiento clínico habitual.";

    return `INFORME DE FIBROENDOSCOPÍA DE LA DEGLUCIÓN (FEES)
Fecha: ${dateStr}
Paciente: ${patientLabel} (${population === "pediatrico" ? "Pediátrico" : "Adulto"})
Indicación: ${indications.join(", ") || "Evaluación funcional de la deglución"}
Técnica: ${approach}. ${collaboration}

1. ANATOMÍA, SENSIBILIDAD Y MANEJO BASAL DE SECRECIONES
- Cierre velofaríngeo: ${velopharynx}.
- Anatomía laríngea y movilidad cordal: ${larynxAnatomy}.
- Sensibilidad faringolaríngea: ${sensitivity}.
- Escala de Secreciones de Murray: Grado ${murrayObj.value}/3 — ${murrayObj.desc}.

2. EVALUACIÓN FUNCIONAL POR CONSISTENCIAS (IDDSI / PAS DE ROSENBEK / YALE)
${consistLines}

3. IMPRESIÓN DIAGNÓSTICA DEGLUTORIA
- Peor puntaje PAS registrado: ${worstPas}/8 — ${pasStatus.label}.
- Manejo de secreciones (Murray): Grado ${murrayScore}/3.
${
  worstPas >= 6 || murrayScore === 3
    ? "- Riesgo elevado de compromiso de vía aérea inferior; requiere estrictas medidas de protección y adaptación alimentaria."
    : worstPas >= 2 || murrayScore === 2
    ? "- Alteración de la seguridad/eficacia deglutoria que responde a modificación de consistencias y/o maniobras."
    : "- Función deglutoria orofaríngea conservada y segura para las consistencias evaluadas."
}

4. RECOMENDACIONES DE SEGURIDAD ALIMENTARIA Y PLAN
- Vía de alimentación: ${feedingRoute}.
- Líquidos recomendados: ${safeLiquid}.
- Alimentos / sólidos recomendados: ${safeSolid}.
${conductLines}${
      extraNotes.trim() ? `\n- Observaciones adicionales: ${extraNotes.trim()}` : ""
    }`;
  }, [
    patientLabel,
    population,
    indications,
    approach,
    collaboration,
    velopharynx,
    larynxAnatomy,
    sensitivity,
    murrayScore,
    testedConsistencies,
    worstPas,
    pasStatus.label,
    feedingRoute,
    safeLiquid,
    safeSolid,
    conducts,
    extraNotes,
  ]);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(generatedReportText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleAttach = () => {
    const overallSeverity =
      pasStatus.severity === "severe" || murrayScore === 3
        ? "severe"
        : pasStatus.severity === "moderate" || murrayScore === 2
        ? "moderate"
        : pasStatus.severity === "mild" || murrayScore === 1
        ? "mild"
        : "normal";

    const record: CompletedScaleRecord = {
      id: `fees-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      scaleId: "informe_fees",
      acronym: "FEES",
      title: "Informe de Fibroendoscopía de la Deglución (FEES)",
      scoreDisplay: `PAS ${worstPas}/8 · Murray ${murrayScore}/3`,
      severity: overallSeverity,
      interpretation: `${pasStatus.label}. Plan: ${feedingRoute} (${safeLiquid}).`,
      summaryText: generatedReportText,
      completedAt: new Date().toISOString(),
    };
    onAttachToConsultation(record);
    setJustAttached(true);
  };

  return (
    <div className="flex flex-col min-h-0 h-full bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      {/* Header */}
      <div className="p-5 border-b border-slate-200 space-y-3 bg-white">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-indigo-700 text-white">
                INFORME FEES
              </span>
              <span className="text-xs font-medium text-indigo-700">
                Disfagia Infantil y Adultos · IDDSI + PAS + Murray
              </span>
            </div>
            <h2 className="text-lg font-bold text-slate-900 mt-1">
              Informe de Fibroendoscopía de la Deglución (FEES)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Documenta anatomía, manejo de secreciones (Murray), prueba de
              consistencias IDDSI con PAS de Rosenbek (1–8) y plan de dieta segura.
            </p>
          </div>

          <div className="no-print flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={handleResetNormal}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-teal-200 bg-teal-50 text-xs font-medium text-teal-800 hover:bg-teal-100"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Todo normal
            </button>
            <button
              type="button"
              onClick={handleCopy}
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
                  Copiar informe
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
            <button
              type="button"
              onClick={handleAttach}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold shadow-sm transition"
            >
              {justAttached ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  Adjuntado
                </>
              ) : (
                <>
                  <FilePlus2 className="w-3.5 h-3.5" />
                  Adjuntar a consulta
                </>
              )}
            </button>
          </div>
        </div>

        {/* Live PAS + Murray score strip */}
        <div className="no-print flex flex-wrap items-center gap-2 text-xs">
          <span
            className={`px-2.5 py-1 rounded-full font-semibold border ${pasStatus.badgeClass}`}
          >
            Peor PAS: {worstPas}/8 — {pasStatus.label}
          </span>
          <span
            className={`px-2.5 py-1 rounded-full font-semibold border ${
              murrayScore >= 3
                ? "bg-rose-50 text-rose-800 border-rose-200"
                : murrayScore === 2
                ? "bg-amber-50 text-amber-900 border-amber-200"
                : "bg-emerald-50 text-emerald-800 border-emerald-200"
            }`}
          >
            Murray Secreciones: {murrayScore}/3
          </span>
        </div>
      </div>

      {/* Scrollable Builder Body */}
      <div className="flex-1 overflow-y-auto p-5 space-y-5">
        {/* Procedure Header */}
        <div className="no-print rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Datos del Estudio
            </span>
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setPopulation("pediatrico")}
                className={`px-2.5 py-1 rounded-md font-medium transition ${
                  population === "pediatrico"
                    ? "bg-teal-700 text-white"
                    : "text-slate-600"
                }`}
              >
                Pediátrico / Lactante
              </button>
              <button
                type="button"
                onClick={() => setPopulation("adulto")}
                className={`px-2.5 py-1 rounded-md font-medium transition ${
                  population === "adulto"
                    ? "bg-teal-700 text-white"
                    : "text-slate-600"
                }`}
              >
                Adulto
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {FEES_INDICATIONS.map((ind) => {
              const active = indications.includes(ind);
              return (
                <button
                  key={ind}
                  type="button"
                  onClick={() => toggleItem(indications, setIndications, ind)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition ${
                    active
                      ? "bg-teal-700 text-white border-teal-700"
                      : "bg-white text-slate-700 border-slate-200 hover:border-teal-400"
                  }`}
                >
                  {ind}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Abordaje / anestesia
              </label>
              <select
                value={approach}
                onChange={(e) => setApproach(e.target.value)}
                className="w-full text-xs rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
              >
                <option value="Fosa nasal derecha, sin anestesia tópica (para preservar sensibilidad laringofaríngea)">
                  Fosa derecha — Sin anestesia tópica (estándar FEES)
                </option>
                <option value="Fosa nasal izquierda, sin anestesia tópica (para preservar sensibilidad laringofaríngea)">
                  Fosa izquierda — Sin anestesia tópica (estándar FEES)
                </option>
                <option value="Fosa nasal derecha, con lubricante hidrosoluble sin anestésico">
                  Fosa derecha — Con lubricante sin anestésico
                </option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Colaboración / tolerancia
              </label>
              <select
                value={collaboration}
                onChange={(e) => setCollaboration(e.target.value)}
                className="w-full text-xs rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
              >
                <option value="Buena colaboración, estudio completo sin complicaciones.">
                  Buena colaboración, sin complicaciones
                </option>
                <option value="Llanto intermitente inicial con posterior adaptación que permitió evaluar deglución.">
                  Llanto intermitente inicial (pediátrico), estudio útil
                </option>
                <option value="Colaboración limitada; se priorizaron consistencias de mayor interés clínico.">
                  Colaboración limitada
                </option>
              </select>
            </div>
          </div>
        </div>

        {/* Phase 1: Anatomy & Murray Secretion Scale */}
        <div className="no-print rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase tracking-wider text-teal-900">
            1. Anatomía, Sensibilidad y Escala de Secreciones (Murray 0–3)
          </div>
          <div className="p-4 space-y-3.5 bg-white">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Cierre velofaríngeo
                </label>
                <select
                  value={velopharynx}
                  onChange={(e) => setVelopharynx(e.target.value)}
                  className="w-full text-xs rounded-lg border border-slate-200 px-2.5 py-1.5"
                >
                  <option value="Cierre velofaríngeo competente, sin regurgitación nasal">
                    Competente sin regurgitación
                  </option>
                  <option value="Incompetencia velofaríngea leve con escape mínimo">
                    Incompetencia leve
                  </option>
                  <option value="Incompetencia velofaríngea marcada con regurgitación nasal">
                    Incompetencia marcada (regurgitación)
                  </option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Anatomía laríngea y movilidad
                </label>
                <select
                  value={larynxAnatomy}
                  onChange={(e) => setLarynxAnatomy(e.target.value)}
                  className="w-full text-xs rounded-lg border border-slate-200 px-2.5 py-1.5"
                >
                  <option value="Anatomía laríngea normal, movilidad cordal bilateral simétrica, sin hendidura posterior visible">
                    Normal, movilidad simétrica
                  </option>
                  <option value="Signos de laringomalacia supraglótica, movilidad cordal conservada">
                    Laringomalacia
                  </option>
                  <option value="Paresia / parálisis cordal unilateral con cierre glótico incompleto">
                    Paresia / parálisis cordal
                  </option>
                  <option value="Sospecha de hendidura laríngea posterior (requiere laringoscopía directa)">
                    Sospecha de hendidura laríngea
                  </option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Sensibilidad faringolaríngea
                </label>
                <select
                  value={sensitivity}
                  onChange={(e) => setSensitivity(e.target.value)}
                  className="w-full text-xs rounded-lg border border-slate-200 px-2.5 py-1.5"
                >
                  <option value="Conservada bilateralmente (reflejo aductor laríngeo presente)">
                    Conservada bilateralmente
                  </option>
                  <option value="Disminuida (hipoestesia faringolaríngea)">
                    Disminuida (hipoestesia)
                  </option>
                  <option value="Severamente reducida / ausente">
                    Ausente / muy reducida
                  </option>
                </select>
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold text-slate-700 mb-1.5">
                Escala de Secreciones de Murray (0–3):
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                {MURRAY_OPTIONS.map((opt) => {
                  const selected = murrayScore === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        setMurrayScore(opt.value);
                        setJustAttached(false);
                      }}
                      className={`p-2.5 rounded-xl border text-left transition ${
                        selected
                          ? opt.value >= 2
                            ? "bg-amber-600 text-white border-amber-600 shadow-sm"
                            : "bg-teal-700 text-white border-teal-700 shadow-sm"
                          : "bg-white text-slate-700 border-slate-200 hover:border-teal-400"
                      }`}
                    >
                      <div className="text-xs font-bold">{opt.short}</div>
                      <div
                        className={`text-[11px] mt-0.5 leading-snug ${
                          selected ? "text-white/90" : "text-slate-500"
                        }`}
                      >
                        {opt.desc}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Phase 2: Consistency Trials (IDDSI + PAS + Yale) */}
        <div className="no-print rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-teal-900">
              2. Prueba de Consistencias (IDDSI + PAS de Rosenbek 1–8 + Residuo Yale)
            </span>
            <span className="text-[11px] text-slate-500">
              Activa solo las consistencias evaluadas
            </span>
          </div>
          <div className="divide-y divide-slate-200 bg-white">
            {consistencies.map((item) => (
              <div
                key={item.id}
                className={`p-4 space-y-2.5 transition ${
                  item.tested ? "bg-white" : "bg-slate-50/70 opacity-70"
                }`}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={item.tested}
                      onChange={(e) =>
                        updateConsistency(item.id, { tested: e.target.checked })
                      }
                      className="rounded border-slate-300 text-teal-700 focus:ring-teal-500"
                    />
                    <span className="text-sm font-semibold text-slate-900">
                      {item.label}
                    </span>
                    <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                      {item.iddsi}
                    </span>
                  </label>

                  {item.tested && (
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                        classifyPas(item.pas).badgeClass
                      }`}
                    >
                      PAS {item.pas}
                    </span>
                  )}
                </div>

                {item.tested && (
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5 pt-1">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        Disparo deglutorio
                      </label>
                      <select
                        value={item.trigger}
                        onChange={(e) =>
                          updateConsistency(item.id, { trigger: e.target.value })
                        }
                        className="w-full text-xs rounded-lg border border-slate-200 px-2 py-1.5 bg-white"
                      >
                        {TRIGGER_OPTIONS.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        PAS (Rosenbek 1–8)
                      </label>
                      <select
                        value={item.pas}
                        onChange={(e) =>
                          updateConsistency(item.id, {
                            pas: Number(e.target.value),
                          })
                        }
                        className="w-full text-xs rounded-lg border border-slate-200 px-2 py-1.5 bg-white font-medium"
                      >
                        {PAS_OPTIONS.map((p) => (
                          <option key={p.value} value={p.value}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        Residuo faríngeo (Yale)
                      </label>
                      <select
                        value={item.residue}
                        onChange={(e) =>
                          updateConsistency(item.id, { residue: e.target.value })
                        }
                        className="w-full text-xs rounded-lg border border-slate-200 px-2 py-1.5 bg-white"
                      >
                        {RESIDUE_OPTIONS.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        Utensilio / maniobra
                      </label>
                      <input
                        type="text"
                        value={item.maneuver}
                        onChange={(e) =>
                          updateConsistency(item.id, {
                            maneuver: e.target.value,
                          })
                        }
                        placeholder="Ej: mamadera flujo lento, cuchara..."
                        className="w-full text-xs rounded-lg border border-slate-200 px-2.5 py-1.5 bg-white"
                      />
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Phase 3: Diet Safety Recommendations */}
        <div className="no-print rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase tracking-wider text-teal-900">
            3. Recomendaciones de Seguridad Alimentaria y Plan Multidisciplinario
          </div>
          <div className="p-4 space-y-3 bg-white">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Vía de alimentación
                </label>
                <select
                  value={feedingRoute}
                  onChange={(e) => setFeedingRoute(e.target.value)}
                  className="w-full text-xs rounded-lg border border-slate-200 px-2.5 py-1.5"
                >
                  <option value="Vía oral completa segura sin restricciones">
                    Vía oral completa segura
                  </option>
                  <option value="Vía oral segura con adaptación de consistencias">
                    Vía oral con adaptación de consistencias
                  </option>
                  <option value="Vía oral terapéutica supervisada + soporte por sonda/gastrostomía">
                    Mixta (oral terapéutica + enteral)
                  </option>
                  <option value="Suspender vía oral (NPO) por riesgo elevado de aspiración; mantener nutrición enteral">
                    Suspender vía oral (NPO)
                  </option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Líquidos seguros
                </label>
                <select
                  value={safeLiquid}
                  onChange={(e) => setSafeLiquid(e.target.value)}
                  className="w-full text-xs rounded-lg border border-slate-200 px-2.5 py-1.5"
                >
                  <option value="Líquido claro libre (IDDSI 0)">
                    Líquido claro libre (IDDSI 0)
                  </option>
                  <option value="Líquido ligeramente espeso (IDDSI 1)">
                    Ligeramente espeso (IDDSI 1)
                  </option>
                  <option value="Líquido espesado a consistencia néctar (IDDSI 2)">
                    Espesado a néctar (IDDSI 2)
                  </option>
                  <option value="Líquido espesado a consistencia miel (IDDSI 3)">
                    Espesado a miel (IDDSI 3)
                  </option>
                  <option value="Evitar líquidos por vía oral">
                    Evitar líquidos por vía oral
                  </option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Alimentos / sólidos
                </label>
                <select
                  value={safeSolid}
                  onChange={(e) => setSafeSolid(e.target.value)}
                  className="w-full text-xs rounded-lg border border-slate-200 px-2.5 py-1.5"
                >
                  <option value="Acorde a edad / dieta general">
                    Acorde a edad / dieta general
                  </option>
                  <option value="Puré / semisólido (IDDSI 4)">
                    Puré / semisólido (IDDSI 4)
                  </option>
                  <option value="Sólido blando y húmedo (IDDSI 6)">
                    Sólido blando (IDDSI 6)
                  </option>
                  <option value="Nada por boca (NPO)">
                    Nada por boca (NPO)
                  </option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {EXTRA_CONDUCTS.map((c) => {
                const active = conducts.includes(c);
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => toggleItem(conducts, setConducts, c)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition ${
                      active
                        ? "bg-teal-700 text-white border-teal-700"
                        : "bg-white text-slate-700 border-slate-200 hover:border-teal-400"
                    }`}
                  >
                    {c}
                  </button>
                );
              })}
            </div>

            <textarea
              value={extraNotes}
              onChange={(e) => setExtraNotes(e.target.value)}
              rows={2}
              placeholder="Observaciones adicionales del FEES (ej. marca/dosis de espesante, pautas a padres o cuidadores)..."
              className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/30"
            />
          </div>
        </div>

        {/* Printable Report Preview */}
        <div className="rounded-xl border border-slate-300 bg-slate-50/60 overflow-hidden">
          <div className="no-print px-4 py-2 bg-slate-100 border-b border-slate-200 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700 inline-flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-teal-700" />
              Vista previa del Informe FEES (imprimible)
            </span>
          </div>
          <div className="p-5 bg-white">
            <pre className="text-xs sm:text-sm text-slate-800 whitespace-pre-wrap font-sans leading-relaxed">
              {generatedReportText}
            </pre>
            <div className="mt-8 pt-6 border-t border-dashed border-slate-300 flex justify-end">
              <div className="text-center w-64">
                <div className="border-t border-slate-500 pt-1 text-xs text-slate-600">
                  Firma y Sello — Otorrinolaringología / Deglución
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
