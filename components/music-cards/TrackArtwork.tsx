"use client";

import { useEffect, useState } from "react";
import type { MusicTrack } from "@/types/music";
import { AudioLines } from "lucide-react";

type TrackArtworkProps = {
  track: Pick<MusicTrack, "id" | "title" | "coverArt"> | null | undefined;
  className?: string;
  glyph?: boolean;
};

function paletteFor(id: string) {
  const value = Number.parseInt(id.replace(/[^0-9a-f]/gi, "").slice(0, 4) || "0", 16) % 5;
  return `cover-palette-${value}`;
}

export function TrackArtwork({ track, className = "", glyph = true }: TrackArtworkProps) {
  const [artworkUrl, setArtworkUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!track?.coverArt) {
      setArtworkUrl(null);
      return;
    }
    const url = URL.createObjectURL(track.coverArt);
    setArtworkUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [track?.coverArt]);

  return (
    <div className={`track-artwork ${track ? paletteFor(track.id) : "cover-art-empty"} ${className}`} aria-label={track?.title ? `Capa de ${track.title}` : "Capa de música"}>
      {artworkUrl ? <img src={artworkUrl} alt={track?.title ? `Capa de ${track.title}` : "Capa do álbum"} /> : glyph ? <span className="artwork-fallback"><AudioLines size={22} strokeWidth={1.5} /></span> : null}
    </div>
  );
}
