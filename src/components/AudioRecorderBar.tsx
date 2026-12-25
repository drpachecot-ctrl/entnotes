"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Mic,
  Square,
  Pause,
  Play,
  Sparkles,
  Wifi,
  AlertCircle,
} from "lucide-react";
import { EventStreamCodec } from "@smithy/eventstream-codec";

interface AudioRecorderBarProps {
  onTranscriptAppend: (text: string) => void;
  onDurationUpdate: (seconds: number) => void;
}

type StreamProvider = "deepgram" | "aws_transcribe";

interface TranscribeSessionResponse {
  provider: StreamProvider;
  url: string;
  authScheme?: "bearer" | "token";
  token?: string;
  sampleRate?: number;
  error?: string;
}

interface AwsTranscribeItem {
  Content?: string;
  Type?: "pronunciation" | "punctuation";
  Speaker?: string;
}

interface AwsTranscribeResult {
  IsPartial?: boolean;
  Alternatives?: Array<{
    Transcript?: string;
    Items?: AwsTranscribeItem[];
  }>;
}

interface AwsTranscribePayload {
  Transcript?: {
    Results?: AwsTranscribeResult[];
  };
  Message?: string;
  message?: string;
}

interface DeepgramWord {
  word?: string;
  punctuated_word?: string;
  speaker?: number;
}

interface DeepgramMessage {
  type?: string;
  is_final?: boolean;
  channel?: {
    alternatives?: Array<{
      transcript?: string;
      words?: DeepgramWord[];
    }>;
  };
  description?: string;
  message?: string;
}

const TARGET_SAMPLE_RATE = 16000;

const utf8Encoder = new TextEncoder();
const utf8Decoder = new TextDecoder("utf-8");

