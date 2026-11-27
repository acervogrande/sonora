"use client";

import { Suspense, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { Search, Sparkles } from "lucide-react";
import { TrackRow } from "@/components/music-cards/TrackRow";
import { usePlayer } from "@/features/playback/PlayerProvider";

function SearchContent() {
  const { tracks } = usePlayer();
  const searchParams = useSearchParams();
  const query = searchParams.get("q") ?? "";

  const results = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return [];
    return tracks.filter((track) => `${track.title} ${track.artist} ${track.album} ${track.fileName}`.toLowerCase().includes(normalized));
  }, [tracks, query]);

  return (
    <div className="page-stack inner-page search-page">
      <div className="page-title-row">
        <div><p className="eyebrow"><span className="eyebrow-line" /> FIND YOUR FREQUENCY</p><h1>Busca musical<span>.</span></h1><p className="page-subtitle">Encontre uma faixa, artista ou álbum dentro da sua coleção.</p></div>
      </div>
      <div className="search-hero-box"><div className="search-hero-icon"><Search size={22} /></div><div><h2>O que você quer ouvir?</h2><p>Use a busca no topo para encontrar músicas da sua biblioteca local.</p></div><Sparkles className="search-sparkle" size={22} /></div>
      {query ? <section className="section-block search-results"><div className="section-heading"><div><p className="eyebrow small-eyebrow">RESULTADOS PARA</p><h2>“{query}” <span className="result-count">{results.length}</span></h2></div></div>{results.length > 0 ? <div className="track-table"><div className="track-table-head"><span>FAIXA</span><span>ÁLBUM / ORIGEM</span><span>DURAÇÃO</span><span /></div>{results.map((track, index) => <TrackRow track={track} index={index} key={track.id} />)}</div> : <div className="search-no-results">Nenhuma correspondência na sua biblioteca. A busca inteligente entre catálogos externos poderá ser adicionada em uma próxima etapa.</div>}</section> : <div className="search-hint"><span className="hint-line" /> A busca atual consulta sua própria biblioteca. A descoberta por clima, gênero e semelhança sonora será um módulo separado.</div>}
    </div>
  );
}

export default function SearchPage() {
  return <Suspense fallback={<div className="loading-state">Preparando a busca…</div>}><SearchContent /></Suspense>;
}
