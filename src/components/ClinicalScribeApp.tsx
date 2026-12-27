"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Search,
  Sparkles,
  FileText,
  BrainCircuit,
  MessageSquareText,
  Cloud,
  CloudOff,
  Trash2,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  Clock,
  BookOpen,
  Settings2,
  History,
  ClipboardCheck,
  Menu,
  X,
  LogOut,
  Database,
} from "lucide-react";
import type {
  AnalysisResponse,
  AwsStatusResponse,
  ChatMessage,
  CompletedScaleRecord,
  ConsultationRecord,
  ExecutionMode,
  NoteTemplateId,
} from "@/types/clinical";
import { DEFAULT_SPECIALTY, getTemplateById } from "@/lib/templates";
import { SAMPLE_CONSULTATIONS } from "@/lib/demo/sampleConsultations";
import { ORL_SCALES } from "@/lib/scales/orlScales";
import { AudioRecorderBar } from "./AudioRecorderBar";
import { ClinicalNotePanel } from "./ClinicalNotePanel";
import { ComprehendMedicalPanel } from "./ComprehendMedicalPanel";
import { AskAssistantPanel } from "./AskAssistantPanel";
import { AwsSetupModal } from "./AwsSetupModal";
import { ScalesRepositoryView } from "./ScalesRepositoryView";

const STORAGE_KEY = "clinica_scribe_orl_v2";
const COMPREHEND_PREF_KEY = "entnotes_use_comprehend_v1";

