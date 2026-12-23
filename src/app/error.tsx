"use client";

import React from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const handleHardReset = () => {
    try {
      localStorage.removeItem("clinica_scribe_orl_v2");
    } catch {
      // ignore
    }
    reset();
    window.location.reload();
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
      <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 shadow-lg p-6 space-y-4 text-center">
        <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Ocurrió un error al cargar ENTNotes
          </h2>
          <p className="text-xs text-slate-600 mt-1 break-words">
            {error?.message || "Error inesperado en el navegador."}
          </p>
          {error?.digest && (
            <p className="text-[10px] font-mono text-slate-400 mt-1">
              Ref: {error.digest}
            </p>
          )}
        </div>
        <div className="flex flex-col sm:flex-row gap-2 justify-center pt-1">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reintentar
          </button>
          <button
            type="button"
            onClick={handleHardReset}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-medium"
          >
            Limpiar caché local y recargar
          </button>
        </div>
      </div>
    </div>
  );
}
