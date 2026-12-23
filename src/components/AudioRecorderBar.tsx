"use client";

import React, { useEffect, useRef, useState } from "react";
import { Mic, Square, Sparkles } from "lucide-react";

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [index: number]: { transcript: string };
    };
  };
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface AudioRecorderBarProps {
  onTranscriptAppend: (text: string) => void;
  onDurationUpdate: (seconds: number) => void;
}

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60)
    .toString()
    .padStart(2, "0");
  const s = (seconds % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

export function AudioRecorderBar({
  onTranscriptAppend,
  onDurationUpdate,
}: AudioRecorderBarProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [interimText, setInterimText] = useState("");
  const [micError, setMicError] = useState<string | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isRecordingRef = useRef(false);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      recognitionRef.current?.stop();
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const startRecording = async () => {
    setMicError(null);
    setElapsed(0);
    setInterimText("");

    try {
      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices ||
        !navigator.mediaDevices.getUserMedia
      ) {
        setMicError(
          "El micrófono requiere abrir ENTNotes por HTTPS (o usar un navegador compatible)."
        );
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const win = window as unknown as {
        SpeechRecognition?: new () => SpeechRecognitionLike;
        webkitSpeechRecognition?: new () => SpeechRecognitionLike;
      };
      const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

      if (!SpeechRec) {
        setMicError(
          "Tu navegador no soporta dictado en vivo (usa Chrome o Edge para dictar en tiempo real)."
        );
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      const recognition = new SpeechRec();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = "es-ES";
      recognition.onresult = (event) => {
        let finalChunk = "";
        let interimChunk = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const phrase = event.results[i][0]?.transcript || "";
          if (event.results[i].isFinal) {
            finalChunk += `${phrase.trim()} `;
          } else {
            interimChunk += phrase;
          }
        }
        if (finalChunk.trim()) {
          onTranscriptAppend(finalChunk.trim());
        }
        setInterimText(interimChunk);
      };
      recognition.onerror = (ev) => {
        if (ev.error !== "no-speech" && ev.error !== "aborted") {
          setMicError(`Dictado en vivo: ${ev.error}`);
        }
      };
      recognition.onend = () => {
        if (isRecordingRef.current) {
          try {
            recognition.start();
          } catch {
            // ignore restart race
          }
        }
      };
      recognition.start();
      recognitionRef.current = recognition;

      isRecordingRef.current = true;
      setIsRecording(true);
      let secs = 0;
      timerRef.current = setInterval(() => {
        secs += 1;
        setElapsed(secs);
        onDurationUpdate(secs);
      }, 1000);
    } catch (err) {
      setMicError(
        err instanceof Error
          ? `No se pudo acceder al micrófono: ${err.message}`
          : "No se pudo acceder al micrófono."
      );
    }
  };

  const stopRecording = () => {
    isRecordingRef.current = false;
    setIsRecording(false);
    setInterimText("");
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  return (
    <div className="flex flex-col items-end gap-1.5">
      <div className="flex items-center gap-2">
        {!isRecording ? (
          <button
            type="button"
            onClick={startRecording}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium shadow-sm transition"
          >
            <Mic className="w-4 h-4" />
            Iniciar consulta
          </button>
        ) : (
          <button
            type="button"
            onClick={stopRecording}
            className="inline-flex items-center gap-2.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-medium shadow-sm transition"
          >
            <Square className="w-3.5 h-3.5 fill-current" />
            <span>Detener</span>
            <span className="font-mono text-xs bg-rose-800/70 px-1.5 py-0.5 rounded">
              {formatTimer(elapsed)}
            </span>
            <span className="flex items-end gap-0.5 h-3.5 ml-0.5">
              <span className="w-0.5 h-full bg-white rounded-full animate-wave-1" />
              <span className="w-0.5 h-full bg-white rounded-full animate-wave-2" />
              <span className="w-0.5 h-full bg-white rounded-full animate-wave-3" />
              <span className="w-0.5 h-full bg-white rounded-full animate-wave-4" />
            </span>
          </button>
        )}
      </div>

      {isRecording && interimText && (
        <div className="flex items-center gap-1.5 text-xs text-teal-700 bg-teal-50 border border-teal-100 px-2.5 py-1 rounded-lg max-w-md truncate">
          <Sparkles className="w-3 h-3 shrink-0" />
          <span className="italic truncate">{interimText}</span>
        </div>
      )}

      {micError && (
        <div className="text-xs text-rose-600 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded-lg">
          {micError}
        </div>
      )}
    </div>
  );
}
