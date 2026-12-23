"use client";

import React, { useState } from "react";
import { Send, Sparkles, Loader2, Copy, Check } from "lucide-react";
import type { ChatMessage } from "@/types/clinical";

interface AskAssistantPanelProps {
  messages: ChatMessage[];
  isLoading: boolean;
  onSendQuestion: (question: string) => void;
}

const QUICK_PROMPTS = [
  "Redactar borrador de receta ORL",
  "Generar indicaciones claras para paciente / padres",
  "Crear derivación a fonoaudiología",
  "Resumir pautas de alarma post-consulta",
];

export function AskAssistantPanel({
  messages,
  isLoading,
  onSendQuestion,
}: AskAssistantPanelProps) {
  const [input, setInput] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;
    onSendQuestion(input.trim());
    setInput("");
  };

  const handleCopy = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <div className="flex flex-col h-full min-h-[420px]">
      <div className="flex-1 overflow-y-auto space-y-3 pb-4">
        {messages.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 text-center space-y-4">
            <div className="w-11 h-11 rounded-2xl bg-teal-50 text-teal-700 flex items-center justify-center mx-auto">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-800">
                Preguntar a ENTNotes
              </h3>
              <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                Genera recetas, indicaciones para el paciente, cartas de
                derivación o consulta detalles específicos de esta atención con
                contexto de Amazon Comprehend Medical + Bedrock.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2 pt-1">
              {QUICK_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => onSendQuestion(prompt)}
                  disabled={isLoading}
                  className="text-xs px-3 py-1.5 rounded-full border border-teal-200 bg-teal-50/70 hover:bg-teal-100 text-teal-800 font-medium transition"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${
                msg.role === "user" ? "justify-end" : "justify-start"
              }`}
            >
              <div
                className={`max-w-[90%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  msg.role === "user"
                    ? "bg-teal-700 text-white"
                    : "bg-white border border-slate-200 text-slate-800 shadow-sm"
                }`}
              >
                <div>{msg.content}</div>
                {msg.role === "assistant" && (
                  <div className="mt-2 pt-2 border-t border-slate-100 flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleCopy(msg.id, msg.content)}
                      className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-teal-700"
                    >
                      {copiedId === msg.id ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-600" /> Copiado
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" /> Copiar
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))
        )}

        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-white border border-slate-200 rounded-2xl px-4 py-3 text-xs text-slate-500 inline-flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-600" />
              Consultando contexto clínico...
            </div>
          </div>
        )}
      </div>

      {/* Quick chips when conversation exists */}
      {messages.length > 0 && (
        <div className="flex gap-1.5 overflow-x-auto pb-2">
          {QUICK_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => onSendQuestion(prompt)}
              disabled={isLoading}
              className="text-[11px] px-2.5 py-1 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 shrink-0"
            >
              {prompt}
            </button>
          ))}
        </div>
      )}

      {/* Input form */}
      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl p-2 shadow-sm"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ej: Redacta certificado escolar o indicación de espesante para disfagia..."
          className="flex-1 text-sm px-2 py-1 focus:outline-none text-slate-800"
        />
        <button
          type="submit"
          disabled={!input.trim() || isLoading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium disabled:opacity-40 transition"
        >
          <Send className="w-3.5 h-3.5" />
          Enviar
        </button>
      </form>
    </div>
  );
}
