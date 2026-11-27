export type TimedLyricLine = {
  id: number;
  time: number;
  text: string;
};

export type LrcMetadata = {
  title?: string;
  artist?: string;
  album?: string;
  by?: string;
  offsetMs?: number;
};

const TIMESTAMP_PATTERN =
  /\[(\d{1,3}):([0-5]?\d)(?:[.:](\d{1,3}))?\]/g;

export function parseLrcMetadata(source: string): LrcMetadata {
  const metadata: LrcMetadata = {};
  const normalized = source.replace(/^\uFEFF/, "");

  for (const line of normalized.split(/\r?\n/)) {
    const match = line.match(
      /^\s*\[(ti|ar|al|by):([^\]]*)\]\s*$/i,
    );

    if (!match) continue;

    const key = match[1].toLowerCase();
    const value = match[2].trim();

    if (!value) continue;

    if (key === "ti") metadata.title = value;
    if (key === "ar") metadata.artist = value;
    if (key === "al") metadata.album = value;
    if (key === "by") metadata.by = value;
  }

  const offsetMatches = [
    ...normalized.matchAll(/\[offset:([+-]?\d+)\]/gi),
  ];

  if (offsetMatches.length) {
    metadata.offsetMs = Number(
      offsetMatches[offsetMatches.length - 1][1],
    );
  }

  return metadata;
}

export function parseLrc(
  source: string,
  externalOffsetMs = 0,
): TimedLyricLine[] {
  const normalized = source.replace(/^\uFEFF/, "");

  const metadata = parseLrcMetadata(normalized);

  const embeddedOffset = metadata.offsetMs ?? 0;

  const safeExternalOffset = Number.isFinite(externalOffsetMs)
    ? externalOffsetMs
    : 0;

  const totalOffset = embeddedOffset + safeExternalOffset;

  const result: TimedLyricLine[] = [];

  let sequence = 0;

  for (const rawLine of normalized.split(/\r?\n/)) {
    const matches = [...rawLine.matchAll(TIMESTAMP_PATTERN)];

    if (matches.length === 0) continue;

    const lyricText = rawLine
      .replace(TIMESTAMP_PATTERN, "")
      .replace(/\[[a-z]{2,3}:[^\]]*\]/gi, "")
      .trim();

    if (!lyricText) continue;

    for (const match of matches) {
      const minutes = Number(match[1]);
      const seconds = Number(match[2]);
      const fraction = match[3] ?? "";

      const fractionalSeconds = fraction
        ? Number(`0.${fraction}`)
        : 0;

      const originalTime =
        minutes * 60 + seconds + fractionalSeconds;

      const adjustedTime = Math.max(
        0,
        originalTime + totalOffset / 1000,
      );

      if (!Number.isFinite(adjustedTime)) continue;

      result.push({
        id: sequence++,
        time: adjustedTime,
        text: lyricText,
      });
    }
  }

  return result.sort(
    (a, b) => a.time - b.time || a.id - b.id,
  );
}