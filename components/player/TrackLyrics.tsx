"use client";

import {
  useEffect,
  useMemo,
  useRef,
} from "react";

import { parseLrc } from "@/lib/audio/lrc";

type TrackLyricsProps = {
  lyrics: string;
  currentTime: number;
  onSeek: (time: number) => void;
  offsetMs?: number;
};

function formatLyricTime(seconds: number) {
  const safeTime = Math.max(0, seconds);

  const minutes = Math.floor(safeTime / 60);
  const remaining = Math.floor(safeTime % 60);

  return `${minutes}:${String(remaining).padStart(2, "0")}`;
}

function findActiveLyric(
  lines: ReturnType<typeof parseLrc>,
  currentTime: number,
) {
  let left = 0;
  let right = lines.length - 1;
  let result = -1;

  while (left <= right) {
    const middle = Math.floor((left + right) / 2);

    if (lines[middle].time <= currentTime) {
      result = middle;
      left = middle + 1;
    } else {
      right = middle - 1;
    }
  }

  return result;
}

export function TrackLyrics({
  lyrics,
  currentTime,
  onSeek,
  offsetMs = 0,
}: TrackLyricsProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  const activeLineRef = useRef<HTMLButtonElement>(null);

  const lines = useMemo(
    () => parseLrc(lyrics, offsetMs),
    [lyrics, offsetMs],
  );

  const plainLines = useMemo(
    () =>
      lyrics
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .filter(
          (line) =>
            !/^\[(?:ti|ar|al|by|offset):[^\]]*\]$/i.test(line),
        ),
    [lyrics],
  );

  const activeIndex = useMemo(
    () => findActiveLyric(lines, currentTime),
    [lines, currentTime],
  );

  useEffect(() => {
    const container = containerRef.current;
    const activeLine = activeLineRef.current;

    if (!container || !activeLine) return;

    const containerBounds = container.getBoundingClientRect();
    const lineBounds = activeLine.getBoundingClientRect();

    const targetScroll =
      container.scrollTop +
      lineBounds.top -
      containerBounds.top -
      (container.clientHeight - lineBounds.height) / 2;

    container.scrollTo({
      top: Math.max(0, targetScroll),
      behavior: "smooth",
    });
  }, [activeIndex]);

  // Letras sem timestamps: são apresentadas normalmente,
  // mas ainda não possuem sincronização automática.

  if (lines.length === 0 && plainLines.length > 0) {
    return (
      <div
        ref={containerRef}
        className="track-lyrics-scroll"
        role="region"
        aria-label="Letras sem sincronização"
        tabIndex={0}
      >
        <div className="track-lyrics-list track-lyrics-untimed">
          {plainLines.map((line, index) => (
            <p key={index} className="track-lyrics-untimed-line">
              {line}
            </p>
          ))}
        </div>
      </div>
    );
  }

  if (lines.length === 0) {
    return (
      <div className="track-lyrics-invalid">
        <strong>Não foi possível interpretar esta letra.</strong>
        <span>Verifique o conteúdo do arquivo.</span>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="track-lyrics-scroll"
      role="region"
      aria-label="Letra sincronizada da música"
      tabIndex={0}
    >
      <div className="track-lyrics-list">
        {lines.map((line, index) => {
          const isActive = index === activeIndex;
          const isPast = index < activeIndex;

          return (
            <button
              key={line.id}
              ref={isActive ? activeLineRef : undefined}
              type="button"
              className={[
                "track-lyrics-line",
                isActive ? "is-active" : "",
                isPast ? "is-past" : "",
                !isActive && !isPast ? "is-upcoming" : "",
              ]
                .filter(Boolean)
                .join(" ")}
              aria-current={isActive ? "time" : undefined}
              onClick={() => onSeek(line.time)}
              title={`Ir para ${formatLyricTime(line.time)}`}
            >
              <span className="track-lyrics-time">
                {formatLyricTime(line.time)}
              </span>

              <span className="track-lyrics-text">
                {line.text}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}