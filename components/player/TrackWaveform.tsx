"use client";

import { useEffect, useState } from "react";

type TrackWaveformProps = {
  audio: Blob | null;
  currentTime: number;
  duration: number;
  onSeek: (time: number) => void;
  disabled?: boolean;
};

const WAVEFORM_SAMPLES = 240;

const MAX_SOURCE_BYTES = 100 * 1024 * 1024;
const MAX_DECODED_MEMORY = 300 * 1024 * 1024;

const ESTIMATED_SAMPLE_RATE = 48_000;
const ESTIMATED_CHANNELS = 2;
const BYTES_PER_SAMPLE = 4;

// Cache de sessão para evitar decodificar novamente
// a mesma música quando o componente for remontado.

const waveformCache = new WeakMap<Blob, Promise<Float32Array>>();

async function buildWaveform(audio: Blob, duration: number): Promise<Float32Array> {
  if (audio.size > MAX_SOURCE_BYTES) {
    throw new Error("Arquivo muito grande para gerar a waveform.");
  }

  const estimatedMemory =
    duration *
    ESTIMATED_SAMPLE_RATE *
    ESTIMATED_CHANNELS *
    BYTES_PER_SAMPLE;

  if (estimatedMemory > MAX_DECODED_MEMORY) {
    throw new Error("A faixa é longa demais para análise nesta versão.");
  }

  const AudioContextConstructor = window.AudioContext;

  if (!AudioContextConstructor) {
    throw new Error("Web Audio API indisponível.");
  }

  const decodingContext = new AudioContextConstructor();

  try {
    const encodedAudio = await audio.arrayBuffer();

    const decodedAudio = await decodingContext.decodeAudioData(encodedAudio);

    if (!decodedAudio.length || !decodedAudio.numberOfChannels) {
      throw new Error("Não foi possível analisar os dados do áudio.");
    }

    const actualMemory =
      decodedAudio.length *
      decodedAudio.numberOfChannels *
      BYTES_PER_SAMPLE;

    if (actualMemory > MAX_DECODED_MEMORY) {
      throw new Error("A faixa exige memória demais para análise.");
    }

    const channels = Array.from(
      { length: decodedAudio.numberOfChannels },
      (_, index) => decodedAudio.getChannelData(index),
    );

    const peaks = new Float32Array(WAVEFORM_SAMPLES);

    // Divide a duração inteira em pequenos segmentos.
    // Cada segmento terá um valor de amplitude próprio.

    for (let bar = 0; bar < WAVEFORM_SAMPLES; bar += 1) {
      const start = Math.floor(
        (bar / WAVEFORM_SAMPLES) * decodedAudio.length,
      );

      const end = Math.max(
        start + 1,
        Math.floor(((bar + 1) / WAVEFORM_SAMPLES) * decodedAudio.length),
      );

      let peak = 0;

      // Obtém o pico real de amplitude em todos os canais.

      for (let sampleIndex = start; sampleIndex < end; sampleIndex += 1) {
        let samplePeak = 0;

        for (const channel of channels) {
          samplePeak = Math.max(
            samplePeak,
            Math.abs(channel[sampleIndex] ?? 0),
          );
        }

        peak = Math.max(peak, samplePeak);
      }

      peaks[bar] = peak;

      // Libera pequenos intervalos para a interface continuar responsiva.

      if (bar % 8 === 7) {
        await new Promise<void>((resolve) => {
          window.setTimeout(resolve, 0);
        });
      }
    }

    return peaks;
  } finally {
    if (decodingContext.state !== "closed") {
      await decodingContext.close().catch(() => undefined);
    }
  }
}

function getWaveform(audio: Blob, duration: number): Promise<Float32Array> {
  const cached = waveformCache.get(audio);

  if (cached) return cached;

  const pending = buildWaveform(audio, duration);

  waveformCache.set(audio, pending);

  // Uma falha não deve permanecer armazenada no cache.

  void pending.catch(() => {
    waveformCache.delete(audio);
  });

  return pending;
}

