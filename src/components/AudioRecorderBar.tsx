"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Mic,
  Square,
  Pause,
  Play,
  Sparkles,
  Wifi,
  AlertCircle,
  ChevronDown,
} from "lucide-react";
import { EventStreamCodec } from "@smithy/eventstream-codec";

interface AudioRecorderBarProps {
  onTranscriptAppend: (text: string) => void;
  onDurationUpdate: (seconds: number) => void;
}

type StreamProvider = "deepgram" | "aws_transcribe";

interface TranscribeSessionResponse {
  provider: StreamProvider;
  audioMode?: "container" | "pcm16";
  url: string;
  region?: string;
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

interface AudioDeviceOption {
  deviceId: string;
  label: string;
}

const MIC_STORAGE_KEY = "entnotes_selected_mic_v1";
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

function getPreferredOpusMimeType(): string | null {
  if (typeof MediaRecorder === "undefined") return null;
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/ogg;codecs=opus",
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return null;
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

function downsampleFallback(
  input: Float32Array,
  inputRate: number,
  outputRate: number
): Uint8Array {
  const ratio = inputRate / outputRate;
  const newLen = Math.max(1, Math.round(input.length / ratio));
  const out = new Int16Array(newLen);
  for (let i = 0; i < newLen; i++) {
    const pos = i * ratio;
    const idx = Math.floor(pos);
    const frac = pos - idx;
    const s0 = input[idx] ?? 0;
    const s1 = input[Math.min(idx + 1, input.length - 1)] ?? s0;
    const val = Math.max(-1, Math.min(1, s0 + (s1 - s0) * frac));
    out[i] = val < 0 ? Math.round(val * 32768) : Math.round(val * 32767);
  }
  return new Uint8Array(out.buffer);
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
  const [activeRegion, setActiveRegion] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [partialText, setPartialText] = useState("");
  const [micError, setMicError] = useState<string | null>(null);
  const [devices, setDevices] = useState<AudioDeviceOption[]>([]);
  const [selectedMicId, setSelectedMicId] = useState<string>("");
  const [showMicPicker, setShowMicPicker] = useState(false);

  // Refs persistentes (evitan garbage collection de nodos de Web Audio en Chrome/Edge)
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const workletNodeRef = useRef<AudioWorkletNode | null>(null);
  const fallbackProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const silentGainRef = useRef<GainNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);

  const providerRef = useRef<StreamProvider | null>(null);
  const audioModeRef = useRef<"container" | "pcm16">("pcm16");
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const keepAliveRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const rafRef = useRef<number | null>(null);
  const vuBarsRef = useRef<Array<HTMLSpanElement | null>>([]);

  const isActiveRef = useRef(false);
  const isPausedRef = useRef(false);
  const isReconnectingRef = useRef(false);
  const reconnectAttemptsRef = useRef(0);
  const lastSpeakerRef = useRef<string | null>(null);
  const elapsedRef = useRef(0);

  const onTranscriptAppendRef = useRef(onTranscriptAppend);
  const onDurationUpdateRef = useRef(onDurationUpdate);

  useEffect(() => {
    onTranscriptAppendRef.current = onTranscriptAppend;
    onDurationUpdateRef.current = onDurationUpdate;
  }, [onTranscriptAppend, onDurationUpdate]);

  const refreshDevices = useCallback(async () => {
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.enumerateDevices
    ) {
      return;
    }
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      const mics = all
        .filter((d) => d.kind === "audioinput")
        .map((d, i) => ({
          deviceId: d.deviceId,
          label: d.label || `Micrófono ${i + 1}`,
        }));
      setDevices(mics);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(MIC_STORAGE_KEY);
      if (saved) setSelectedMicId(saved);
    } catch {
      // ignore
    }
    refreshDevices();
    navigator.mediaDevices?.addEventListener?.("devicechange", refreshDevices);
    return () => {
      navigator.mediaDevices?.removeEventListener?.(
        "devicechange",
        refreshDevices
      );
    };
  }, [refreshDevices]);

  const stopKeepAlive = () => {
    if (keepAliveRef.current) {
      clearInterval(keepAliveRef.current);
      keepAliveRef.current = null;
    }
  };

  const stopVuMeter = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  };

  const startVuMeter = (analyser: AnalyserNode) => {
    stopVuMeter();
    const data = new Uint8Array(analyser.fftSize);
    const multipliers = [0.45, 1.0, 0.78, 0.55];

    const tick = () => {
      if (!isActiveRef.current) return;
      if (isPausedRef.current) {
        vuBarsRef.current.forEach((bar) => {
          if (bar) bar.style.height = "25%";
        });
      } else {
        analyser.getByteTimeDomainData(data);
        let sumSq = 0;
        for (let i = 0; i < data.length; i += 4) {
          const v = (data[i] - 128) / 128;
          sumSq += v * v;
        }
        const rms = Math.sqrt(sumSq / (data.length / 4));
        const level = Math.min(1, rms * 5.5);
        vuBarsRef.current.forEach((bar, idx) => {
          if (bar) {
            const pct = Math.max(
              22,
              Math.min(100, Math.round(level * 100 * multipliers[idx] + 18))
            );
            bar.style.height = `${pct}%`;
          }
        });
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  const stopMediaRecorderOnly = () => {
    const mr = mediaRecorderRef.current;
    mediaRecorderRef.current = null;
    if (mr && mr.state !== "inactive") {
      try {
        mr.ondataavailable = null;
        mr.stop();
      } catch {
        // ignore
      }
    }
  };

  const startMediaRecorderForDeepgram = (stream: MediaStream, mime: string) => {
    stopMediaRecorderOnly();
    const mr = new MediaRecorder(stream, {
      mimeType: mime,
      audioBitsPerSecond: 64000,
    });
    mr.ondataavailable = (ev) => {
      if (!isActiveRef.current || isPausedRef.current) return;
      if (ev.data.size === 0) return;
      const socket = wsRef.current;
      if (socket && socket.readyState === WebSocket.OPEN) {
        try {
          socket.send(ev.data);
        } catch {
          // reconexión manejada por onclose
        }
      }
    };
    // 250ms chunks: baja latencia y sigue disparando incluso en segundo plano en Chrome/Edge
    mr.start(250);
    mediaRecorderRef.current = mr;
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

  const releaseWakeLock = async () => {
    if (wakeLockRef.current) {
      try {
        await wakeLockRef.current.release();
      } catch {
        // ignore
      }
      wakeLockRef.current = null;
    }
  };

  const cleanupAudioPipeline = () => {
    stopKeepAlive();
    stopVuMeter();
    stopMediaRecorderOnly();
    releaseWakeLock();

    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (workletNodeRef.current) {
      try {
        workletNodeRef.current.port.onmessage = null;
        workletNodeRef.current.disconnect();
      } catch {
        // ignore
      }
      workletNodeRef.current = null;
    }
    if (fallbackProcessorRef.current) {
      try {
        fallbackProcessorRef.current.onaudioprocess = null;
        fallbackProcessorRef.current.disconnect();
      } catch {
        // ignore
      }
      fallbackProcessorRef.current = null;
    }
    if (silentGainRef.current) {
      try {
        silentGainRef.current.disconnect();
      } catch {
        // ignore
      }
      silentGainRef.current = null;
    }
    if (analyserRef.current) {
      try {
        analyserRef.current.disconnect();
      } catch {
        // ignore
      }
      analyserRef.current = null;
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openStreamingWebSocket = async (
    preferredAudioMode: "container" | "pcm16"
  ): Promise<{
    ws: WebSocket;
    provider: StreamProvider;
    audioMode: "container" | "pcm16";
    region?: string;
  }> => {
    const res = await fetch("/api/transcribe-url", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        languageCode: "es-US",
        audioMode: preferredAudioMode,
      }),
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
    const resolvedMode: "container" | "pcm16" =
      data.audioMode || (provider === "deepgram" ? preferredAudioMode : "pcm16");

    return new Promise((resolve, reject) => {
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
        reconnectAttemptsRef.current = 0;
        stopKeepAlive();
        if (provider === "deepgram") {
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
        resolve({
          ws,
          provider,
          audioMode: resolvedMode,
          region: data.region,
        });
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
                const formatted = formatAwsFinalWithSpeakers(r, lastSpeakerRef);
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

        // Reconexión automática transparente si la consulta sigue activa
        if (
          isActiveRef.current &&
          !isPausedRef.current &&
          !isReconnectingRef.current
        ) {
          if (reconnectAttemptsRef.current >= 5) {
            setMicError(
              "La conexión de audio se interrumpió repetidamente. Revisa tu conexión a Internet."
            );
            stopRecording();
            return;
          }

          isReconnectingRef.current = true;
          reconnectAttemptsRef.current += 1;
          const backoffMs = Math.min(2000, 300 * reconnectAttemptsRef.current);
          await new Promise((r) => setTimeout(r, backoffMs));

          try {
            if (!isActiveRef.current || isPausedRef.current) return;
            const fresh = await openStreamingWebSocket(audioModeRef.current);
            if (isActiveRef.current && !isPausedRef.current) {
              wsRef.current = fresh.ws;
              providerRef.current = fresh.provider;
              audioModeRef.current = fresh.audioMode;
              setActiveProvider(fresh.provider);
              setActiveRegion(fresh.region ?? null);

              // Si Deepgram usa MediaRecorder (WebM/Opus), reiniciar MediaRecorder para emitir nuevo header WebM
              if (
                fresh.provider === "deepgram" &&
                fresh.audioMode === "container" &&
                streamRef.current
              ) {
                const opusMime = getPreferredOpusMimeType();
                if (opusMime) {
                  startMediaRecorderForDeepgram(streamRef.current, opusMime);
                }
              }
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
    });
  };

  const sendPcmFrame = (pcmBytes: Uint8Array) => {
    if (!isActiveRef.current || isPausedRef.current) return;
    const socket = wsRef.current;
    if (!socket || socket.readyState !== WebSocket.OPEN) return;
    try {
      if (providerRef.current === "deepgram") {
        socket.send(pcmBytes);
      } else {
        socket.send(encodeAwsAudioEvent(pcmBytes));
      }
    } catch {
      // reconnect handled by onclose
    }
  };

  const startRecording = async () => {
    setMicError(null);
    setPartialText("");
    lastSpeakerRef.current = null;
    reconnectAttemptsRef.current = 0;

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
      // 1. Captura ambiental de consultorio: sin cancelación de eco ni supresión agresiva
      // que recortan la voz del paciente a 1-2 metros (igual que Heidi / Noa Notes)
      const audioConstraints: MediaTrackConstraints = {
        channelCount: 1,
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: true,
        ...(selectedMicId ? { deviceId: { ideal: selectedMicId } } : {}),
      };

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: audioConstraints,
      });
      streamRef.current = stream;
      refreshDevices();

      // Mantener la pantalla activa durante la consulta si el navegador soporta Wake Lock
      try {
        const nav = navigator as unknown as {
          wakeLock?: {
            request: (t: "screen") => Promise<{ release: () => Promise<void> }>;
          };
        };
        if (nav.wakeLock) {
          wakeLockRef.current = await nav.wakeLock.request("screen");
        }
      } catch {
        // opcional
      }

      // 2. Abrir WebSocket (Deepgram Nova-3 preferido con WebM/Opus nativo, o AWS Transcribe con AudioWorklet PCM)
      const opusMime = getPreferredOpusMimeType();
      const preferredMode: "container" | "pcm16" = opusMime
        ? "container"
        : "pcm16";

      const { ws, provider, audioMode, region } =
        await openStreamingWebSocket(preferredMode);
      wsRef.current = ws;
      providerRef.current = provider;
      audioModeRef.current = audioMode;
      setActiveProvider(provider);
      setActiveRegion(region ?? null);

      // 3. Configurar AudioContext para medidor VU (y AudioWorklet PCM si corresponde)
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      const audioCtx = new AudioCtx();
      if (audioCtx.state === "suspended") {
        await audioCtx.resume();
      }
      audioCtx.onstatechange = () => {
        if (isActiveRef.current && audioCtx.state === "suspended") {
          audioCtx.resume().catch(() => {});
        }
      };
      audioCtxRef.current = audioCtx;

      const source = audioCtx.createMediaStreamSource(stream);
      sourceRef.current = source;

      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);
      analyserRef.current = analyser;

      isActiveRef.current = true;
      isPausedRef.current = false;

      if (provider === "deepgram" && audioMode === "container" && opusMime) {
        // Camino óptimo para Deepgram en Chrome/Edge/Firefox/Android: MediaRecorder nativo C++
        startMediaRecorderForDeepgram(stream, opusMime);
      } else {
        // Camino óptimo para AWS Transcribe (y Safari iOS): AudioWorklet dedicado PCM 16kHz
        const silentGain = audioCtx.createGain();
        silentGain.gain.value = 0;
        silentGainRef.current = silentGain;

        if (audioCtx.audioWorklet) {
          await audioCtx.audioWorklet.addModule("/pcm-worklet.js");
          const workletNode = new AudioWorkletNode(
            audioCtx,
            "pcm-16k-processor"
          );
          workletNode.port.onmessage = (ev: MessageEvent<ArrayBuffer>) => {
            sendPcmFrame(new Uint8Array(ev.data));
          };
          workletNodeRef.current = workletNode;
          source.connect(workletNode);
          workletNode.connect(silentGain);
          silentGain.connect(audioCtx.destination);
        } else {
          // Respaldo solo para navegadores muy antiguos sin AudioWorklet (con silentGain en ref!)
          const processor = audioCtx.createScriptProcessor(4096, 1, 1);
          processor.onaudioprocess = (audioEvent) => {
            const inputData = audioEvent.inputBuffer.getChannelData(0);
            const pcmBytes = downsampleFallback(
              inputData,
              audioCtx.sampleRate,
              TARGET_SAMPLE_RATE
            );
            sendPcmFrame(pcmBytes);
          };
          fallbackProcessorRef.current = processor;
          source.connect(processor);
          processor.connect(silentGain);
          silentGain.connect(audioCtx.destination);
        }
      }

      elapsedRef.current = 0;
      setElapsed(0);
      setStatus("recording");
      startVuMeter(analyser);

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
      setActiveRegion(null);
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
      setPartialText("");
      setStatus("paused");
      stopMediaRecorderOnly();
      const currentWs = wsRef.current;
      wsRef.current = null;
      closeWebSocketGracefully(currentWs, providerRef.current);
    } else if (status === "paused") {
      setMicError(null);
      setStatus("connecting");
      try {
        isPausedRef.current = false;
        const fresh = await openStreamingWebSocket(audioModeRef.current);
        if (isActiveRef.current) {
          wsRef.current = fresh.ws;
          providerRef.current = fresh.provider;
          audioModeRef.current = fresh.audioMode;
          setActiveProvider(fresh.provider);
          setActiveRegion(fresh.region ?? null);

          if (
            fresh.provider === "deepgram" &&
            fresh.audioMode === "container" &&
            streamRef.current
          ) {
            const opusMime = getPreferredOpusMimeType();
            if (opusMime) {
              startMediaRecorderForDeepgram(streamRef.current, opusMime);
            }
          }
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
    setActiveProvider(null);
    setActiveRegion(null);

    stopMediaRecorderOnly();
    const ws = wsRef.current;
    const prov = providerRef.current;
    wsRef.current = null;
    providerRef.current = null;
    closeWebSocketGracefully(ws, prov);
    cleanupAudioPipeline();
  };

  const handleSelectMic = (deviceId: string) => {
    setSelectedMicId(deviceId);
    setShowMicPicker(false);
    try {
      localStorage.setItem(MIC_STORAGE_KEY, deviceId);
    } catch {
      // ignore
    }
  };

  return (
    <div className="flex flex-col items-end gap-1.5 relative">
      <div className="flex items-center gap-1.5">
        {status === "idle" && (
          <>
            {devices.length > 1 && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowMicPicker((v) => !v)}
                  className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-xs font-medium shadow-sm transition"
                  title="Elegir micrófono"
                >
                  <Mic className="w-3.5 h-3.5 text-teal-700" />
                  <ChevronDown className="w-3 h-3" />
                </button>
                {showMicPicker && (
                  <div className="absolute right-0 mt-1.5 w-64 bg-white rounded-xl shadow-xl border border-slate-200 py-1.5 z-50">
                    <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Micrófono de consultorio
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSelectMic("")}
                      className={`w-full text-left px-3 py-1.5 text-xs hover:bg-slate-50 truncate ${
                        !selectedMicId
                          ? "font-semibold text-teal-700 bg-teal-50/50"
                          : "text-slate-700"
                      }`}
                    >
                      Predeterminado del sistema
                    </button>
                    {devices.map((d) => (
                      <button
                        key={d.deviceId}
                        type="button"
                        onClick={() => handleSelectMic(d.deviceId)}
                        className={`w-full text-left px-3 py-1.5 text-xs hover:bg-slate-50 truncate ${
                          selectedMicId === d.deviceId
                            ? "font-semibold text-teal-700 bg-teal-50/50"
                            : "text-slate-700"
                        }`}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={startRecording}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium shadow-sm transition"
            >
              <Mic className="w-4 h-4" />
              Iniciar consulta
            </button>
          </>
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
                  {[0, 1, 2, 3].map((idx) => (
                    <span
                      key={idx}
                      ref={(el) => {
                        vuBarsRef.current[idx] = el;
                      }}
                      className="w-1 bg-white rounded-full transition-all duration-75"
                      style={{ height: "25%" }}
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
              {activeProvider === "deepgram"
                ? "Deepgram Nova-3"
                : `AWS Transcribe${activeRegion ? ` · ${activeRegion}` : ""}`}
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
