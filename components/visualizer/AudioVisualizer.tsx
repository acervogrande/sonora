"use client";

import { useEffect, useRef } from "react";

export type VisualizerMode = "spectrum" | "waveform" | "immersive";

type AudioVisualizerProps = {
  analyser: AnalyserNode | null;
  active?: boolean;
  compact?: boolean;
  mode?: VisualizerMode;
};

export function AudioVisualizer({
  analyser,
  active = false,
  compact = false,
  mode = "spectrum",
}: AudioVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");

    if (!canvas || !context) return;

    let frame = 0;
    let animationId = 0;

    const binCount = analyser?.frequencyBinCount ?? 64;

    const frequencyData = new Uint8Array(binCount);
    const waveformData = new Uint8Array(analyser?.fftSize ?? 128);

    const drawSpectrum = (
      width: number,
      height: number,
      pixelRatio: number,
      live: boolean,
    ) => {
      const maxBars = compact ? 40 : 76;
      const gap = (compact ? 2.5 : 3) * pixelRatio;
      const minimumBarWidth = 1.6 * pixelRatio;

      const widthLimitedCount = Math.max(
        1,
        Math.floor((width + gap) / (minimumBarWidth + gap)),
      );

      const count = Math.max(
        1,
        Math.min(maxBars, binCount, widthLimitedCount),
      );

      const barWidth = (width - gap * (count - 1)) / count;

      const gradient = context!.createLinearGradient(0, height, 0, 0);

      gradient.addColorStop(0, "rgba(30, 215, 96, 0.22)");
      gradient.addColorStop(0.56, "rgba(30, 215, 96, 0.82)");
      gradient.addColorStop(1, "rgba(166, 255, 195, 0.98)");

      context!.fillStyle = gradient;

      for (let index = 0; index < count; index += 1) {
        const position = index / Math.max(1, count - 1);

        const waveEnvelope =
          0.28 + Math.sin(position * Math.PI) * 0.42;

        const ambientPulse =
          0.68 + Math.sin(frame * 0.018 + index * 0.39) * 0.2;

        const sampleIndex = Math.min(
          binCount - 1,
          Math.floor(index * binCount / count),
        );

        const raw = live
          ? frequencyData[sampleIndex] / 255
          : waveEnvelope * ambientPulse;

        const level = live
          ? Math.max(0.045, raw * 0.94)
          : raw;

        const barHeight = Math.max(
          3 * pixelRatio,
          level * height * (compact ? 0.9 : 0.94),
        );

        const x = index * (barWidth + gap);
        const y = (height - barHeight) / 2;
        const radius = Math.min(barWidth / 2, 5 * pixelRatio);

        context!.beginPath();
        context!.roundRect(x, y, barWidth, barHeight, radius);
        context!.fill();
      }
    };

    const drawWaveform = (
      width: number,
      height: number,
      pixelRatio: number,
      live: boolean,
    ) => {
      const centerY = height / 2;
      const amplitude = height * (compact ? 0.34 : 0.42);

      const pointCount = Math.max(
        32,
        Math.min(240, Math.floor(width / (2 * pixelRatio))),
      );

      const points: { x: number; y: number }[] = [];

      for (let index = 0; index < pointCount; index += 1) {
        const position = index / (pointCount - 1);

        let signal: number;

        if (live) {
          const sampleIndex = Math.min(
            waveformData.length - 1,
            Math.floor(position * (waveformData.length - 1)),
          );

          signal = (waveformData[sampleIndex] - 128) / 128;
        } else {
          const firstWave = Math.sin(
            position * Math.PI * 8 + frame * 0.035,
          ) * 0.27;

          const secondWave = Math.sin(
            position * Math.PI * 3 - frame * 0.018,
          ) * 0.13;

          signal = firstWave + secondWave;
        }

        points.push({
          x: position * width,
          y: centerY - signal * amplitude,
        });
      }

      const gradient = context!.createLinearGradient(0, 0, width, 0);

      gradient.addColorStop(0, "rgba(30, 215, 96, 0.25)");
      gradient.addColorStop(0.5, "rgba(30, 215, 96, 1)");
      gradient.addColorStop(1, "rgba(166, 255, 195, 0.5)");

      // Linha central de referência.

      context!.beginPath();
      context!.moveTo(0, centerY);
      context!.lineTo(width, centerY);
      context!.strokeStyle = "rgba(255,255,255,0.09)";
      context!.lineWidth = pixelRatio;
      context!.stroke();

      // Forma de onda.

      context!.beginPath();

      points.forEach((point, index) => {
        if (index === 0) {
          context!.moveTo(point.x, point.y);
        } else {
          context!.lineTo(point.x, point.y);
        }
      });

      context!.strokeStyle = gradient;
      context!.lineWidth = (compact ? 1.5 : 2) * pixelRatio;
      context!.lineCap = "round";
      context!.lineJoin = "round";
      context!.shadowColor = "rgba(30,215,96,0.65)";
      context!.shadowBlur = 9 * pixelRatio;
      context!.stroke();

      context!.shadowBlur = 0;

      // Pequenos pontos de luz.

      context!.fillStyle = "rgba(166,255,195,0.82)";

      for (let index = 5; index < points.length; index += 24) {
        const point = points[index];

        context!.beginPath();
        context!.arc(
          point.x,
          point.y,
          1.5 * pixelRatio,
          0,
          Math.PI * 2,
        );
        context!.fill();
      }
    };

    const drawImmersive = (
      width: number,
      height: number,
      pixelRatio: number,
      live: boolean,
    ) => {
      const centerY = height / 2;

      const getBandEnergy = (start: number, end: number) => {
        const safeStart = Math.max(
          0,
          Math.min(binCount - 1, start),
        );

        const safeEnd = Math.max(
          safeStart + 1,
          Math.min(binCount, end),
        );

        let total = 0;
        let samples = 0;

        for (let index = safeStart; index < safeEnd; index += 1) {
          total += frequencyData[index];
          samples += 1;
        }

        return samples > 0 ? total / samples / 255 : 0;
      };

      const bass = live
        ? getBandEnergy(1, Math.floor(binCount * 0.14))
        : 0.24 + Math.sin(frame * 0.025) * 0.12;

      const mid = live
        ? getBandEnergy(
            Math.floor(binCount * 0.14),
            Math.floor(binCount * 0.55),
          )
        : 0.22 + Math.sin(frame * 0.018) * 0.1;

      const treble = live
        ? getBandEnergy(
            Math.floor(binCount * 0.55),
            binCount,
          )
        : 0.2 + Math.sin(frame * 0.032) * 0.1;

      const layers = [
        {
          cycles: 2.5,
          speed: 0.018,
          amplitude: 0.22,
          phase: 0,
          color: "rgba(30,215,96,0.85)",
          energy: bass,
        },
        {
          cycles: 3.7,
          speed: -0.014,
          amplitude: 0.17,
          phase: 1.6,
          color: "rgba(108,255,155,0.62)",
          energy: mid,
        },
        {
          cycles: 5.1,
          speed: 0.023,
          amplitude: 0.12,
          phase: 3.1,
          color: "rgba(166,255,195,0.42)",
          energy: treble,
        },
      ];

      // Ondas sobrepostas.

      layers.forEach((layer, layerIndex) => {
        context!.beginPath();

        const samples = Math.max(
          70,
          Math.min(220, Math.floor(width / (2 * pixelRatio))),
        );

        for (let index = 0; index < samples; index += 1) {
          const position = index / (samples - 1);

          const frequencyIndex = Math.min(
            binCount - 1,
            Math.floor(position * (binCount - 1)),
          );

          const localEnergy = live
            ? frequencyData[frequencyIndex] / 255
            : 0.2 + Math.sin(frame * 0.02 + index * 0.08) * 0.1;

          const envelope = 0.48 + localEnergy * 0.68 + layer.energy * 0.28;

          const primaryWave = Math.sin(
            position * Math.PI * 2 * layer.cycles +
              frame * layer.speed +
              layer.phase,
          );

          const secondaryWave = Math.cos(
            position * Math.PI * 2 * (layer.cycles * 0.53) -
              frame * layer.speed * 1.4,
          ) * 0.3;

          const signal = (primaryWave + secondaryWave) * envelope;

          const x = position * width;
          const y =
            centerY +
            signal * height * layer.amplitude;

          if (index === 0) {
            context!.moveTo(x, y);
          } else {
            context!.lineTo(x, y);
          }
        }

        context!.strokeStyle = layer.color;
        context!.lineWidth = (2 - layerIndex * 0.35) * pixelRatio;
        context!.lineCap = "round";
        context!.lineJoin = "round";
        context!.shadowColor = "rgba(30,215,96,0.45)";
        context!.shadowBlur = (10 - layerIndex * 2) * pixelRatio;
        context!.stroke();
        context!.shadowBlur = 0;
      });

      // Partículas luminosas acompanhando as ondas.

      const particleCount = compact ? 22 : 34;

      for (let index = 0; index < particleCount; index += 1) {
        const basePosition = index / particleCount;
        const position = (basePosition + frame * 0.00065) % 1;

        const frequencyIndex = Math.min(
          binCount - 1,
          Math.floor(position * (binCount - 1)),
        );

        const energy = live
          ? frequencyData[frequencyIndex] / 255
          : 0.25 + Math.sin(frame * 0.02 + index) * 0.12;

        const wave = Math.sin(
          position * Math.PI * 2 * 3.2 + frame * 0.02,
        );

        const x = position * width;
        const y = centerY + wave * height * (0.17 + energy * 0.13);

        const radius = (0.8 + energy * 2.1) * pixelRatio;

        context!.beginPath();
        context!.arc(x, y, radius, 0, Math.PI * 2);

        context!.fillStyle = `rgba(166,255,195,${0.3 + energy * 0.65})`;
        context!.shadowColor = "rgba(30,215,96,0.9)";
        context!.shadowBlur = 7 * pixelRatio;
        context!.fill();
        context!.shadowBlur = 0;
      }
    };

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

      const live = Boolean(active && analyser);

      if (live && analyser) {
        if (mode === "waveform") {
          analyser.getByteTimeDomainData(waveformData);
        } else {
          analyser.getByteFrequencyData(frequencyData);
        }
      }

      if (mode === "waveform") {
        drawWaveform(width, height, pixelRatio, live);
      } else if (mode === "immersive") {
        drawImmersive(width, height, pixelRatio, live);
      } else {
        drawSpectrum(width, height, pixelRatio, live);
      }

      frame += 1;

      animationId = window.requestAnimationFrame(draw);
    };

    draw();

    return () => {
      window.cancelAnimationFrame(animationId);
    };
  }, [active, analyser, compact, mode]);

  const labels: Record<VisualizerMode, string> = {
    spectrum: active
      ? "Espectro de frequências da música em reprodução"
      : "Espectro ambiente em repouso",

    waveform: active
      ? "Forma de onda do sinal de áudio em tempo real"
      : "Forma de onda ambiente em repouso",

    immersive: active
      ? "Visualização imersiva reativa ao áudio"
      : "Visualização imersiva ambiente",
  };

  return (
    <canvas
      ref={canvasRef}
      className={`audio-visualizer ${
        compact ? "audio-visualizer-compact" : ""
      }`}
      aria-label={labels[mode]}
      role="img"
    />
  );
}