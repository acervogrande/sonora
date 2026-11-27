"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  GripVertical,
  ListMusic,
  Music2,
  Pause,
  Pencil,
  Play,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { PlaylistArtwork } from "@/components/playlists/PlaylistArtwork";
import { PlaylistDialog, type PlaylistFormValues } from "@/components/playlists/PlaylistDialog";
import { TrackArtwork } from "@/components/music-cards/TrackArtwork";
import { formatTime } from "@/components/player/PlayerBar";
import { usePlayer } from "@/features/playback/PlayerProvider";
import type { MusicTrack } from "@/types/music";

function formatPlaylistDuration(seconds: number) {
  if (!seconds) return "0 min";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

export default function PlaylistDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const playlistId = params.id;
  const {
    tracks,
    playlists,
    isLoadingLibrary,
    currentTrack,
    isPlaying,
    playTrack,
    togglePlayback,
    updatePlaylist,
    deletePlaylist,
    addTracksToPlaylist,
    removeTrackFromPlaylist,
    reorderPlaylistTracks,
  } = usePlayer();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [addingTracks, setAddingTracks] = useState(false);
  const [trackSearch, setTrackSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const playlist = playlists.find((item) => item.id === playlistId) ?? null;
  const orderedTracks = useMemo(() => {
    if (!playlist) return [];
    return playlist.trackIds.map((id) => tracks.find((track) => track.id === id)).filter((track): track is MusicTrack => Boolean(track));
  }, [playlist, tracks]);
  const orderedIds = orderedTracks.map((track) => track.id);
  const duration = orderedTracks.reduce((sum, track) => sum + track.duration, 0);
  const availableTracks = tracks.filter((track) => !playlist?.trackIds.includes(track.id));
  const filteredAvailableTracks = availableTracks.filter((track) => `${track.title} ${track.artist} ${track.album}`.toLowerCase().includes(trackSearch.trim().toLowerCase()));

  async function saveChanges(values: PlaylistFormValues) {
    if (!playlist) return;
    await updatePlaylist(playlist.id, values);
  }

  async function handleDelete() {
    if (!playlist) return;
    const confirmed = window.confirm(`Excluir a playlist “${playlist.name}”? As músicas continuarão na sua biblioteca.`);
    if (!confirmed) return;
    try {
      await deletePlaylist(playlist.id);
      router.push("/playlists");
    } catch {
      setActionError("Não foi possível excluir a playlist. Tente novamente.");
    }
  }

  async function persistOrder(nextIds: string[]) {
    if (!playlist) return;
    try {
      await reorderPlaylistTracks(playlist.id, nextIds);
      setActionError(null);
    } catch {
      setActionError("Não foi possível salvar a nova ordem das faixas.");
    }
  }

  async function removeFromPlaylist(trackId: string) {
    if (!playlist) return;
    try {
      await removeTrackFromPlaylist(playlist.id, trackId);
      setActionError(null);
    } catch {
      setActionError("Não foi possível remover esta faixa da playlist.");
    }
  }

  function moveTrack(trackId: string, direction: -1 | 1) {
    const currentIndex = orderedIds.indexOf(trackId);
    const nextIndex = currentIndex + direction;
    if (currentIndex < 0 || nextIndex < 0 || nextIndex >= orderedIds.length) return;
    const nextIds = [...orderedIds];
    [nextIds[currentIndex], nextIds[nextIndex]] = [nextIds[nextIndex], nextIds[currentIndex]];
    void persistOrder(nextIds);
  }

  function handleDrop(targetId: string) {
    if (!draggedId || draggedId === targetId) return;
    const nextIds = [...orderedIds];
    const fromIndex = nextIds.indexOf(draggedId);
    const targetIndex = nextIds.indexOf(targetId);
    if (fromIndex < 0 || targetIndex < 0) return;
    nextIds.splice(fromIndex, 1);
    nextIds.splice(targetIndex, 0, draggedId);
    void persistOrder(nextIds);
    setDraggedId(null);
  }

  async function addSelectedTracks() {
    if (!playlist || selectedIds.length === 0) return;
    try {
      await addTracksToPlaylist(playlist.id, selectedIds);
      setSelectedIds([]);
      setTrackSearch("");
      setAddingTracks(false);
      setActionError(null);
    } catch {
      setActionError("Não foi possível adicionar as faixas selecionadas.");
    }
  }

  if (isLoadingLibrary && !playlist) return <div className="loading-state">Abrindo playlist…</div>;
  if (!playlist) {
    return (
      <div className="page-stack inner-page">
        <div className="playlist-not-found"><ListMusic size={31} /><h1>Playlist não encontrada<span>.</span></h1><p>Ela pode ter sido removida ou não está disponível neste navegador.</p><Link className="button button-secondary" href="/playlists"><ArrowLeft size={15} /> Voltar às playlists</Link></div>
      </div>
    );
  }

  return (
    <div className="page-stack inner-page playlist-detail-page">
      <Link href="/playlists" className="back-link"><ArrowLeft size={15} /> Todas as playlists</Link>

      <section className="playlist-detail-hero">
        <div className="playlist-detail-art"><PlaylistArtwork coverArt={playlist.coverArt} tracks={orderedTracks} seed={playlist.id} /></div>
        <div className="playlist-detail-copy">
          <h1>{playlist.name}</h1>
          <p className="playlist-detail-description">{playlist.description || "Uma coleção pessoal, criada e organizada por você."}</p>
          <div className="playlist-detail-meta"><span>{orderedTracks.length} {orderedTracks.length === 1 ? "faixa" : "faixas"}</span><i /> <span>{formatPlaylistDuration(duration)}</span><i /> <span>Atualizada {new Date(playlist.updatedAt).toLocaleDateString("pt-BR")}</span></div>
          <div className="playlist-detail-actions">
            <button className="button button-primary playlist-play-all" onClick={() => { if (orderedTracks[0]) playTrack(orderedTracks[0].id, orderedIds); }} disabled={orderedTracks.length === 0}><Play size={15} fill="currentColor" /> Tocar playlist</button>
            <button className="button button-secondary" onClick={() => setDialogOpen(true)}><Pencil size={14} /> Editar</button>
            <button className="button button-secondary playlist-delete-button" onClick={() => void handleDelete()}><Trash2 size={14} /> Excluir</button>
          </div>
        </div>
      </section>

      <div className="playlist-detail-toolbar">
        <div><p className="eyebrow small-eyebrow">ORDEM PERSONALIZADA</p><h2>Faixas desta playlist <span>{String(orderedTracks.length).padStart(2, "0")}</span></h2></div>
        <button className="button button-secondary" onClick={() => { setAddingTracks((value) => !value); setSelectedIds([]); }}><Plus size={15} /> Adicionar faixas</button>
      </div>

      {actionError ? <p className="playlist-inline-error" role="alert">{actionError}</p> : null}

      {addingTracks ? (
        <section className="playlist-add-panel">
          <div className="playlist-add-panel-head"><div><strong>Adicionar músicas da biblioteca</strong><span>Selecione uma ou mais faixas. Elas serão incluídas ao final da playlist.</span></div><button className="icon-button" onClick={() => setAddingTracks(false)} aria-label="Fechar seleção"><X size={17} /></button></div>
          <label className="playlist-add-search"><Search size={15} /><input value={trackSearch} onChange={(event) => setTrackSearch(event.target.value)} placeholder="Buscar por título, artista ou álbum" /></label>
          {filteredAvailableTracks.length > 0 ? (
            <div className="playlist-add-list">
              {filteredAvailableTracks.map((track) => {
                const checked = selectedIds.includes(track.id);
                return (
                  <button key={track.id} className={`playlist-add-track ${checked ? "selected" : ""}`} onClick={() => setSelectedIds((previous) => checked ? previous.filter((id) => id !== track.id) : [...previous, track.id])}>
                    <TrackArtwork track={track} className="playlist-add-art" />
                    <span className="playlist-add-track-copy"><strong>{track.title}</strong><small>{track.artist}</small></span>
                    <span className={`playlist-add-check ${checked ? "checked" : ""}`}>{checked ? <Check size={13} /> : <Plus size={13} />}</span>
                  </button>
                );
              })}
            </div>
          ) : <p className="playlist-add-empty">{availableTracks.length ? "Nenhuma música corresponde à busca." : "Todas as músicas da sua biblioteca já estão nesta playlist."}</p>}
          <div className="playlist-add-footer"><span>{selectedIds.length} selecionada(s)</span><button className="button button-primary" onClick={() => void addSelectedTracks()} disabled={selectedIds.length === 0}><Plus size={15} /> Adicionar selecionadas</button></div>
        </section>
      ) : null}

      {orderedTracks.length > 0 ? (
        <div className="playlist-track-list">
          <div className="playlist-track-list-head"><span># / FAIXA</span><span>ÁLBUM</span><span>TEMPO</span><span>ORGANIZAR</span></div>
          {orderedTracks.map((track, index) => {
            const active = currentTrack?.id === track.id;
            return (
              <div
                className={`playlist-track-row ${active ? "is-current" : ""} ${draggedId === track.id ? "is-dragging" : ""}`}
                key={track.id}
                draggable
                onDragStart={() => setDraggedId(track.id)}
                onDragOver={(event) => event.preventDefault()}
                onDrop={() => handleDrop(track.id)}
                onDragEnd={() => setDraggedId(null)}
              >
                <button className="playlist-track-play" onClick={() => active ? togglePlayback() : playTrack(track.id, orderedIds)} aria-label={active && isPlaying ? `Pausar ${track.title}` : `Tocar ${track.title}`}>
                  {active && isPlaying ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" />}
                  <span>{String(index + 1).padStart(2, "0")}</span>
                </button>
                <TrackArtwork track={track} className="playlist-track-art" />
                <div className="playlist-track-copy"><strong>{track.title}</strong><span>{track.artist}</span></div>
                <div className="playlist-track-album">{track.album || "Single"}</div>
                <div className="playlist-track-duration">{formatTime(track.duration)}</div>
                <div className="playlist-track-actions">
                  <button className="icon-button playlist-reorder-button" onClick={() => moveTrack(track.id, -1)} disabled={index === 0} title="Mover para cima" aria-label={`Mover ${track.title} para cima`}><ArrowUp size={14} /></button>
                  <button className="icon-button playlist-reorder-button" onClick={() => moveTrack(track.id, 1)} disabled={index === orderedTracks.length - 1} title="Mover para baixo" aria-label={`Mover ${track.title} para baixo`}><ArrowDown size={14} /></button>
                  <span className="playlist-drag-handle" title="Arraste para reordenar"><GripVertical size={15} /></span>
                  <button className="icon-button playlist-remove-track" onClick={() => void removeFromPlaylist(track.id)} title="Remover da playlist" aria-label={`Remover ${track.title} desta playlist`}><X size={15} /></button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="playlist-no-tracks"><div><Music2 size={25} /></div><h3>Esta playlist ainda está em silêncio.</h3><p>Adicione músicas da sua biblioteca para começar a construir essa sequência.</p><button className="button button-primary" onClick={() => setAddingTracks(true)} disabled={tracks.length === 0}><Plus size={15} /> Adicionar primeira faixa</button></div>
      )}

      {dialogOpen ? <PlaylistDialog initial={playlist} onClose={() => setDialogOpen(false)} onSave={saveChanges} /> : null}
    </div>
  );
}
