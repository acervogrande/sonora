"use client";

import { Heart, Pause, Pencil, Play, Trash2 } from "lucide-react";
import { useState } from "react";
import { usePlayer } from "@/features/playback/PlayerProvider";
import { formatTime } from "@/components/player/PlayerBar";
import { TrackArtwork } from "@/components/music-cards/TrackArtwork";
import { TrackEditor } from "@/components/music-cards/TrackEditor";
import type { MusicTrack } from "@/types/music";

type TrackRowProps = { track: MusicTrack; index: number; showDelete?: boolean };

export function TrackRow({ track, index, showDelete = false }: TrackRowProps) {
  const { currentTrack, isPlaying, playTrack, togglePlayback, toggleFavorite, removeTrack } = usePlayer();
  const [isEditing, setIsEditing] = useState(false);
  const isCurrent = currentTrack?.id === track.id;

  return (
    <>
      <div className={`track-row ${isCurrent ? "track-row-current" : ""}`}>
        <div className="track-main-cell">
          <div className="track-index-wrap">
            <span className="track-number">{String(index + 1).padStart(2, "0")}</span>
            <button className="row-play-button" onClick={() => isCurrent ? togglePlayback() : playTrack(track.id)} aria-label={isCurrent && isPlaying ? `Pausar ${track.title}` : `Reproduzir ${track.title}`}>
              {isCurrent && isPlaying ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" />}
            </button>
          </div>
          <TrackArtwork track={track} className="track-thumb" />
          <div className="track-copy">
            <strong title={track.title}>{track.title}</strong>
            <span title={track.artist}>{track.artist}</span>
          </div>
        </div>
        <div className="track-album-cell" title={track.album || "Single"}>{track.album || "Single"}</div>
        <div className="track-duration-cell">{formatTime(track.duration)}</div>
        <div className="track-actions-cell">
          <button className="icon-button track-action edit-action" onClick={() => setIsEditing(true)} aria-label={`Editar informações de ${track.title}`} title="Editar faixa"><Pencil size={15} /></button>
          <button className={`icon-button track-action ${track.isFavorite ? "is-favorite" : ""}`} onClick={() => void toggleFavorite(track.id)} aria-label={track.isFavorite ? "Remover dos favoritos" : "Adicionar aos favoritos"} title={track.isFavorite ? "Remover dos favoritos" : "Adicionar aos favoritos"}>
            <Heart size={16} fill={track.isFavorite ? "currentColor" : "none"} />
          </button>
          {showDelete ? <button className="icon-button track-action delete-action" onClick={() => { if (window.confirm(`Remover “${track.title}” da biblioteca do SONORA? O arquivo original do computador não será apagado.`)) void removeTrack(track.id); }} aria-label={`Remover ${track.title}`} title="Remover da biblioteca"><Trash2 size={15} /></button> : null}
        </div>
      </div>
      {isEditing ? <TrackEditor track={track} onClose={() => setIsEditing(false)} /> : null}
    </>
  );
}