export function TrackWaveform({
  audio,
  currentTime,
  duration,
  onSeek,
  disabled = false,
}: TrackWaveformProps) {
  const [peaks, setPeaks] = useState<Float32Array | null>(null);

  const [status, setStatus] = useState<
    "idle" | "loading" | "ready" | "unavailable"
  >("idle");

  const safeDuration =
    Number.isFinite(duration) && duration > 0 ? duration : 0;

  const safeCurrentTime =
    Number.isFinite(currentTime)
      ? Math.max(0, Math.min(currentTime, safeDuration))
      : 0;

  const progress =
    safeDuration > 0 ? safeCurrentTime / safeDuration : 0;

  // Gera a forma de onda quando uma música é selecionada.

  useEffect(() => {
    let cancelled = false;

    setPeaks(null);

    if (!audio || disabled || safeDuration <= 0) {
      setStatus("idle");
      return;
    }

    setStatus("loading");

    getWaveform(audio, safeDuration)
      .then((result) => {
        if (cancelled) return;

        setPeaks(result);
        setStatus("ready");
      })
      .catch(() => {
        if (cancelled) return;

        setPeaks(null);
        setStatus("unavailable");
      });

    return () => {
      cancelled = true;
    };
  }, [audio, disabled, safeDuration]);

  // Desenha a waveform e o progresso da reprodução.

  useEffect(() => {
    const canvas = document.querySelector(
      ".track-waveform-canvas",
    ) as HTMLCanvasElement | null;

    if (!canvas) return;

    const context = canvas.getContext("2d");

    if (!context) return;

    const draw = () => {
      const bounds = canvas.getBoundingClientRect();

      const pixelRatio = Math.min(
        window.devicePixelRatio || 1,
        2,
      );

      const width = Math.max(
        1,
        Math.floor(bounds.width * pixelRatio),
      );

      const height = Math.max(
        1,
        Math.floor(bounds.height * pixelRatio),
      );

      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }

      context.clearRect(0, 0, width, height);

      const playedX = progress * width;
      const centerY = height / 2;

      if (peaks) {
        const availableBars = Math.max(
          1,
          Math.floor(width / (3.2 * pixelRatio)),
        );

        const barCount = Math.min(
          peaks.length,
          availableBars,
        );

        const slotWidth = width / barCount;
        const barWidth = Math.max(
          1 * pixelRatio,
          slotWidth * 0.58,
        );

        for (let index = 0; index < barCount; index += 1) {
          const peakIndex = Math.min(
            peaks.length - 1,
            Math.floor(index * peaks.length / barCount),
          );

          const amplitude = peaks[peakIndex];

          const normalizedAmplitude = Math.pow(
            Math.min(1, amplitude),
            0.72,
          );

          const barHeight = Math.max(
            2 * pixelRatio,
            (0.06 + normalizedAmplitude * 0.88) * height * 0.9,
          );

          const x =
            index * slotWidth +
            (slotWidth - barWidth) / 2;

          const y = centerY - barHeight / 2;

          const hasPlayed = x + barWidth / 2 <= playedX;

          context.fillStyle = hasPlayed
            ? "#1ed760"
            : "rgba(111, 135, 115, 0.36)";

          context.beginPath();

          context.roundRect(
            x,
            y,
            barWidth,
            barHeight,
            Math.min(barWidth / 2, 2 * pixelRatio),
          );

          context.fill();
        }
      } else {
        // Indicador temporário enquanto a waveform é calculada
        // ou quando o formato do arquivo não pode ser decodificado.

        context.fillStyle = "rgba(255,255,255,0.14)";

        context.fillRect(
          0,
          centerY - pixelRatio / 2,
          width,
          pixelRatio,
        );

        context.fillStyle = "#1ed760";

        context.fillRect(
          0,
          centerY - pixelRatio / 2,
          playedX,
          pixelRatio,
        );
      }

      // Indicador vertical da posição atual.

      if (safeDuration > 0 && !disabled) {
        const playheadX = Math.min(
          width - pixelRatio,
          Math.max(0, playedX),
        );

        context.beginPath();
        context.moveTo(playheadX, 0);
        context.lineTo(playheadX, height);

        context.strokeStyle = "rgba(226,255,235,0.78)";
        context.lineWidth = pixelRatio;
        context.stroke();

        context.beginPath();

        context.arc(
          playheadX,
          centerY,
          2.5 * pixelRatio,
          0,
          Math.PI * 2,
        );

        context.fillStyle = "#d9ffe5";
        context.fill();
      }
    };

    draw();

    const observer = new ResizeObserver(draw);
    observer.observe(canvas);

    return () => {
      observer.disconnect();
    };
  }, [peaks, progress, safeDuration, disabled]);

  const statusLabel =
    status === "loading"
      ? "ANALISANDO ÁUDIO"
      : status === "unavailable"
        ? "WAVEFORM INDISPONÍVEL"
        : "";

  return (
    <div className="track-waveform">
      <canvas
        className="track-waveform-canvas"
        aria-hidden="true"
      />

      {statusLabel && (
        <span className="track-waveform-status" aria-hidden="true">
          {statusLabel}
        </span>
      )}

      <input
        className="track-waveform-input"
        type="range"
        min={0}
        max={safeDuration || 1}
        step={0.05}
        value={safeCurrentTime}
        onChange={(event) => onSeek(Number(event.target.value))}
        disabled={disabled || safeDuration <= 0}
        aria-label="Navegar pela forma de onda da música"
        aria-valuetext={`${safeCurrentTime.toFixed(1)} de ${safeDuration.toFixed(1)} segundos`}
      />
    </div>
  );
}