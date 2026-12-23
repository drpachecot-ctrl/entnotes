"use client";

import React, { useMemo, useState } from "react";
import {
  Check,
  Copy,
  FilePlus2,
  FileText,
  Printer,
  RotateCcw,
  Sparkles,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import type { CompletedScaleRecord } from "@/types/clinical";

interface NasofibroReportBuilderProps {
  patientLabel: string;
  onAttachToConsultation: (record: CompletedScaleRecord) => void;
}

interface FieldOptionGroup {
  id: string;
  label: string;
  options: string[];
  defaultNormal: string;
}

interface AnatomicalSection {
  id: string;
  title: string;
  fields: FieldOptionGroup[];
}

const INDICATIONS = [
  "Disfonía",
  "Ronquido / SAHOS / Hipertrofia adenoidea",
  "Obstrucción nasal / Rinosinusitis",
  "Globus faríngeo / Reflujo faringolaríngeo",
  "Estridor / Obstrucción aérea",
  "Tos crónica",
  "Disfagia / Evaluación deglutoria",
  "Control postoperatorio",
];

const ANESTHESIA_OPTIONS = [
  "Anestesia tópica nasal (lidocaína + oximetazolina)",
  "Lidocaína tópica en spray sin vasoconstrictor",
  "Sin anestesia tópica (procedimiento pediátrico / bien tolerado)",
];

const APPROACH_OPTIONS = [
  "Fosa nasal derecha",
  "Fosa nasal izquierda",
  "Bilateral",
];

const TOLERANCE_OPTIONS = [
  "Buena tolerancia, sin complicaciones.",
  "Tolerancia regular por reflejo nauseoso aumentado, sin complicaciones.",
  "Colaboración limitada; visualización satisfactoria de estructuras clave.",
];

const ANATOMICAL_SECTIONS: AnatomicalSection[] = [
  {
    id: "nasal",
    title: "1. Fosas Nasales",
    fields: [
      {
        id: "tabique",
        label: "Tabique nasal",
        defaultNormal: "Centrado, sin desviaciones obstructivas",
        options: [
          "Centrado, sin desviaciones obstructivas",
          "Desviación septal a derecha",
          "Desviación septal a izquierda",
          "Espolón septal obstructivo",
        ],
      },
      {
        id: "cornetes",
        label: "Cornetes inferiores",
        defaultNormal: "Eutróficos, mucosa rosada",
        options: [
          "Eutróficos, mucosa rosada",
          "Hipertrofia leve bilateral",
          "Hipertrofia moderada-severa",
          "Mucosa pálida y edematosa (aspecto alérgico)",
        ],
      },
      {
        id: "meato",
        label: "Meatos medios / secreciones",
        defaultNormal: "Libres, sin secreciones patológicas ni pólipos",
        options: [
          "Libres, sin secreciones patológicas ni pólipos",
          "Secreción mucopurulenta en meato medio",
          "Edema mucoso / descarga retronasal",
          "Pólipos nasales visibles",
        ],
      },
    ],
  },
  {
    id: "cavum",
    title: "2. Rinofaringe / Cavum",
    fields: [
      {
        id: "adenoides",
        label: "Tejido adenoideo (Grado Cassano)",
        defaultNormal: "Cavum libre, sin hipertrofia adenoidea",
        options: [
          "Cavum libre, sin hipertrofia adenoidea",
          "Grado I (oclusión coanal <25%)",
          "Grado II (oclusión coanal 25–50%)",
          "Grado III (oclusión coanal 50–75%)",
          "Grado IV (oclusión coanal >75%, obstructivo)",
        ],
      },
      {
        id: "tubarios",
        label: "Orificios tubarios",
        defaultNormal: "Libres y permeables bilateralmente",
        options: [
          "Libres y permeables bilateralmente",
          "Parcialmente contactados por tejido adenoideo",
          "Obstruidos bilateralmente",
        ],
      },
    ],
  },
  {
    id: "hipofaringe",
    title: "3. Orofaringe e Hipofaringe",
    fields: [
      {
        id: "base_lengua",
        label: "Base de lengua / amígdala lingual",
        defaultNormal: "De aspecto y volumen normal",
        options: [
          "De aspecto y volumen normal",
          "Hipertrofia moderada de amígdala lingual",
          "Hipertrofia marcada con contacto epiglótico",
        ],
      },
      {
        id: "senos_piriformes",
        label: "Valéculas y senos piriformes",
        defaultNormal: "Libres, simétricos, sin retención salival",
        options: [
          "Libres, simétricos, sin retención salival",
          "Estancamiento salival en senos piriformes",
          "Asimetría / lesión ocupante a estudiar",
        ],
      },
    ],
  },
  {
    id: "supraglotis",
    title: "4. Supraglotis",
    fields: [
      {
        id: "epiglotis",
        label: "Epiglotis",
        defaultNormal: "De morfología y posición normal",
        options: [
          "De morfología y posición normal",
          "En omega / tubular",
          "Signos de laringomalacia (colapso inspiratorio)",
          "Edema / eritema epiglótico",
        ],
      },
      {
        id: "bandas",
        label: "Bandas ventriculares",
        defaultNormal: "Normales, sin hiperfunción supraglótica",
        options: [
          "Normales, sin hiperfunción supraglótica",
          "Hiperfunción / constricción mediolateral en fonación",
          "Constricción anteroposterior",
        ],
      },
      {
        id: "aritenoides",
        label: "Aritenoides y comisura posterior",
        defaultNormal: "Mucosa normal, movilidad simétrica",
        options: [
          "Mucosa normal, movilidad simétrica",
          "Eritema y edema interaritenoideo (sugestivo de RFL)",
          "Hipertrofia / paquidermia de comisura posterior",
        ],
      },
    ],
  },
  {
    id: "glotis",
    title: "5. Glotis (Cuerdas Vocales)",
    fields: [
      {
        id: "movilidad",
        label: "Movilidad cordal",
        defaultNormal: "Móviles y simétricas bilateralmente en abducción y aducción",
        options: [
          "Móviles y simétricas bilateralmente en abducción y aducción",
          "Paresia de cuerda vocal derecha",
          "Paresia de cuerda vocal izquierda",
          "Parálisis de cuerda vocal derecha en posición paramediana",
          "Parálisis de cuerda vocal izquierda en posición paramediana",
        ],
      },
      {
        id: "borde_libre",
        label: "Borde libre y lesiones",
        defaultNormal: "Borde libre liso, blanquecino, sin lesiones",
        options: [
          "Borde libre liso, blanquecino, sin lesiones",
          "Nódulos vocales bilaterales simétricos (unión 1/3 ant-medio)",
          "Pólipo unilateral de cuerda vocal",
          "Quiste intracordal / sulcus vocalis",
          "Edema de Reinke bilateral",
          "Granuloma en proceso vocal posterior",
          "Lesión leucoplásica / vegetante (requiere biopsia)",
        ],
      },
      {
        id: "cierre_glotico",
        label: "Cierre glótico en fonación",
        defaultNormal: "Completo",
        options: [
          "Completo",
          "Hiato posterior leve",
          "Cierre en reloj de arena",
          "Hiato fusiforme / cierre incompleto",
        ],
      },
    ],
  },
  {
    id: "subglotis",
    title: "6. Subglotis",
    fields: [
      {
        id: "subglotis_estado",
        label: "Espacio subglótico",
        defaultNormal: "Libre y permeable en lo visualizado",
        options: [
          "Libre y permeable en lo visualizado",
          "Edema subglótico / pseudosulcus",
          "Estenosis subglótica a cuantificar",
          "No completamente visualizable",
        ],
      },
    ],
  },
];

interface RfsItem {
  id: string;
  label: string;
  options: Array<{ value: number; label: string }>;
}

const RFS_ITEMS: RfsItem[] = [
  {
    id: "rfs-1",
    label: "Edema subglótico (pseudosulcus)",
    options: [
      { value: 0, label: "0 — Ausente" },
      { value: 2, label: "2 — Presente" },
    ],
  },
  {
    id: "rfs-2",
    label: "Obliteración ventricular",
    options: [
      { value: 0, label: "0 — Ausente" },
      { value: 2, label: "2 — Parcial" },
      { value: 4, label: "4 — Completa" },
    ],
  },
  {
    id: "rfs-3",
    label: "Eritema / hiperemia",
    options: [
      { value: 0, label: "0 — Ausente" },
      { value: 2, label: "2 — Solo aritenoides" },
      { value: 4, label: "4 — Difuso" },
    ],
  },
  {
    id: "rfs-4",
    label: "Edema de cuerdas vocales",
    options: [
      { value: 0, label: "0 — Ausente" },
      { value: 1, label: "1 — Leve" },
      { value: 2, label: "2 — Moderado" },
      { value: 3, label: "3 — Severo" },
      { value: 4, label: "4 — Polipoide" },
    ],
  },
  {
    id: "rfs-5",
    label: "Edema laríngeo difuso",
    options: [
      { value: 0, label: "0 — Ausente" },
      { value: 1, label: "1 — Leve" },
      { value: 2, label: "2 — Moderado" },
      { value: 3, label: "3 — Severo" },
      { value: 4, label: "4 — Obstructivo" },
    ],
  },
  {
    id: "rfs-6",
    label: "Hipertrofia comisura posterior",
    options: [
      { value: 0, label: "0 — Ausente" },
      { value: 1, label: "1 — Leve" },
      { value: 2, label: "2 — Moderada" },
      { value: 3, label: "3 — Severa" },
      { value: 4, label: "4 — Obstructiva" },
    ],
  },
  {
    id: "rfs-7",
    label: "Granuloma / tejido de granulación",
    options: [
      { value: 0, label: "0 — Ausente" },
      { value: 2, label: "2 — Presente" },
    ],
  },
  {
    id: "rfs-8",
    label: "Moco endolaríngeo espeso",
    options: [
      { value: 0, label: "0 — Ausente" },
      { value: 2, label: "2 — Presente" },
    ],
  },
];

function buildNormalDefaults(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const sec of ANATOMICAL_SECTIONS) {
    for (const f of sec.fields) {
      out[f.id] = f.defaultNormal;
    }
  }
  return out;
}

