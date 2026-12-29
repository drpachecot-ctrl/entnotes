// AudioWorkletProcessor para captura continua de voz en hilo dedicado
// Convierte cualquier sampleRate del hardware (44.1kHz, 48kHz, 96kHz) a PCM 16kHz Int16 LE
class Pcm16kProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.targetRate = 16000;
    this.chunkSamples = 1600; // 100 ms exactos a 16 kHz (3200 bytes)
    this.outBuffer = new Int16Array(this.chunkSamples);
    this.outIndex = 0;
    this.ratio = sampleRate / this.targetRate;
    this.phase = 0;
    this.lastSample = 0;
  }

  process(inputs) {
    const input = inputs[0];
    if (!input || input.length === 0) return true;
    const channel = input[0];
    if (!channel || channel.length === 0) return true;

    const len = channel.length;

    while (this.phase < len) {
      const idx = Math.floor(this.phase);
      const frac = this.phase - idx;
      const s0 = channel[idx];
      const s1 = idx + 1 < len ? channel[idx + 1] : channel[len - 1];
      const interpolated = s0 + (s1 - s0) * frac;
      const clamped = Math.max(-1, Math.min(1, interpolated));
      this.outBuffer[this.outIndex++] =
        clamped < 0 ? Math.round(clamped * 32768) : Math.round(clamped * 32767);

      if (this.outIndex >= this.chunkSamples) {
        const copy = this.outBuffer.slice();
        this.port.postMessage(copy.buffer, [copy.buffer]);
        this.outIndex = 0;
      }

      this.phase += this.ratio;
    }

    this.lastSample = channel[len - 1];
    this.phase -= len;
    return true;
  }
}

registerProcessor("pcm-16k-processor", Pcm16kProcessor);
