"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowUpRight, Clock3, Disc3, ListMusic, Pencil, Plus } from "lucide-react";
import { PlaylistArtwork } from "@/components/playlists/PlaylistArtwork";
import { PlaylistDialog, type PlaylistFormValues } from "@/components/playlists/PlaylistDialog";
import { usePlayer } from "@/features/playback/PlayerProvider";
import type { MusicTrack } from "@/types/music";

function formatDuration(seconds: number) {
  if (!seconds) return "sem duração calculada";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

export default function PlaylistsPage() {
  const router = useRouter();
  const { playlists, tracks, isLoadingLibrary, createPlaylist, updatePlaylist } = usePlayer();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const editingPlaylist = playlists.find((playlist) => playlist.id === editingId) ?? null;

  const playlistStats = useMemo(() => {
    return playlists.reduce((total, playlist) => {
      const included = playlist.trackIds.map((id) => tracks.find((track) => track.id === id)).filter(Boolean);
      return {
        tracks: total.tracks + included.length,
        duration: total.duration + included.reduce((sum, track) => sum + (track?.duration ?? 0), 0),
      };
    }, { tracks: 0, duration: 0 });
  }, [playlists, tracks]);

  async function savePlaylist(values: PlaylistFormValues) {
    if (editingPlaylist) {
      await updatePlaylist(editingPlaylist.id, values);
    } else {
      const playlist = await createPlaylist(values.name, values.description, values.coverArt);
      router.push(`/playlists/${playlist.id}`);
    }
  }

  return (
    <div className="page-stack inner-page playlists-page">
      <div className="page-title-row playlists-title-row">
        <div>
          <p className="eyebrow"><span className="eyebrow-line" /> COLLECTION / 02</p>
          <h1>Suas playlists<span>.</span></h1>
          <p className="page-subtitle">Coleções feitas por você, para cada momento e estado de espírito.</p>
        </div>
        <button className="button button-primary" onClick={() => { setEditingId(null); setDialogOpen(true); }}><Plus size={16} /> Nova playlist</button>
      </div>

      <section className="playlist-overview-strip">
        <div><span className="playlist-overview-icon"><ListMusic size={17} /></span><div><small>COLEÇÕES CRIADAS</small><strong>{String(playlists.length).padStart(2, "0")}</strong></div></div>
        <div><span className="playlist-overview-icon"><Disc3 size={17} /></span><div><small>FAIXAS ORGANIZADAS</small><strong>{String(playlistStats.tracks).padStart(2, "0")}</strong></div></div>
        <div><span className="playlist-overview-icon"><Clock3 size={17} /></span><div><small>TEMPO EM PLAYLISTS</small><strong>{formatDuration(playlistStats.duration)}</strong></div></div>
      </section>

      <section className="section-block playlists-grid-section">
        <div className="section-heading">
          <div><p className="eyebrow small-eyebrow">ORGANIZE DO SEU JEITO</p><h2>Biblioteca de playlists <span className="heading-count">{playlists.length.toString().padStart(2, "0")}</span></h2></div>
        </div>

        {isLoadingLibrary ? <div className="loading-state">Carregando suas playlists…</div> : playlists.length > 0 ? (
          <div className="playlists-grid">
            {playlists.map((playlist) => {
              const playlistTracks = playlist.trackIds.map((id) => tracks.find((track) => track.id === id)).filter((track): track is MusicTrack => Boolean(track));
              const duration = playlistTracks.reduce((sum, track) => sum + track.duration, 0);
              return (
                <article className="playlist-card" key={playlist.id}>
                  <Link href={`/playlists/${playlist.id}`} className="playlist-card-main">
                    <div className="playlist-card-art-wrap">
                      <PlaylistArtwork coverArt={playlist.coverArt} tracks={playlistTracks} seed={playlist.id} />
                      <span className="playlist-card-play"><ArrowUpRight size={17} /></span>
                    </div>
                    <div className="playlist-card-copy">
                      <h3 title={playlist.name}>{playlist.name}</h3>
                      <p>{playlist.description || "Uma coleção pessoal do SONORA."}</p>
                      <span>{playlistTracks.length} {playlistTracks.length === 1 ? "faixa" : "faixas"}<i />{formatDuration(duration)}</span>
                    </div>
                  </Link>
                  <button className="playlist-card-edit" onClick={() => { setEditingId(playlist.id); setDialogOpen(true); }} aria-label={`Editar ${playlist.name}`} title="Editar playlist"><Pencil size={14} /></button>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="playlist-empty-state">
            <div className="playlist-empty-art"><ListMusic size={30} strokeWidth={1.3} /></div>
            <p className="eyebrow small-eyebrow">SEU PRÓXIMO CAPÍTULO COMEÇA AQUI</p>
            <h3>Crie uma playlist com a sua identidade.</h3>
            <p>Separe trilhas para momentos específicos, reúna descobertas ou organize seus álbuns favoritos. A ordem é sua — e a música continua na sua biblioteca.</p>
            <button className="button button-primary" onClick={() => { setEditingId(null); setDialogOpen(true); }}><Plus size={16} /> Criar primeira playlist</button>
          </div>
        )}
      </section>

      {dialogOpen ? <PlaylistDialog initial={editingPlaylist} onClose={() => setDialogOpen(false)} onSave={savePlaylist} /> : null}
    </div>
  );
}