export function NasofibroReportBuilder({
  patientLabel,
  onAttachToConsultation,
}: NasofibroReportBuilderProps) {
  const [selectedIndications, setSelectedIndications] = useState<string[]>([
    "Disfonía",
  ]);
  const [anesthesia, setAnesthesia] = useState(ANESTHESIA_OPTIONS[0]);
  const [approach, setApproach] = useState(APPROACH_OPTIONS[0]);
  const [tolerance, setTolerance] = useState(TOLERANCE_OPTIONS[0]);

  const [findings, setFindings] = useState<Record<string, string>>(() =>
    buildNormalDefaults()
  );
  const [sectionNotes, setSectionNotes] = useState<Record<string, string>>({});
  const [showRfs, setShowRfs] = useState(false);
  const [rfsScores, setRfsScores] = useState<Record<string, number>>({});
  const [customConclusion, setCustomConclusion] = useState("");
  const [copied, setCopied] = useState(false);
  const [justAttached, setJustAttached] = useState(false);

  const toggleIndication = (ind: string) => {
    setJustAttached(false);
    setSelectedIndications((prev) =>
      prev.includes(ind) ? prev.filter((x) => x !== ind) : [...prev, ind]
    );
  };

  const handleSetNormalAll = () => {
    setJustAttached(false);
    setFindings(buildNormalDefaults());
    setSectionNotes({});
    setRfsScores({});
    setCustomConclusion("");
  };

  const rfsTotal = useMemo(
    () => Object.values(rfsScores).reduce((a, b) => a + b, 0),
    [rfsScores]
  );
  const rfsAnswered = Object.keys(rfsScores).length;

  const abnormalHighlights = useMemo(() => {
    const items: string[] = [];
    for (const sec of ANATOMICAL_SECTIONS) {
      for (const f of sec.fields) {
        const val = findings[f.id];
        if (val && val !== f.defaultNormal) {
          items.push(`${f.label}: ${val}`);
        }
      }
    }
    return items;
  }, [findings]);

  const generatedReportText = useMemo(() => {
    const dateStr = new Date().toLocaleDateString("es-ES");
    const indText =
      selectedIndications.length > 0
        ? selectedIndications.join(", ")
        : "Evaluación endoscópica ORL";

    const bodyLines = ANATOMICAL_SECTIONS.map((sec) => {
      const fieldLines = sec.fields
        .map((f) => `- ${f.label}: ${findings[f.id] || f.defaultNormal}.`)
        .join("\n");
      const extra = sectionNotes[sec.id]?.trim()
        ? `\n- Observaciones: ${sectionNotes[sec.id].trim()}`
        : "";
      return `${sec.title.toUpperCase()}\n${fieldLines}${extra}`;
    }).join("\n\n");

    const rfsBlock =
      rfsAnswered > 0
        ? `\n\nPUNTAJE RFS (Reflux Finding Score — Belafsky): ${rfsTotal} / 26 — ${
            rfsTotal > 7
              ? "POSITIVO (>7, altamente sugestivo de Reflujo Faringolaríngeo)"
              : "Negativo (≤7)"
          }`
        : "";

    const autoConclusion =
      abnormalHighlights.length === 0
        ? "Nasofibrolaringoscopía flexible dentro de parámetros anatómicos y funcionales normales. Sin lesiones ocupantes ni alteración de la movilidad cordal."
        : abnormalHighlights.map((h) => `- ${h}.`).join("\n");

    const finalConclusion = customConclusion.trim()
      ? `${autoConclusion}\n${customConclusion.trim()}`
      : autoConclusion;

    return `INFORME DE NASOFIBROLARINGOSCOPÍA FLEXIBLE (NFL)
Fecha: ${dateStr}
Paciente: ${patientLabel}
Indicación: ${indText}
Técnica: Abordaje por ${approach.toLowerCase()}. ${anesthesia}. ${tolerance}

${bodyLines}${rfsBlock}

CONCLUSIÓN ENDOSCÓPICA:
${finalConclusion}`;
  }, [
    patientLabel,
    selectedIndications,
    approach,
    anesthesia,
    tolerance,
    findings,
    sectionNotes,
    rfsAnswered,
    rfsTotal,
    abnormalHighlights,
    customConclusion,
  ]);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(generatedReportText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleAttach = () => {
    const scoreDisplay =
      rfsAnswered > 0
        ? `RFS ${rfsTotal}/26`
        : abnormalHighlights.length === 0
        ? "Normal"
        : `${abnormalHighlights.length} hallazgo(s)`;

    const severity =
      rfsTotal > 7 || abnormalHighlights.length >= 2
        ? "moderate"
        : abnormalHighlights.length === 1
        ? "mild"
        : "normal";

    const record: CompletedScaleRecord = {
      id: `nfl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      scaleId: "informe_nfl",
      acronym: "NFL",
      title: "Informe de Nasofibrolaringoscopía",
      scoreDisplay,
      severity,
      interpretation:
        abnormalHighlights.length > 0
          ? abnormalHighlights.join(" | ")
          : "Estudio endoscópico dentro de límites normales.",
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
                INFORME NFL
              </span>
              <span className="text-xs font-medium text-indigo-700">
                Plantilla Estructurada ORL
              </span>
            </div>
            <h2 className="text-lg font-bold text-slate-900 mt-1">
              Informe de Nasofibrolaringoscopía Flexible
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Marca los hallazgos por región anatómica para generar un informe
              formal listo para imprimir, copiar o adjuntar a la consulta.
            </p>
          </div>

          <div className="no-print flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={handleSetNormalAll}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-teal-200 bg-teal-50 text-xs font-medium text-teal-800 hover:bg-teal-100"
              title="Restablecer todas las regiones a parámetros normales"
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

        {/* Summary status strip */}
        <div className="no-print flex flex-wrap items-center gap-2 text-xs">
          <span
            className={`px-2.5 py-1 rounded-full font-semibold border ${
              abnormalHighlights.length === 0
                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                : "bg-amber-50 text-amber-900 border-amber-200"
            }`}
          >
            {abnormalHighlights.length === 0
              ? "Sin hallazgos patológicos marcados"
              : `${abnormalHighlights.length} hallazgo(s) patológico(s) marcado(s)`}
          </span>
          {rfsAnswered > 0 && (
            <span
              className={`px-2.5 py-1 rounded-full font-semibold border ${
                rfsTotal > 7
                  ? "bg-rose-50 text-rose-800 border-rose-200"
                  : "bg-emerald-50 text-emerald-800 border-emerald-200"
              }`}
            >
              RFS (Belafsky): {rfsTotal} / 26{" "}
              {rfsTotal > 7 ? "(Positivo RFL)" : "(Normal)"}
            </span>
          )}
        </div>
      </div>

      {/* Scrollable Builder Body */}
      <div className="flex-1 overflow-y-auto p-5 space-y-5">
        {/* Procedure metadata */}
        <div className="no-print rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-600">
            Datos del Procedimiento
          </div>

          <div>
            <div className="text-xs font-medium text-slate-700 mb-1.5">
              Indicación / Motivo del estudio:
            </div>
            <div className="flex flex-wrap gap-1.5">
              {INDICATIONS.map((ind) => {
                const active = selectedIndications.includes(ind);
                return (
                  <button
                    key={ind}
                    type="button"
                    onClick={() => toggleIndication(ind)}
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
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Vía de abordaje
              </label>
              <select
                value={approach}
                onChange={(e) => {
                  setApproach(e.target.value);
                  setJustAttached(false);
                }}
                className="w-full text-xs rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-teal-500/30"
              >
                {APPROACH_OPTIONS.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Anestesia tópica
              </label>
              <select
                value={anesthesia}
                onChange={(e) => {
                  setAnesthesia(e.target.value);
                  setJustAttached(false);
                }}
                className="w-full text-xs rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-teal-500/30"
              >
                {ANESTHESIA_OPTIONS.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Tolerancia
              </label>
              <select
                value={tolerance}
                onChange={(e) => {
                  setTolerance(e.target.value);
                  setJustAttached(false);
                }}
                className="w-full text-xs rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-teal-500/30"
              >
                {TOLERANCE_OPTIONS.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Anatomical Checklist Sections */}
        <div className="no-print space-y-3.5">
          {ANATOMICAL_SECTIONS.map((sec) => (
            <div
              key={sec.id}
              className="rounded-xl border border-slate-200 overflow-hidden"
            >
              <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase tracking-wider text-teal-900">
                {sec.title}
              </div>
              <div className="p-4 space-y-3 bg-white">
                {sec.fields.map((field) => {
                  const currentVal = findings[field.id] || field.defaultNormal;
                  return (
                    <div key={field.id} className="space-y-1.5">
                      <div className="text-xs font-semibold text-slate-700">
                        {field.label}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {field.options.map((opt) => {
                          const isSelected = currentVal === opt;
                          const isNormalOpt = opt === field.defaultNormal;
                          return (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => {
                                setFindings((prev) => ({
                                  ...prev,
                                  [field.id]: opt,
                                }));
                                setJustAttached(false);
                              }}
                              className={`px-2.5 py-1 rounded-lg text-xs border text-left transition ${
                                isSelected
                                  ? isNormalOpt
                                    ? "bg-emerald-700 text-white border-emerald-700 font-medium"
                                    : "bg-amber-600 text-white border-amber-600 font-medium"
                                  : "bg-white text-slate-700 border-slate-200 hover:border-teal-400"
                              }`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}

                <input
                  type="text"
                  value={sectionNotes[sec.id] ?? ""}
                  onChange={(e) => {
                    setSectionNotes((prev) => ({
                      ...prev,
                      [sec.id]: e.target.value,
                    }));
                    setJustAttached(false);
                  }}
                  placeholder={`Observación adicional en ${sec.title.replace(/^\d+\.\s*/, "")} (opcional)...`}
                  className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/30"
                />
              </div>
            </div>
          ))}
        </div>

        {/* Optional Belafsky RFS Score Accordion */}
        <div className="no-print rounded-xl border border-indigo-200 overflow-hidden bg-indigo-50/30">
          <button
            type="button"
            onClick={() => setShowRfs((v) => !v)}
            className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-indigo-50/60 transition"
          >
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-700" />
              <span className="text-xs font-bold text-indigo-950">
                Incluir Puntaje RFS (Reflux Finding Score — Belafsky, 0–26)
              </span>
              {rfsAnswered > 0 && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-indigo-700 text-white">
                  {rfsTotal} / 26 {rfsTotal > 7 ? "· Positivo" : "· Normal"}
                </span>
              )}
            </div>
            {showRfs ? (
              <ChevronUp className="w-4 h-4 text-indigo-600" />
            ) : (
              <ChevronDown className="w-4 h-4 text-indigo-600" />
            )}
          </button>

          {showRfs && (
            <div className="p-4 pt-2 border-t border-indigo-100 space-y-2.5 bg-white">
              <p className="text-[11px] text-slate-500">
                Punto de corte validado: <strong>RFS &gt; 7</strong> indica alta
                probabilidad (&gt;95%) de Reflujo Faringolaríngeo (Belafsky PC et
                al.).
              </p>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {RFS_ITEMS.map((item) => (
                  <div
                    key={item.id}
                    className="p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <span className="text-xs font-medium text-slate-800">
                      {item.label}
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {item.options.map((opt) => {
                        const selected = rfsScores[item.id] === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => {
                              setRfsScores((prev) => ({
                                ...prev,
                                [item.id]: opt.value,
                              }));
                              setJustAttached(false);
                            }}
                            className={`px-2 py-1 rounded-md text-[11px] font-medium border transition ${
                              selected
                                ? "bg-indigo-700 text-white border-indigo-700"
                                : "bg-white text-slate-600 border-slate-200 hover:border-indigo-400"
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Extra Conclusion / Recommendations */}
        <div className="no-print space-y-1.5">
          <label className="text-xs font-semibold text-slate-700">
            Conclusión o recomendación adicional (opcional):
          </label>
          <textarea
            value={customConclusion}
            onChange={(e) => {
              setCustomConclusion(e.target.value);
              setJustAttached(false);
            }}
            rows={2}
            placeholder="Ej: Se sugiere rehabilitación fonoaudiológica vocal, medidas antirreflujo y control endoscópico en 8 semanas..."
            className="w-full p-3 text-xs rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/30"
          />
        </div>

        {/* Live Printable / Copyable Report Preview */}
        <div className="rounded-xl border border-slate-300 bg-slate-50/60 overflow-hidden">
          <div className="no-print px-4 py-2 bg-slate-100 border-b border-slate-200 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700 inline-flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-teal-700" />
              Vista previa del Informe de Nasofibrolaringoscopía (imprimible)
            </span>
          </div>
          <div className="p-5 bg-white">
            <pre className="text-xs sm:text-sm text-slate-800 whitespace-pre-wrap font-sans leading-relaxed">
              {generatedReportText}
            </pre>
            <div className="mt-8 pt-6 border-t border-dashed border-slate-300 flex justify-end">
              <div className="text-center w-60">
                <div className="border-t border-slate-500 pt-1 text-xs text-slate-600">
                  Firma y Sello — Otorrinolaringología
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