const eventStreamCodec = new EventStreamCodec(
  (bytes: Uint8Array) => utf8Decoder.decode(bytes),
  (str: string) => utf8Encoder.encode(str)
);

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60)
    .toString()
    .padStart(2, "0");
  const s = (seconds % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

function downsampleToInt16Pcm(
  input: Float32Array,
  inputSampleRate: number,
  outputSampleRate: number
): Uint8Array {
  if (inputSampleRate === outputSampleRate) {
    const buf = new ArrayBuffer(input.length * 2);
    const view = new DataView(buf);
    for (let i = 0; i < input.length; i++) {
      const s = Math.max(-1, Math.min(1, input[i]));
      view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    }
    return new Uint8Array(buf);
  }

  const ratio = inputSampleRate / outputSampleRate;
  const newLength = Math.max(1, Math.round(input.length / ratio));
  const buf = new ArrayBuffer(newLength * 2);
  const view = new DataView(buf);

  let offsetResult = 0;
  let offsetBuffer = 0;
  while (offsetResult < newLength) {
    const nextOffsetBuffer = Math.min(
      input.length,
      Math.round((offsetResult + 1) * ratio)
    );
    let accum = 0;
    let count = 0;
    for (let i = offsetBuffer; i < nextOffsetBuffer; i++) {
      accum += input[i];
      count++;
    }
    const sample = count > 0 ? accum / count : 0;
    const clamped = Math.max(-1, Math.min(1, sample));
    view.setInt16(
      offsetResult * 2,
      clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff,
      true
    );
    offsetResult++;
    offsetBuffer = nextOffsetBuffer;
  }

  return new Uint8Array(buf);
}

function encodeAwsAudioEvent(pcmBytes: Uint8Array): Uint8Array {
  return eventStreamCodec.encode({
    headers: {
      ":message-type": { type: "string", value: "event" },
      ":event-type": { type: "string", value: "AudioEvent" },
      ":content-type": { type: "string", value: "application/octet-stream" },
    },
    body: pcmBytes,
  });
}

function formatAwsFinalWithSpeakers(
  result: AwsTranscribeResult,
  lastSpeakerRef: React.MutableRefObject<string | null>
): string {
  const alt = result.Alternatives?.[0];
  if (!alt) return "";
  const items = alt.Items;
  if (!items || items.length === 0) return (alt.Transcript || "").trim();

  const speakerAlias = (spk?: string) => {
    if (!spk) return null;
    if (spk === "0" || spk === "spk_0") return "Hablante 1";
    if (spk === "1" || spk === "spk_1") return "Hablante 2";
    return `Hablante ${Number(spk) + 1 || spk}`;
  };

  let out = "";
  for (const item of items) {
    const content = item.Content ?? "";
    if (!content) continue;
    if (item.Type === "punctuation") {
      out = out.trimEnd() + content + " ";
      continue;
    }
    const label = speakerAlias(item.Speaker);
    if (label && label !== lastSpeakerRef.current) {
      lastSpeakerRef.current = label;
      out = out.trimEnd();
      out += (out ? "\n" : "") + `${label}: ${content} `;
    } else {
      out += `${content} `;
    }
  }
  return out.trim();
}

function formatDeepgramFinalWithSpeakers(
  alt: { transcript?: string; words?: DeepgramWord[] },
  lastSpeakerRef: React.MutableRefObject<string | null>
): string {
  const words = alt.words;
  if (!words || words.length === 0) {
    return (alt.transcript || "").trim();
  }

  let out = "";
  for (const w of words) {
    const text = (w.punctuated_word || w.word || "").trim();
    if (!text) continue;
    const label =
      typeof w.speaker === "number" ? `Hablante ${w.speaker + 1}` : null;

    if (label && label !== lastSpeakerRef.current) {
      lastSpeakerRef.current = label;
      out = out.trimEnd();
      out += (out ? "\n" : "") + `${label}: ${text} `;
    } else {
      out += `${text} `;
    }
  }
  return out.trim();
}

export function AudioRecorderBar({
  onTranscriptAppend,
  onDurationUpdate,
}: AudioRecorderBarProps) {
  const [status, setStatus] = useState<
    "idle" | "connecting" | "recording" | "paused"
  >("idle");
  const [activeProvider, setActiveProvider] = useState<StreamProvider | null>(
    null
  );
  const [elapsed, setElapsed] = useState(0);
  const [partialText, setPartialText] = useState("");
  const [audioLevel, setAudioLevel] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const providerRef = useRef<StreamProvider | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const keepAliveRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const isActiveRef = useRef(false);
  const isPausedRef = useRef(false);
  const isReconnectingRef = useRef(false);
  const lastSpeakerRef = useRef<string | null>(null);
  const elapsedRef = useRef(0);
  const onTranscriptAppendRef = useRef(onTranscriptAppend);
  const onDurationUpdateRef = useRef(onDurationUpdate);

  useEffect(() => {
    onTranscriptAppendRef.current = onTranscriptAppend;
    onDurationUpdateRef.current = onDurationUpdate;
  }, [onTranscriptAppend, onDurationUpdate]);

  const stopKeepAlive = () => {
    if (keepAliveRef.current) {
      clearInterval(keepAliveRef.current);
      keepAliveRef.current = null;
    }
  };

  const closeWebSocketGracefully = (
    ws: WebSocket | null,
    provider: StreamProvider | null
  ) => {
    stopKeepAlive();
    if (!ws) return;
    try {
      if (ws.readyState === WebSocket.OPEN) {
        if (provider === "deepgram") {
          ws.send(JSON.stringify({ type: "CloseStream" }));
        } else {
          ws.send(encodeAwsAudioEvent(new Uint8Array(0)));
        }
      }
      ws.close();
    } catch {
      // ignore
    }
  };

  const cleanupAudioPipeline = () => {
    stopKeepAlive();
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (processorRef.current) {
      try {
        processorRef.current.disconnect();
        processorRef.current.onaudioprocess = null;
      } catch {
        // ignore
      }
      processorRef.current = null;
    }
    if (sourceRef.current) {
      try {
        sourceRef.current.disconnect();
      } catch {
        // ignore
      }
      sourceRef.current = null;
    }
    if (audioCtxRef.current) {
      try {
        audioCtxRef.current.close();
      } catch {
        // ignore
      }
      audioCtxRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      isActiveRef.current = false;
      closeWebSocketGracefully(wsRef.current, providerRef.current);
      wsRef.current = null;
      cleanupAudioPipeline();
    };
  }, []);

  const openStreamingWebSocket = async (): Promise<{
    ws: WebSocket;
    provider: StreamProvider;
  }> => {
    const res = await fetch("/api/transcribe-url", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ languageCode: "es-US" }),
    });

    if (res.status === 401) {
      window.location.replace("/login");
      throw new Error("Sesión expirada. Redirigiendo a inicio de sesión...");
    }

    const data = (await res.json()) as TranscribeSessionResponse;
    if (!res.ok || !data.url) {
      throw new Error(
        data.error || "No se pudo iniciar la sesión de transcripción."
      );
    }

    const provider: StreamProvider = data.provider || "aws_transcribe";

    return new Promise<{ ws: WebSocket; provider: StreamProvider }>(
      (resolve, reject) => {
        const ws =
          provider === "deepgram" && data.token
            ? new WebSocket(data.url, [data.authScheme || "token", data.token])
            : new WebSocket(data.url);

        if (provider === "aws_transcribe") {
          ws.binaryType = "arraybuffer";
        }

        let settled = false;

        ws.onopen = () => {
          settled = true;
          stopKeepAlive();
          if (provider === "deepgram") {
            // KeepAlive cada 5s para que pausas largas durante el examen físico no cierren el stream
            keepAliveRef.current = setInterval(() => {
              if (ws.readyState === WebSocket.OPEN) {
                try {
                  ws.send(JSON.stringify({ type: "KeepAlive" }));
                } catch {
                  // ignore
                }
              }
            }, 5000);
          }
          resolve({ ws, provider });
        };

        ws.onmessage = (event) => {
          try {
            if (provider === "deepgram") {
              if (typeof event.data !== "string") return;
              const msg = JSON.parse(event.data) as DeepgramMessage;
              if (msg.type === "Error") {
                setMicError(
                  `Deepgram: ${msg.description || msg.message || "Error de stream"}`
                );
                return;
              }
              const alt = msg.channel?.alternatives?.[0];
              if (!alt) return;
              const rawText = (alt.transcript || "").trim();
              if (!rawText) return;

              if (msg.is_final) {
                const formatted = formatDeepgramFinalWithSpeakers(
                  alt,
                  lastSpeakerRef
                );
                setPartialText("");
                if (formatted) {
                  onTranscriptAppendRef.current(formatted);
                }
              } else {
                setPartialText(rawText);
              }
              return;
            }

            // AWS Transcribe Streaming EventStream binary decoding
            if (!(event.data instanceof ArrayBuffer)) return;
            const decoded = eventStreamCodec.decode(new Uint8Array(event.data));
            const msgType = decoded.headers[":message-type"]?.value;
            const payloadStr = utf8Decoder.decode(decoded.body);

            if (msgType === "exception") {
              let errDetail = payloadStr;
              try {
                const errJson = JSON.parse(payloadStr) as AwsTranscribePayload;
                errDetail = errJson.Message || errJson.message || payloadStr;
              } catch {
                // keep raw
              }
              setMicError(`AWS Transcribe: ${errDetail}`);
              return;
            }

            if (msgType === "event" && payloadStr) {
              const payload = JSON.parse(payloadStr) as AwsTranscribePayload;
              const results = payload.Transcript?.Results ?? [];
              for (const r of results) {
                if (r.IsPartial) {
                  const txt = r.Alternatives?.[0]?.Transcript?.trim() || "";
                  setPartialText(txt);
                } else {
                  const formatted = formatAwsFinalWithSpeakers(
                    r,
                    lastSpeakerRef
                  );
                  setPartialText("");
                  if (formatted) {
                    onTranscriptAppendRef.current(formatted);
                  }
                }
              }
            }
          } catch {
            // ignore malformed frame
          }
        };

        ws.onerror = () => {
          if (!settled) {
            settled = true;
            reject(
              new Error(
                provider === "deepgram"
                  ? "No se pudo conectar a Deepgram. Verifica tu ENTNOTES_DEEPGRAM_API_KEY en AWS Amplify."
                  : "No se pudo conectar a AWS Transcribe Streaming."
              )
            );
          }
        };

        ws.onclose = async (ev) => {
          stopKeepAlive();
          if (!settled) {
            settled = true;
            reject(
              new Error(
                provider === "deepgram"
                  ? `Deepgram rechazó la conexión (código ${ev.code}). Verifica tu API key.`
                  : `Conexión rechazada por AWS Transcribe (código ${ev.code}).`
              )
            );
            return;
          }

          if (
            isActiveRef.current &&
            !isPausedRef.current &&
            !isReconnectingRef.current
          ) {
            isReconnectingRef.current = true;
            try {
              const fresh = await openStreamingWebSocket();
              if (isActiveRef.current && !isPausedRef.current) {
                wsRef.current = fresh.ws;
                providerRef.current = fresh.provider;
                setActiveProvider(fresh.provider);
              } else {
                closeWebSocketGracefully(fresh.ws, fresh.provider);
              }
            } catch (reconnErr) {
              setMicError(
                reconnErr instanceof Error
                  ? reconnErr.message
                  : "Se perdió la conexión de audio."
              );
              stopRecording();
            } finally {
              isReconnectingRef.current = false;
            }
          }
        };
      }
    );
  };

  const startRecording = async () => {
    setMicError(null);
    setPartialText("");
    setAudioLevel(0);
    lastSpeakerRef.current = null;

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setMicError(
        "El micrófono requiere abrir ENTNotes por HTTPS en un navegador moderno."
      );
      return;
    }

    setStatus("connecting");

    try {
      // 1. Solicitar micrófono con procesamiento de voz clínico
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;

      // 2. Abrir WebSocket directo a Deepgram Nova-3 (o AWS Transcribe)
      const { ws, provider } = await openStreamingWebSocket();
      wsRef.current = ws;
      providerRef.current = provider;
      setActiveProvider(provider);

      // 3. Captura continua de PCM 16 kHz (sin cortes por silencio)
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      const audioCtx = new AudioCtx();
      if (audioCtx.state === "suspended") {
        await audioCtx.resume();
      }
      audioCtxRef.current = audioCtx;

      const source = audioCtx.createMediaStreamSource(stream);
      sourceRef.current = source;

      const processor = audioCtx.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;

      processor.onaudioprocess = (audioEvent) => {
        if (!isActiveRef.current || isPausedRef.current) return;
        const socket = wsRef.current;
        if (!socket || socket.readyState !== WebSocket.OPEN) return;

        const inputData = audioEvent.inputBuffer.getChannelData(0);

        // Medidor visual en tiempo real
        let sumSq = 0;
        for (let i = 0; i < inputData.length; i += 8) {
          sumSq += inputData[i] * inputData[i];
        }
        const rms = Math.sqrt(sumSq / (inputData.length / 8));
        setAudioLevel(Math.min(1, rms * 6));

        const pcmBytes = downsampleToInt16Pcm(
          inputData,
          audioCtx.sampleRate,
          TARGET_SAMPLE_RATE
        );

        try {
          if (providerRef.current === "deepgram") {
            socket.send(pcmBytes);
          } else {
            socket.send(encodeAwsAudioEvent(pcmBytes));
          }
        } catch {
          // reconexión manejada por onclose
        }
      };

      const silentGain = audioCtx.createGain();
      silentGain.gain.value = 0;
      source.connect(processor);
      processor.connect(silentGain);
      silentGain.connect(audioCtx.destination);

      isActiveRef.current = true;
      isPausedRef.current = false;
      elapsedRef.current = 0;
      setElapsed(0);
      setStatus("recording");

      timerRef.current = setInterval(() => {
        if (!isPausedRef.current) {
          elapsedRef.current += 1;
          setElapsed(elapsedRef.current);
          onDurationUpdateRef.current(elapsedRef.current);
        }
      }, 1000);
    } catch (err) {
      isActiveRef.current = false;
      closeWebSocketGracefully(wsRef.current, providerRef.current);
      wsRef.current = null;
      providerRef.current = null;
      setActiveProvider(null);
      cleanupAudioPipeline();
      setStatus("idle");
      setMicError(
        err instanceof Error
          ? err.message
          : "No se pudo iniciar la grabación de voz."
      );
    }
  };

  const togglePause = async () => {
    if (status === "recording") {
      isPausedRef.current = true;
      setAudioLevel(0);
      setPartialText("");
      setStatus("paused");
      const currentWs = wsRef.current;
      wsRef.current = null;
      closeWebSocketGracefully(currentWs, providerRef.current);
    } else if (status === "paused") {
      setMicError(null);
      setStatus("connecting");
      try {
        isPausedRef.current = false;
        const fresh = await openStreamingWebSocket();
        if (isActiveRef.current) {
          wsRef.current = fresh.ws;
          providerRef.current = fresh.provider;
          setActiveProvider(fresh.provider);
          setStatus("recording");
        } else {
          closeWebSocketGracefully(fresh.ws, fresh.provider);
        }
      } catch (err) {
        isPausedRef.current = true;
        setStatus("paused");
        setMicError(
          err instanceof Error
            ? err.message
            : "No se pudo reanudar la transcripción."
        );
      }
    }
  };

  const stopRecording = () => {
    isActiveRef.current = false;
    isPausedRef.current = false;
    setStatus("idle");
    setPartialText("");
    setAudioLevel(0);
    setActiveProvider(null);

    const ws = wsRef.current;
    const prov = providerRef.current;
    wsRef.current = null;
    providerRef.current = null;
    closeWebSocketGracefully(ws, prov);
    cleanupAudioPipeline();
  };

  return (
    <div className="flex flex-col items-end gap-1.5">
      <div className="flex items-center gap-2">
        {status === "idle" && (
          <button
            type="button"
            onClick={startRecording}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium shadow-sm transition"
          >
            <Mic className="w-4 h-4" />
            Iniciar consulta
          </button>
        )}

        {status === "connecting" && (
          <button
            type="button"
            disabled
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-600 text-white text-sm font-medium opacity-80"
          >
            <Wifi className="w-4 h-4 animate-pulse" />
            Conectando audio...
          </button>
        )}

        {(status === "recording" || status === "paused") && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={togglePause}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-sm transition"
              title={status === "paused" ? "Reanudar" : "Pausar"}
            >
              {status === "paused" ? (
                <>
                  <Play className="w-3.5 h-3.5 text-teal-700 fill-current" />
                  <span className="hidden sm:inline">Reanudar</span>
                </>
              ) : (
                <>
                  <Pause className="w-3.5 h-3.5 text-amber-600" />
                  <span className="hidden sm:inline">Pausar</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={stopRecording}
              className={`inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-white text-sm font-medium shadow-sm transition ${
                status === "paused"
                  ? "bg-amber-600 hover:bg-amber-700"
                  : "bg-rose-600 hover:bg-rose-700"
              }`}
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>Detener</span>
              <span className="font-mono text-xs bg-black/25 px-1.5 py-0.5 rounded">
                {formatTimer(elapsed)}
              </span>
              {status === "recording" && (
                <span className="flex items-end gap-0.5 h-3.5 ml-0.5">
                  {[0.4, 0.9, 0.7, 0.5].map((mult, idx) => (
                    <span
                      key={idx}
                      className="w-1 bg-white rounded-full transition-all duration-75"
                      style={{
                        height: `${Math.max(
                          25,
                          Math.min(
                            100,
                            Math.round(audioLevel * 100 * mult + 20)
                          )
                        )}%`,
                      }}
                    />
                  ))}
                </span>
              )}
            </button>
          </div>
        )}
      </div>

      {status === "recording" && (
        <div className="flex items-center gap-2 max-w-xs sm:max-w-md">
          {activeProvider && (
            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
              {activeProvider === "deepgram" ? "Deepgram Nova-3" : "AWS Transcribe"}
            </span>
          )}
          {partialText && (
            <div className="flex items-center gap-1 text-xs text-teal-700 bg-teal-50 border border-teal-100 px-2 py-0.5 rounded-lg truncate">
              <Sparkles className="w-3 h-3 shrink-0" />
              <span className="italic truncate">{partialText}</span>
            </div>
          )}
        </div>
      )}

      {micError && (
        <div className="flex items-start gap-1.5 text-xs text-rose-700 bg-rose-50 border border-rose-200 px-2.5 py-1.5 rounded-lg max-w-sm">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{micError}</span>
        </div>
      )}
    </div>
  );
}
