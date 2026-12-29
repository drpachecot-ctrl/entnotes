"use client";

import React, { useState } from "react";
import {
  Copy,
  Check,
  Download,
  Printer,
  RefreshCw,
  FileText,
  EyeOff,
  Eye,
  Sparkles,
} from "lucide-react";
import type {
  ClinicalNote,
  NoteTemplateId,
  PHIEntity,
} from "@/types/clinical";
import { NOTE_TEMPLATES } from "@/lib/templates";

interface ClinicalNotePanelProps {
  note: ClinicalNote | null;
  phi: PHIEntity[];
  templateId: NoteTemplateId;
  onTemplateChange: (id: NoteTemplateId) => void;
  onRegenerate: (customInstructions?: string) => void;
  isAnalyzing: boolean;
  onSectionChange: (sectionId: string, newContent: string) => void;
  onTaskToggle?: (taskId: string) => void;
}

function redactPhiText(text: string, phi: PHIEntity[]): string {
  let out = text;
  for (const item of phi) {
    if (!item.text || item.text.length < 2) continue;
    const escaped = item.text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    out = out.replace(new RegExp(escaped, "gi"), `[${item.type}_OCULTO]`);
  }
  return out;
}

function sanitizePlainEhrText(text: string): string {
  return text
    .replace(/^#{1,6}\s*/gm, "")
    .replace(/^\s*[-*_]{3,}\s*$/gm, "")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/__(.*?)__/g, "$1")
    .replace(/(^|\s)\*([^*\n]+)\*(?=\s|[.,;:!?]|$)/g, "$1$2")
    .replace(/^\s*\*\s+/gm, "- ")
    .replace(/[*#`]/g, "")
    .replace(/\p{Extended_Pictographic}/gu, "")
    .replace(/\uFE0F/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function ClinicalNotePanel({
  note,
  phi,
  templateId,
  onTemplateChange,
  onRegenerate,
  isAnalyzing,
  onSectionChange,
}: ClinicalNotePanelProps) {
  const [copiedAll, setCopiedAll] = useState(false);
  const [copiedSecId, setCopiedSecId] = useState<string | null>(null);
  const [maskPhi, setMaskPhi] = useState(false);
  const [customInstructions, setCustomInstructions] = useState("");

  const formatNoteForEhr = (currentNote: ClinicalNote): string => {
    const body = currentNote.sections
      .map((s) => {
        const cleanTitle = sanitizePlainEhrText(s.title).toUpperCase();
        const cleanContent = sanitizePlainEhrText(s.content);
        return `${cleanTitle}\n${cleanContent}`;
      })
      .join("\n\n");
    return maskPhi ? redactPhiText(body, phi) : body;
  };

  const handleCopyAll = async () => {
    if (!note) return;
    await navigator.clipboard.writeText(formatNoteForEhr(note));
    setCopiedAll(true);
    setTimeout(() => setCopiedAll(false), 2000);
  };

  const handleCopySection = async (id: string, title: string, content: string) => {
    const raw = `${sanitizePlainEhrText(title).toUpperCase()}\n${sanitizePlainEhrText(content)}`;
    await navigator.clipboard.writeText(maskPhi ? redactPhiText(raw, phi) : raw);
    setCopiedSecId(id);
    setTimeout(() => setCopiedSecId(null), 1500);
  };

  const handleDownloadTxt = () => {
    if (!note) return;
    const blob = new Blob([formatNoteForEhr(note)], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${note.templateLabel.toLowerCase().replace(/[^a-z0-9]+/gi, "-")}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4 pb-6">
      {/* Template selector strip */}
      <div className="no-print bg-white rounded-xl border border-slate-200 p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Plantilla de Otorrinolaringología
          </span>
          <div className="flex items-center gap-1.5">
            {phi.length > 0 && (
              <button
                type="button"
                onClick={() => setMaskPhi((v) => !v)}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium border transition ${
                  maskPhi
                    ? "bg-purple-50 text-purple-800 border-purple-200"
                    : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                }`}
                title="Anonimizar PHI detectado al copiar o exportar"
              >
                {maskPhi ? (
                  <EyeOff className="w-3.5 h-3.5" />
                ) : (
                  <Eye className="w-3.5 h-3.5" />
                )}
                {maskPhi ? "PHI oculto" : "Ocultar PHI"}
              </button>
            )}
            <button
              type="button"
              onClick={() => onRegenerate(customInstructions)}
              disabled={isAnalyzing}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 text-xs font-medium transition disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isAnalyzing ? "animate-spin" : ""}`}
              />
              Regenerar
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {NOTE_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => onTemplateChange(tpl.id)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                templateId === tpl.id
                  ? "bg-teal-700 text-white shadow-sm"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
              title={tpl.description}
            >
              {tpl.shortLabel}
            </button>
          ))}
        </div>

        <input
          type="text"
          value={customInstructions}
          onChange={(e) => setCustomInstructions(e.target.value)}
          placeholder="Instrucción opcional (ej. 'Resumir hallazgos de NFL en viñetas' o 'Detallar pautas para padres')..."
          className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500 bg-slate-50/70"
        />
      </div>

      {!note ? (
        <div className="flex flex-col items-center justify-center py-14 px-6 text-center bg-white rounded-2xl border border-dashed border-slate-300">
          <div className="w-12 h-12 rounded-2xl bg-teal-50 text-teal-700 flex items-center justify-center mb-3">
            <FileText className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-semibold text-slate-800">
            Tu nota clínica aparecerá aquí
          </h3>
          <p className="text-xs text-slate-500 mt-1 max-w-sm leading-relaxed">
            Pega la <strong>Historia Previa</strong> si el paciente ya vino
            antes, graba o escribe la consulta de hoy y presiona{" "}
            <strong>Generar Nota Clínica</strong>.
          </p>
        </div>
      ) : (
        <>
          {/* Compact Export Bar */}
          <div className="no-print bg-white rounded-xl border border-slate-200 px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
            <div className="inline-flex items-center gap-1.5 text-[11px] text-teal-700 bg-teal-50 px-2.5 py-1 rounded-full">
              <Sparkles className="w-3 h-3" />
              {note.modelUsed}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleCopyAll}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium transition"
              >
                {copiedAll ? (
                  <>
                    <Check className="w-3.5 h-3.5" /> Copiada
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" /> Copiar para EHR
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleDownloadTxt}
                className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                title="Descargar texto plano (.txt)"
              >
                <Download className="w-4 h-4" />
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

          {/* Editable Note Sections */}
          <div className="space-y-3">
            {note.sections.map((section) => {
              const displayVal = maskPhi
                ? redactPhiText(section.content, phi)
                : section.content;
              return (
                <div
                  key={section.id}
                  className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm"
                >
                  <div className="px-4 py-2 bg-slate-50/80 border-b border-slate-200 flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-teal-900">
                      {section.title}
                    </h3>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopySection(
                          section.id,
                          section.title,
                          section.content
                        )
                      }
                      className="no-print text-slate-400 hover:text-teal-700 p-1 rounded"
                      title="Copiar sección"
                    >
                      {copiedSecId === section.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                  <textarea
                    value={displayVal}
                    readOnly={maskPhi}
                    onChange={(e) =>
                      onSectionChange(section.id, e.target.value)
                    }
                    rows={Math.max(
                      3,
                      Math.min(10, displayVal.split("\n").length + 1)
                    )}
                    className="w-full p-4 text-sm text-slate-800 leading-relaxed focus:outline-none focus:bg-teal-50/20 resize-y"
                  />
                </div>
              );
            })}
          </div>

          {/* Clinical review disclaimer */}
          <p className="text-[11px] text-slate-400 text-center px-4">
            Asistencia documental con IA. El profesional médico debe revisar,
            validar y aprobar la nota clínica antes de incorporarla a la
            historia clínica oficial.
          </p>
        </>
      )}
    </div>
  );
}
