"use client";

import { useEffect, useState } from "react";
import { AudioLines, Music2 } from "lucide-react";
import type { MusicTrack } from "@/types/music";
import { TrackArtwork } from "@/components/music-cards/TrackArtwork";

type PlaylistArtworkProps = {
  coverArt?: Blob | null;
  tracks?: MusicTrack[];
  seed?: string;
  className?: string;
};

export function PlaylistArtwork({ coverArt, tracks = [], seed = "sonora", className = "" }: PlaylistArtworkProps) {
  const [coverUrl, setCoverUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!coverArt) {
      setCoverUrl(null);
      return;
    }
    const url = URL.createObjectURL(coverArt);
    setCoverUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [coverArt]);

  const selectedTracks = tracks.slice(0, 4);

  return (
    <div className={`playlist-art ${className}`} data-seed={seed}>
      {coverUrl ? (
        <img className="playlist-art-image" src={coverUrl} alt="Capa da playlist" />
      ) : selectedTracks.length > 1 ? (
        <div className="playlist-art-mosaic">
          {selectedTracks.map((track) => <TrackArtwork key={track.id} track={track} glyph={false} />)}
          {selectedTracks.length < 4 ? Array.from({ length: 4 - selectedTracks.length }).map((_, index) => <span className="playlist-art-empty-tile" key={`empty-${index}`}><Music2 size={16} /></span>) : null}
        </div>
      ) : selectedTracks.length === 1 ? (
        <TrackArtwork track={selectedTracks[0]} className="playlist-art-single" />
      ) : (
        <span className="playlist-art-fallback"><AudioLines size={34} strokeWidth={1.35} /></span>
      )}
    </div>
  );
}
