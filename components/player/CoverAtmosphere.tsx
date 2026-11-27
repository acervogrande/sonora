"use client";

import { useEffect, useState, type CSSProperties } from "react";
import type { MusicTrack } from "@/types/music";
import { TrackArtwork } from "@/components/music-cards/TrackArtwork";

type CoverAtmosphereProps = {
  track: Pick<MusicTrack, "id" | "title" | "coverArt">;
};

type CoverPalette = {
  primary: string;
  secondary: string;
  tertiary: string;
};

type ColorBucket = {
  r: number;
  g: number;
  b: number;
  count: number;
  saturation: number;
};

const QUANTIZATION = 32;
const ANALYSIS_SIZE = 40;

function colorDistance(
  first: { r: number; g: number; b: number },
  second: { r: number; g: number; b: number },
) {
  return Math.sqrt(
    (first.r - second.r) ** 2 +
    (first.g - second.g) ** 2 +
    (first.b - second.b) ** 2,
  );
}

function mixColor(
  color: { r: number; g: number; b: number },
  target: number,
  amount: number,
) {
  return {
    r: Math.round(color.r + (target - color.r) * amount),
    g: Math.round(color.g + (target - color.g) * amount),
    b: Math.round(color.b + (target - color.b) * amount),
  };
}

function formatColor(color: { r: number; g: number; b: number }) {
  return `${color.r}, ${color.g}, ${color.b}`;
}

async function extractCoverPalette(
  cover: Blob,
): Promise<CoverPalette | null> {
  let bitmap: ImageBitmap | null = null;

  try {
    bitmap = await createImageBitmap(cover);

    const canvas = document.createElement("canvas");
    canvas.width = ANALYSIS_SIZE;
    canvas.height = ANALYSIS_SIZE;

    const context = canvas.getContext("2d", {
      willReadFrequently: true,
    });

    if (!context) return null;

    const scale = Math.max(
      ANALYSIS_SIZE / bitmap.width,
      ANALYSIS_SIZE / bitmap.height,
    );

    const drawWidth = bitmap.width * scale;
    const drawHeight = bitmap.height * scale;

    context.drawImage(
      bitmap,
      (ANALYSIS_SIZE - drawWidth) / 2,
      (ANALYSIS_SIZE - drawHeight) / 2,
      drawWidth,
      drawHeight,
    );

    const pixels = context.getImageData(
      0,
      0,
      ANALYSIS_SIZE,
      ANALYSIS_SIZE,
    ).data;

    const chromaticBuckets = new Map<number, ColorBucket>();
    const neutralBuckets = new Map<number, ColorBucket>();

    for (let index = 0; index < pixels.length; index += 4) {
      const alpha = pixels[index + 3];

      if (alpha < 180) continue;

      const r = pixels[index];
      const g = pixels[index + 1];
      const b = pixels[index + 2];

      const maximum = Math.max(r, g, b);
      const minimum = Math.min(r, g, b);
      const brightness = (r + g + b) / 3;

      // Ignora pixels quase pretos e quase brancos.
      // Eles costumam distorcer a iluminação do fundo.

      if (brightness < 20 || brightness > 242) continue;

      const saturation =
        maximum === 0 ? 0 : (maximum - minimum) / maximum;

      const redBin = Math.floor(r / QUANTIZATION);
      const greenBin = Math.floor(g / QUANTIZATION);
      const blueBin = Math.floor(b / QUANTIZATION);

      const key = redBin * 64 + greenBin * 8 + blueBin;

      const targetMap =
        saturation >= 0.12
          ? chromaticBuckets
          : neutralBuckets;

      const existing = targetMap.get(key);

      if (existing) {
        existing.r += r;
        existing.g += g;
        existing.b += b;
        existing.count += 1;
        existing.saturation += saturation;
      } else {
        targetMap.set(key, {
          r,
          g,
          b,
          count: 1,
          saturation,
        });
      }
    }

    const buckets = chromaticBuckets.size
      ? chromaticBuckets
      : neutralBuckets;

    const candidates = Array.from(buckets.values())
      .map((bucket) => ({
        r: Math.round(bucket.r / bucket.count),
        g: Math.round(bucket.g / bucket.count),
        b: Math.round(bucket.b / bucket.count),
        score:
          bucket.count *
          (0.65 + (bucket.saturation / bucket.count) * 1.5),
      }))
      .sort((a, b) => b.score - a.score);

    if (candidates.length === 0) return null;

    const selected: { r: number; g: number; b: number }[] = [];

    for (const candidate of candidates) {
      const sufficientlyDifferent = selected.every(
        (color) => colorDistance(color, candidate) > 48,
      );

      if (sufficientlyDifferent || selected.length === 0) {
        selected.push({
          r: candidate.r,
          g: candidate.g,
          b: candidate.b,
        });
      }

      if (selected.length === 3) break;
    }

    const primary = selected[0];

    const secondary =
      selected[1] ?? mixColor(primary, 0, 0.42);

    const tertiary =
      selected[2] ?? mixColor(primary, 255, 0.2);

    return {
      primary: formatColor(primary),
      secondary: formatColor(secondary),
      tertiary: formatColor(tertiary),
    };
  } catch {
    // Algumas imagens ou navegadores podem impedir a análise.
    // Nesse caso, usamos o fundo neutro definido pelo CSS.
    return null;
  } finally {
    bitmap?.close();
  }
}

export function CoverAtmosphere({ track }: CoverAtmosphereProps) {
  const [palette, setPalette] =
    useState<CoverPalette | null>(null);

  useEffect(() => {
    let cancelled = false;

    setPalette(null);

    if (!track.coverArt) {
      return () => {
        cancelled = true;
      };
    }

    extractCoverPalette(track.coverArt).then((result) => {
      if (!cancelled) {
        setPalette(result);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [track.id, track.coverArt]);

  const paletteStyle = palette
    ? ({
        "--cover-color-primary": palette.primary,
        "--cover-color-secondary": palette.secondary,
        "--cover-color-tertiary": palette.tertiary,
      } as CSSProperties)
    : undefined;

  return (
    <div
      className={`now-playing-backdrop ${
        palette ? "has-cover-palette" : ""
      }`}
      style={paletteStyle}
      aria-hidden="true"
    >
      <div className="now-playing-backdrop-glow" />

      <TrackArtwork
        track={track}
        className="now-playing-backdrop-art"
        glyph={false}
      />

      <div className="now-playing-backdrop-vignette" />
    </div>
  );
}