function createBlankConsultation(): ConsultationRecord {
  const now = new Date().toISOString();
  return {
    id: `cons-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    patientLabel: "Nueva consulta ORL",
    specialty: DEFAULT_SPECIALTY,
    language: "es",
    templateId: "orl_general",
    createdAt: now,
    updatedAt: now,
    durationSeconds: 0,
    transcript: "",
    contextNotes: "",
    analysis: null,
    chatHistory: [],
  };
}

function normalizeConsultation(raw: Partial<ConsultationRecord>): ConsultationRecord {
  const fallback = createBlankConsultation();
  return {
    ...fallback,
    ...raw,
    id: raw.id || fallback.id,
    patientLabel: typeof raw.patientLabel === "string" ? raw.patientLabel : fallback.patientLabel,
    specialty: typeof raw.specialty === "string" ? raw.specialty : DEFAULT_SPECIALTY,
    language: raw.language === "en" ? "en" : "es",
    templateId: raw.templateId || "orl_general",
    createdAt: raw.createdAt || fallback.createdAt,
    updatedAt: raw.updatedAt || fallback.updatedAt,
    durationSeconds: typeof raw.durationSeconds === "number" ? raw.durationSeconds : 0,
    transcript: typeof raw.transcript === "string" ? raw.transcript : "",
    contextNotes: typeof raw.contextNotes === "string" ? raw.contextNotes : "",
    analysis: raw.analysis && raw.analysis.note && raw.analysis.comprehend ? raw.analysis : null,
    chatHistory: Array.isArray(raw.chatHistory) ? raw.chatHistory : [],
    completedScales: Array.isArray(raw.completedScales) ? raw.completedScales : [],
  };
}

function createInitialConsultations(): ConsultationRecord[] {
  const first = SAMPLE_CONSULTATIONS[0];
  const staticIso = "2026-01-01T12:00:00.000Z";
  return [
    {
      id: "cons-orl-welcome",
      patientLabel: first.patientLabel,
      specialty: DEFAULT_SPECIALTY,
      language: "es",
      templateId: first.templateId,
      createdAt: staticIso,
      updatedAt: staticIso,
      durationSeconds: first.durationSeconds,
      transcript: first.transcript,
      contextNotes: first.contextNotes,
      analysis: null,
      chatHistory: [],
      completedScales: [],
    },
  ];
}

export function ClinicalScribeApp() {
  const router = useRouter();
  const [consultations, setConsultations] = useState<ConsultationRecord[]>(() =>
    createInitialConsultations()
  );
  const [activeId, setActiveId] = useState<string>("cons-orl-welcome");
  const [activeView, setActiveView] = useState<"consultation" | "scales">(
    "consultation"
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobilePane, setMobilePane] = useState<"input" | "output">("input");

  const [searchQuery, setSearchQuery] = useState("");
  const [leftTab, setLeftTab] = useState<"transcript" | "history">("transcript");
  const [rightTab, setRightTab] = useState<"note" | "comprehend" | "ask">("note");

  const [awsStatus, setAwsStatus] = useState<AwsStatusResponse | null>(null);
  const [mode, setMode] = useState<ExecutionMode>("auto");
  const [useComprehendMedical, setUseComprehendMedical] = useState<boolean>(false);
  const [setupModalOpen, setSetupModalOpen] = useState(false);

  // Cloud sync & Auth states
  const [cloudSyncEnabled, setCloudSyncEnabled] = useState(false);
  const [syncState, setSyncState] = useState<
    "idle" | "syncing" | "synced" | "error"
  >("idle");
  const [authState, setAuthState] = useState<{
    authEnabled: boolean;
    username: string | null;
  }>({ authEnabled: false, username: null });

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isAsking, setIsAsking] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [infoBanner, setInfoBanner] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const syncConsultationToCloud = useCallback(
    async (record: ConsultationRecord) => {
      if (!cloudSyncEnabled) return;
      setSyncState("syncing");
      try {
        const res = await fetch("/api/consultations", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(record),
        });
        if (!res.ok) throw new Error("Sync failed");
        setSyncState("synced");
      } catch {
        setSyncState("error");
      }
    },
    [cloudSyncEnabled]
  );

  // Hydrate from localStorage + DynamoDB cloud
  useEffect(() => {
    let localRecords: ConsultationRecord[] = [];
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<ConsultationRecord>[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          localRecords = parsed.map(normalizeConsultation);
          setConsultations(localRecords);
          setActiveId(localRecords[0].id);
        }
      }
      const savedPref = localStorage.getItem(COMPREHEND_PREF_KEY);
      if (savedPref === "true") {
        setUseComprehendMedical(true);
      }
    } catch {
      // ignore storage errors
    } finally {
      setHydrated(true);
    }

    // Load cloud consultations from DynamoDB if enabled
    fetch("/api/consultations")
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            enabled?: boolean;
            consultations?: ConsultationRecord[];
            error?: string;
          } | null
        ) => {
          if (!data?.enabled) return;
          setCloudSyncEnabled(true);
          if (data.error) {
            setSyncState("error");
            return;
          }
          setSyncState("synced");
          const cloudList = Array.isArray(data.consultations)
            ? data.consultations.map(normalizeConsultation)
            : [];
          if (cloudList.length > 0) {
            // Combinar por id tomando la versión más reciente
            const map = new Map<string, ConsultationRecord>();
            for (const c of localRecords) map.set(c.id, c);
            for (const c of cloudList) {
              const existing = map.get(c.id);
              if (
                !existing ||
                new Date(c.updatedAt).getTime() >=
                  new Date(existing.updatedAt).getTime()
              ) {
                map.set(c.id, c);
              }
            }
            const merged = Array.from(map.values()).sort(
              (a, b) =>
                new Date(b.updatedAt).getTime() -
                new Date(a.updatedAt).getTime()
            );
            setConsultations(merged);
            setActiveId(merged[0].id);
          }
        }
      )
      .catch(() => {
        // ignore offline cloud fetch
      });
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(consultations));
    } catch {
      // ignore quota errors
    }
  }, [consultations, hydrated]);

  // Fetch AWS status & Auth session
  useEffect(() => {
    fetch("/api/status")
      .then((res) => {
        if (res.status === 401) {
          window.location.replace("/login");
          return null;
        }
        return res.ok ? res.json() : null;
      })
      .then((data: AwsStatusResponse | null) => {
        if (data && data.services) {
          setAwsStatus(data);
          setMode(data.configured ? "aws" : "demo");
        }
      })
      .catch(() => {
        setMode("demo");
      });

    fetch("/api/auth/session")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) {
          if (data.authEnabled && !data.authenticated) {
            window.location.replace("/login");
            return;
          }
          setAuthState({
            authEnabled: Boolean(data.authEnabled),
            username: data.username ?? null,
          });
        }
      })
      .catch(() => {
        // ignore
      });
  }, []);

  const activeConsultation = useMemo(
    () =>
      consultations.find((c) => c.id === activeId) ??
      consultations[0] ??
      createInitialConsultations()[0],
    [consultations, activeId]
  );

  // Debounced auto-save to DynamoDB when active consultation edits settle
  useEffect(() => {
    if (!hydrated || !cloudSyncEnabled || !activeConsultation) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      syncConsultationToCloud(activeConsultation);
    }, 1400);
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [activeConsultation, hydrated, cloudSyncEnabled, syncConsultationToCloud]);

  const filteredConsultations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return consultations;
    return consultations.filter(
      (c) =>
        (c.patientLabel ?? "").toLowerCase().includes(q) ||
        (c.transcript ?? "").toLowerCase().includes(q) ||
        (c.contextNotes ?? "").toLowerCase().includes(q)
    );
  }, [consultations, searchQuery]);

  const updateActive = (
    updater: (prev: ConsultationRecord) => ConsultationRecord
  ) => {
    setConsultations((list) =>
      list.map((c) =>
        c.id === activeConsultation.id
          ? { ...updater(c), updatedAt: new Date().toISOString() }
          : c
      )
    );
  };

  const handleNewConsultation = () => {
    const fresh = createBlankConsultation();
    setConsultations((prev) => [fresh, ...prev]);
    setActiveId(fresh.id);
    setActiveView("consultation");
    setMobileMenuOpen(false);
    setMobilePane("input");
    setErrorBanner(null);
    setInfoBanner(null);
    setLeftTab("transcript");
    setRightTab("note");
  };

  const handleAttachScaleToConsultation = (record: CompletedScaleRecord) => {
    updateActive((prev) => {
      const existing = prev.completedScales ?? [];
      return {
        ...prev,
        completedScales: [record, ...existing],
      };
    });
    setInfoBanner(
      `${record.acronym} (${record.scoreDisplay}) adjuntado a ${activeConsultation.patientLabel}: se integrará en la Anamnesis y en la Hipótesis Diagnóstica al generar la nota.`
    );
  };

  const handleDeleteCompletedScale = (recordId: string) => {
    updateActive((prev) => ({
      ...prev,
      completedScales: (prev.completedScales ?? []).filter(
        (r) => r.id !== recordId
      ),
    }));
  };

  const handleDeleteConsultation = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (cloudSyncEnabled) {
      fetch(`/api/consultations?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      }).catch(() => {});
    }
    setConsultations((prev) => {
      const next = prev.filter((c) => c.id !== id);
      if (next.length === 0) {
        const blank = createBlankConsultation();
        setActiveId(blank.id);
        return [blank];
      }
      if (activeId === id) {
        setActiveId(next[0].id);
      }
      return next;
    });
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const handleLoadSample = (sampleId: string) => {
    const sample = SAMPLE_CONSULTATIONS.find((s) => s.id === sampleId);
    if (!sample) return;
    setErrorBanner(null);
    setInfoBanner(`Caso ORL cargado (con Historia Previa): ${sample.label}`);
    updateActive((prev) => ({
      ...prev,
      patientLabel: sample.patientLabel,
      specialty: DEFAULT_SPECIALTY,
      language: "es",
      templateId: sample.templateId,
      durationSeconds: sample.durationSeconds,
      transcript: sample.transcript,
      contextNotes: sample.contextNotes,
      analysis: null,
      chatHistory: [],
    }));
  };

  const handleAnalyze = async (
    overrideTemplateId?: NoteTemplateId,
    customInstructions?: string
  ) => {
    const hasScales = (activeConsultation.completedScales?.length ?? 0) > 0;
    if (!activeConsultation.transcript.trim() && !hasScales) {
      setErrorBanner(
        "Primero inicia el micrófono, escribe la transcripción o adjunta una escala/cuestionario ORL."
      );
      return;
    }

    setIsAnalyzing(true);
    setErrorBanner(null);
    setInfoBanner(null);

    const targetTemplate = overrideTemplateId ?? activeConsultation.templateId;

    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transcript: activeConsultation.transcript,
          contextNotes: activeConsultation.contextNotes,
          completedScales: activeConsultation.completedScales ?? [],
          specialty: DEFAULT_SPECIALTY,
          language: "es",
          templateId: targetTemplate,
          mode,
          useComprehendMedical,
          includeOntologies: useComprehendMedical,
          detectPhi: useComprehendMedical,
          customInstructions,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Error al procesar la consulta.");
      }

      const analysis = data as AnalysisResponse;
      updateActive((prev) => ({
        ...prev,
        templateId: targetTemplate,
        analysis,
      }));
      // En celular, cambiar automáticamente al panel de Nota generada
      setMobilePane("output");
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : "Error inesperado al analizar."
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleTemplateChange = (newTemplateId: NoteTemplateId) => {
    updateActive((prev) => ({ ...prev, templateId: newTemplateId }));
    if (activeConsultation.analysis && activeConsultation.transcript.trim()) {
      handleAnalyze(newTemplateId);
    }
  };

  const handleAskQuestion = async (question: string) => {
    const userMsg: ChatMessage = {
      id: `msg-u-${Date.now()}`,
      role: "user",
      content: question,
      createdAt: new Date().toISOString(),
    };

    updateActive((prev) => ({
      ...prev,
      chatHistory: [...prev.chatHistory, userMsg],
    }));

    setIsAsking(true);
    setErrorBanner(null);

    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question,
          transcript: activeConsultation.transcript,
          contextNotes: activeConsultation.contextNotes,
          completedScales: activeConsultation.completedScales ?? [],
          note: activeConsultation.analysis?.note ?? null,
          comprehend: activeConsultation.analysis?.comprehend ?? null,
          mode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Error al consultar al asistente.");
      }
      const assistantMsg: ChatMessage = {
        id: `msg-a-${Date.now()}`,
        role: "assistant",
        content: data.answer,
        createdAt: new Date().toISOString(),
      };
      updateActive((prev) => ({
        ...prev,
        chatHistory: [...prev.chatHistory, assistantMsg],
      }));
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : "Error en el asistente clínico."
      );
    } finally {
      setIsAsking(false);
    }
  };

  const comprehend = activeConsultation.analysis?.comprehend ?? null;
  const note = activeConsultation.analysis?.note ?? null;
  const telemetry = activeConsultation.analysis?.telemetry ?? [];
  const warnings = activeConsultation.analysis?.warnings ?? [];
  const hasPriorHistory = Boolean(activeConsultation.contextNotes.trim());

  return (
    <div className="h-[100dvh] flex overflow-hidden bg-slate-50 relative">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="no-print fixed inset-0 z-30 bg-slate-900/40 backdrop-blur-sm lg:hidden"
        />
      )}

      {/* Responsive Left Sidebar (Drawer on mobile, fixed rail on desktop) */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-40 w-72 bg-white border-r border-slate-200 flex flex-col transform transition-transform duration-200 ease-out lg:static lg:translate-x-0 lg:w-64 xl:w-72 shrink-0 ${
          mobileMenuOpen ? "translate-x-0 shadow-2xl" : "-translate-x-full"
        }`}
      >
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between lg:justify-center bg-white">
          <img
            src="/entnotes-wordmark.png"
            alt="ENTNotes"
            className="h-16 lg:h-20 w-auto object-contain"
          />
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
            aria-label="Cerrar menú"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-3 space-y-2 border-b border-slate-100">
          <button
            type="button"
            onClick={handleNewConsultation}
            className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium shadow-sm transition"
          >
            <Plus className="w-4 h-4" />
            Nueva consulta
          </button>

          {/* Navegación Consultas vs Repositorio de Documentos y Escalas ORL */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200">
            <button
              type="button"
              onClick={() => {
                setActiveView("consultation");
                setMobileMenuOpen(false);
              }}
              className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-semibold transition ${
                activeView === "consultation"
                  ? "bg-white text-teal-800 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              Consultas
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveView("scales");
                setMobileMenuOpen(false);
              }}
              className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-semibold transition ${
                activeView === "scales"
                  ? "bg-white text-teal-800 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <ClipboardCheck className="w-3.5 h-3.5" />
              Docs ({ORL_SCALES.length + 2})
            </button>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar paciente o nota..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/30"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          <div className="px-2 py-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Consultas ORL ({filteredConsultations.length})</span>
            {cloudSyncEnabled ? (
              <span
                className={`inline-flex items-center gap-1 normal-case font-medium ${
                  syncState === "error"
                    ? "text-rose-600"
                    : syncState === "syncing"
                    ? "text-teal-600"
                    : "text-emerald-600"
                }`}
                title="Sincronización automática con Amazon DynamoDB"
              >
                <Database className="w-3 h-3" />
                {syncState === "syncing"
                  ? "Guardando..."
                  : syncState === "error"
                  ? "Error nube"
                  : "DynamoDB"}
              </span>
            ) : (
              <span
                className="inline-flex items-center gap-1 normal-case text-slate-400"
                title="Guardado en este dispositivo"
              >
                <CloudOff className="w-3 h-3" />
                Local
              </span>
            )}
          </div>

          {filteredConsultations.map((c) => {
            const isSelected = c.id === activeConsultation.id;
            const tpl = getTemplateById(c.templateId);
            return (
              <div
                key={c.id}
                onClick={() => {
                  setActiveId(c.id);
                  setActiveView("consultation");
                  setMobileMenuOpen(false);
                }}
                className={`group cursor-pointer rounded-xl px-3 py-2.5 transition border ${
                  isSelected
                    ? "bg-teal-50/90 border-teal-200"
                    : "bg-transparent border-transparent hover:bg-slate-50"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div
                      className={`text-xs font-semibold truncate ${
                        isSelected ? "text-teal-950" : "text-slate-800"
                      }`}
                    >
                      {c.patientLabel || "Sin nombre"}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate mt-0.5">
                      {tpl.shortLabel}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => handleDeleteConsultation(c.id, e)}
                    className="opacity-70 lg:opacity-0 lg:group-hover:opacity-100 p-1 rounded text-slate-400 hover:text-rose-600 transition"
                    title="Eliminar consulta"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex items-center justify-between mt-1.5">
                  <span
                    className="text-[10px] text-slate-400 inline-flex items-center gap-1"
                    suppressHydrationWarning
                  >
                    <Clock className="w-3 h-3" />
                    {hydrated
                      ? new Date(c.updatedAt).toLocaleTimeString("es-ES", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : "--:--"}
                  </span>
                  {c.analysis?.comprehend ? (
                    <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700">
                      {c.analysis.comprehend.icd10?.length ?? 0} ICD-10
                    </span>
                  ) : (
                    <span className="text-[10px] text-slate-400">Borrador</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="p-3 border-t border-slate-200 bg-slate-50/70 space-y-2">
          <button
            type="button"
            onClick={() => {
              setSetupModalOpen(true);
              setMobileMenuOpen(false);
            }}
            className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-slate-200 hover:border-teal-300 transition text-left"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Cloud
                className={`w-4 h-4 shrink-0 ${
                  awsStatus?.configured ? "text-emerald-600" : "text-amber-500"
                }`}
              />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-800 truncate">
                  {awsStatus?.configured
                    ? `AWS Live (${awsStatus.region})`
                    : "AWS en Modo Demo"}
                </div>
                <div className="text-[10px] text-slate-500 truncate">
                  {awsStatus?.services?.dynamodb
                    ? "Bedrock + Comprehend + DynamoDB"
                    : awsStatus?.configured
                    ? "Comprehend + Translate + Bedrock"
                    : "Clic para configurar AWS"}
                </div>
              </div>
            </div>
            <Settings2 className="w-4 h-4 text-slate-400 shrink-0" />
          </button>

          {authState.authEnabled && (
            <div className="flex items-center justify-between px-2 pt-0.5">
              <span className="text-[11px] text-slate-500 truncate">
                Sesión:{" "}
                <strong className="text-slate-700">{authState.username}</strong>
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-rose-600 transition"
              >
                <LogOut className="w-3.5 h-3.5" />
                Salir
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Area: Consultation or ORL Documents & Scales Repository */}
      {activeView === "scales" ? (
        <ScalesRepositoryView
          patientLabel={activeConsultation.patientLabel}
          completedScales={activeConsultation.completedScales ?? []}
          onAttachToConsultation={handleAttachScaleToConsultation}
          onDeleteCompletedScale={handleDeleteCompletedScale}
          onBackToConsultation={() => setActiveView("consultation")}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />
      ) : (
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          {/* Top Encounter Header (Responsive) */}
          <header className="no-print bg-white border-b border-slate-200 px-3 sm:px-5 py-2.5 sm:py-3 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 min-w-0 flex-1 sm:flex-initial">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 shrink-0"
                aria-label="Abrir menú"
              >
                <Menu className="w-4 h-4" />
              </button>

              <input
                type="text"
                value={activeConsultation.patientLabel}
                onChange={(e) =>
                  updateActive((prev) => ({
                    ...prev,
                    patientLabel: e.target.value,
                  }))
                }
                className="text-sm sm:text-base font-bold text-slate-900 bg-transparent border border-transparent hover:border-slate-200 focus:border-teal-500 focus:bg-white rounded-lg px-2 py-1 focus:outline-none min-w-0 flex-1 sm:w-56 sm:flex-initial"
                placeholder="Nombre o ID del paciente"
              />

              <span className="hidden md:inline-flex text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 rounded-lg px-2.5 py-1">
                Otorrinolaringología
              </span>

              <button
                type="button"
                onClick={() => setActiveView("scales")}
                className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-teal-50 hover:text-teal-800 border border-slate-200 hover:border-teal-300 rounded-lg px-2.5 py-1 transition"
                title="Abrir repositorio de documentos y escalas ORL"
              >
                <ClipboardCheck className="w-3.5 h-3.5 text-teal-700" />
                Docs y Escalas
                {(activeConsultation.completedScales?.length ?? 0) > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-teal-700 text-white text-[10px] font-bold">
                    {activeConsultation.completedScales?.length}
                  </span>
                )}
              </button>
            </div>

            <AudioRecorderBar
              onTranscriptAppend={(chunk) =>
                updateActive((prev) => ({
                  ...prev,
                  transcript: prev.transcript
                    ? `${prev.transcript}\n${chunk}`
                    : chunk,
                }))
              }
              onDurationUpdate={(secs) =>
                updateActive((prev) => ({ ...prev, durationSeconds: secs }))
              }
            />
          </header>

          {/* Mobile Pane Switcher (visible only on phones / tablets < lg) */}
          <div className="no-print lg:hidden bg-white border-b border-slate-200 px-3 py-2 flex items-center gap-2">
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200 flex-1">
              <button
                type="button"
                onClick={() => setMobilePane("input")}
                className={`py-1.5 px-2 rounded-lg text-xs font-semibold transition ${
                  mobilePane === "input"
                    ? "bg-white text-teal-800 shadow-sm"
                    : "text-slate-600"
                }`}
              >
                1. Consulta / Historia
              </button>
              <button
                type="button"
                onClick={() => setMobilePane("output")}
                className={`py-1.5 px-2 rounded-lg text-xs font-semibold transition ${
                  mobilePane === "output"
                    ? "bg-white text-teal-800 shadow-sm"
                    : "text-slate-600"
                }`}
              >
                2. Nota Clínica {note ? "✓" : ""}
              </button>
            </div>
            <button
              type="button"
              onClick={() => setActiveView("scales")}
              className="p-2 rounded-xl border border-slate-200 bg-white text-teal-700 shrink-0"
              title="Docs y Escalas ORL"
            >
              <ClipboardCheck className="w-4 h-4" />
            </button>
          </div>

          {/* Banners */}
          {(errorBanner || infoBanner) && (
            <div className="no-print px-3 sm:px-5 pt-2.5 space-y-2">
              {errorBanner && (
                <div className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{errorBanner}</span>
                  </div>
                  <button
                    onClick={() => setErrorBanner(null)}
                    className="text-rose-600 font-semibold hover:underline shrink-0"
                  >
                    Cerrar
                  </button>
                </div>
              )}
              {infoBanner && (
                <div className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 text-xs">
                  <span>{infoBanner}</span>
                  <button
                    onClick={() => setInfoBanner(null)}
                    className="text-teal-700 font-semibold hover:underline shrink-0"
                  >
                    OK
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Split Workspace (Desktop side-by-side, Mobile switched by mobilePane) */}
          <main className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 p-3 sm:p-5 overflow-hidden">
            {/* Left Column: Transcript + Historia Previa */}
            <section
              className={`no-print lg:col-span-5 flex-col min-h-0 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden ${
                mobilePane === "input" ? "flex" : "hidden lg:flex"
              }`}
            >
              <div className="px-3.5 sm:px-4 py-2.5 border-b border-slate-200 flex items-center justify-between gap-2 flex-wrap bg-slate-50/70">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setLeftTab("transcript")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                      leftTab === "transcript"
                        ? "bg-white text-teal-800 shadow-sm border border-slate-200"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Transcripción
                  </button>
                  <button
                    type="button"
                    onClick={() => setLeftTab("history")}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                      leftTab === "history"
                        ? "bg-white text-teal-800 shadow-sm border border-slate-200"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <History className="w-3.5 h-3.5" />
                    Historia Previa
                    {hasPriorHistory && (
                      <span className="w-2 h-2 rounded-full bg-teal-600" />
                    )}
                  </button>
                </div>

                <div className="inline-flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-slate-400" />
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      if (e.target.value) handleLoadSample(e.target.value);
                      e.target.value = "";
                    }}
                    className="text-xs text-slate-600 bg-white border border-slate-200 rounded-lg px-2 py-1 focus:outline-none max-w-[165px]"
                  >
                    <option value="" disabled>
                      Casos ORL...
                    </option>
                    {SAMPLE_CONSULTATIONS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex-1 min-h-0 flex flex-col">
                {leftTab === "transcript" ? (
                  <>
                    {hasPriorHistory && (
                      <button
                        type="button"
                        onClick={() => setLeftTab("history")}
                        className="mx-3.5 sm:mx-4 mt-3 px-3 py-1.5 rounded-lg bg-teal-50 border border-teal-200 text-[11px] text-teal-800 flex items-center justify-between hover:bg-teal-100/70 transition text-left"
                      >
                        <span className="inline-flex items-center gap-1.5 font-medium truncate">
                          <History className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                          <span className="truncate">
                            Historia previa cargada (contexto activo)
                          </span>
                        </span>
                        <span className="underline shrink-0 ml-2">Ver</span>
                      </button>
                    )}
                    {(activeConsultation.completedScales?.length ?? 0) > 0 && (
                      <div className="mx-3.5 sm:mx-4 mt-2.5 px-3 py-2 rounded-lg bg-indigo-50/70 border border-indigo-200 space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] text-indigo-900 font-semibold">
                          <span className="inline-flex items-center gap-1.5">
                            <ClipboardCheck className="w-3.5 h-3.5 text-indigo-700" />
                            Escalas / informes incluidos en Anamnesis y Diagnóstico:
                          </span>
                          <button
                            type="button"
                            onClick={() => setActiveView("scales")}
                            className="underline font-medium text-indigo-700 hover:text-indigo-900"
                          >
                            Gestionar
                          </button>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {(activeConsultation.completedScales ?? []).map((sc) => (
                            <span
                              key={sc.id}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-indigo-200 text-[11px] text-slate-800"
                              title={sc.interpretation}
                            >
                              <strong className="text-indigo-800">{sc.acronym}:</strong>{" "}
                              {sc.scoreDisplay}
                              <button
                                type="button"
                                onClick={() => handleDeleteCompletedScale(sc.id)}
                                className="ml-0.5 text-slate-400 hover:text-rose-600"
                                title="Quitar de esta consulta"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                    <textarea
                      value={activeConsultation.transcript}
                      onChange={(e) =>
                        updateActive((prev) => ({
                          ...prev,
                          transcript: e.target.value,
                        }))
                      }
                      placeholder="Pulsa 'Iniciar consulta' para dictar en vivo o escribe/pega aquí la consulta de hoy..."
                      className="flex-1 w-full p-4 text-sm text-slate-800 leading-relaxed focus:outline-none resize-none"
                    />
                  </>
                ) : (
                  <div className="flex-1 flex flex-col p-4 gap-2.5">
                    <div className="rounded-xl bg-teal-50/70 border border-teal-200 px-3 py-2 text-xs text-teal-900 leading-relaxed">
                      <strong>Contexto para la IA:</strong> pega aquí
                      evoluciones anteriores, cirugías previas, estudios (TC
                      SPN, audiometría, NFL, FEES) o alergias. La IA usará esta
                      historia previa para interpretar mejor los términos ORL de
                      la transcripción y redactar la evolución comparativa.
                    </div>
                    <textarea
                      value={activeConsultation.contextNotes}
                      onChange={(e) =>
                        updateActive((prev) => ({
                          ...prev,
                          contextNotes: e.target.value,
                        }))
                      }
                      placeholder="Ej: Control previo hace 3 meses por rinosinusitis crónica. Trae TC de senos paranasales con velamiento maxilar bilateral. Alergia a penicilina..."
                      className="flex-1 w-full p-3 text-sm text-slate-800 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/30 resize-none"
                    />
                  </div>
                )}
              </div>

              {/* Pipeline Telemetry & CTA */}
              <div className="p-3.5 border-t border-slate-200 bg-slate-50/80 space-y-2.5">
                {telemetry.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {telemetry.map((step) => (
                      <span
                        key={step.step}
                        title={step.detail}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium border ${
                          step.status === "completed"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : step.status === "simulated"
                            ? "bg-amber-50 text-amber-800 border-amber-200"
                            : step.status === "error"
                            ? "bg-rose-50 text-rose-700 border-rose-200"
                            : "bg-slate-100 text-slate-500 border-slate-200"
                        }`}
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        {step.service.split(" ")[1] || step.service}
                        {step.durationMs > 0 ? ` · ${step.durationMs}ms` : ""}
                      </span>
                    ))}
                  </div>
                )}

                {warnings.length > 0 && (
                  <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                    {warnings[0]}
                  </div>
                )}

                {/* Interruptor Comprehend Medical */}
                <div className="flex items-center justify-between gap-2 px-1">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                      <BrainCircuit className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                      <span>Comprehend Medical</span>
                    </div>
                    <p className="text-[11px] text-slate-500 truncate">
                      {useComprehendMedical
                        ? "Activo: extrae códigos ICD-10, RxNorm, SNOMED y PHI"
                        : "Modo rápido: solo Bedrock (sin costo extra de codificación)"}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={useComprehendMedical}
                    onClick={() => {
                      const next = !useComprehendMedical;
                      setUseComprehendMedical(next);
                      try {
                        localStorage.setItem(COMPREHEND_PREF_KEY, String(next));
                      } catch {
                        // ignore
                      }
                    }}
                    className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none ${
                      useComprehendMedical ? "bg-teal-700" : "bg-slate-300"
                    }`}
                    title="Activar o desactivar Amazon Comprehend Medical"
                  >
                    <span
                      className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition duration-200 ${
                        useComprehendMedical ? "translate-x-4" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => handleAnalyze()}
                  disabled={
                    isAnalyzing ||
                    (!activeConsultation.transcript.trim() &&
                      (activeConsultation.completedScales?.length ?? 0) === 0)
                  }
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold shadow-sm transition disabled:opacity-50"
                >
                  {isAnalyzing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {useComprehendMedical
                        ? "Analizando con Comprehend Medical..."
                        : "Generando nota ORL..."}
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      {useComprehendMedical
                        ? "Analizar con Comprehend y Generar Nota"
                        : "Generar Nota Clínica"}
                    </>
                  )}
                </button>
              </div>
            </section>

            {/* Right Column */}
            <section
              className={`lg:col-span-7 flex-col min-h-0 bg-slate-50/40 rounded-2xl border border-slate-200 overflow-hidden ${
                mobilePane === "output" ? "flex" : "hidden lg:flex"
              }`}
            >
              <div className="no-print px-3.5 sm:px-4 py-2.5 bg-white border-b border-slate-200 flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1 overflow-x-auto">
                  <button
                    type="button"
                    onClick={() => setRightTab("note")}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 transition ${
                      rightTab === "note"
                        ? "bg-teal-700 text-white"
                        : "text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    Nota Clínica
                  </button>

                  <button
                    type="button"
                    onClick={() => setRightTab("comprehend")}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 transition ${
                      rightTab === "comprehend"
                        ? "bg-teal-700 text-white"
                        : "text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    <BrainCircuit className="w-3.5 h-3.5" />
                    Comprehend
                    {comprehend && (
                      <span
                        className={`ml-0.5 px-1.5 py-0.2 rounded-full text-[10px] ${
                          rightTab === "comprehend"
                            ? "bg-teal-900/60 text-white"
                            : "bg-teal-100 text-teal-800"
                        }`}
                      >
                        {comprehend.entities.length}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setRightTab("ask")}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 transition ${
                      rightTab === "ask"
                        ? "bg-teal-700 text-white"
                        : "text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    <MessageSquareText className="w-3.5 h-3.5" />
                    Asistente AI
                  </button>
                </div>

                {activeConsultation.analysis && (
                  <span
                    className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border shrink-0 ${
                      activeConsultation.analysis.modeUsed === "aws"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : "bg-amber-50 text-amber-800 border-amber-200"
                    }`}
                  >
                    {activeConsultation.analysis.modeUsed === "aws"
                      ? "AWS Live"
                      : "Demo"}
                  </span>
                )}
              </div>

              <div className="flex-1 overflow-y-auto p-3.5 sm:p-4">
                {rightTab === "note" && (
                  <ClinicalNotePanel
                    note={note}
                    phi={comprehend?.phi ?? []}
                    templateId={activeConsultation.templateId}
                    onTemplateChange={handleTemplateChange}
                    onRegenerate={(instructions) =>
                      handleAnalyze(activeConsultation.templateId, instructions)
                    }
                    isAnalyzing={isAnalyzing}
                    onSectionChange={(secId, newContent) =>
                      updateActive((prev) => {
                        if (!prev.analysis) return prev;
                        return {
                          ...prev,
                          analysis: {
                            ...prev.analysis,
                            note: {
                              ...prev.analysis.note,
                              sections: prev.analysis.note.sections.map((s) =>
                                s.id === secId
                                  ? { ...s, content: newContent }
                                  : s
                              ),
                            },
                          },
                        };
                      })
                    }
                    onTaskToggle={(taskId) =>
                      updateActive((prev) => {
                        if (!prev.analysis) return prev;
                        return {
                          ...prev,
                          analysis: {
                            ...prev.analysis,
                            note: {
                              ...prev.analysis.note,
                              tasks: prev.analysis.note.tasks.map((t) =>
                                t.id === taskId
                                  ? { ...t, completed: !t.completed }
                                  : t
                              ),
                            },
                          },
                        };
                      })
                    }
                  />
                )}

                {rightTab === "comprehend" && (
                  <ComprehendMedicalPanel comprehend={comprehend} />
                )}

                {rightTab === "ask" && (
                  <AskAssistantPanel
                    messages={activeConsultation.chatHistory}
                    isLoading={isAsking}
                    onSendQuestion={handleAskQuestion}
                  />
                )}
              </div>
            </section>
          </main>
        </div>
      )}

      <AwsSetupModal
        open={setupModalOpen}
        onClose={() => setSetupModalOpen(false)}
        status={awsStatus}
      />
    </div>
  );
}
