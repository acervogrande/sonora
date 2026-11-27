"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowDownWideNarrow, Heart, Library, Search, SlidersHorizontal } from "lucide-react";
import { ImportMusicButton } from "@/components/player/ImportMusicButton";
import { TrackRow } from "@/components/music-cards/TrackRow";
import { usePlayer } from "@/features/playback/PlayerProvider";

type FilterMode = "all" | "favorites";

function LibraryContent() {
  const { tracks, isLoadingLibrary } = usePlayer();
  const searchParams = useSearchParams();
  const [filter, setFilter] = useState<FilterMode>("all");
  const [query, setQuery] = useState("");

  useEffect(() => {
    setFilter(searchParams.get("filter") === "favorites" ? "favorites" : "all");
  }, [searchParams]);

  const filteredTracks = useMemo(() => {
    return tracks.filter((track) => {
      const matchesFilter = filter === "all" || track.isFavorite;
      const text = `${track.title} ${track.artist} ${track.album} ${track.fileName}`.toLowerCase();
      return matchesFilter && text.includes(query.toLowerCase().trim());
    });
  }, [tracks, filter, query]);

  return (
    <div className="page-stack inner-page">
      <div className="page-title-row">
        <div><p className="eyebrow"></p><h1>Sua biblioteca<span></span></h1><p className="page-subtitle">Tudo o que você trouxe para o seu universo musical.</p></div>
        <ImportMusicButton label="Importar músicas" />
      </div>

      <div className="library-toolbar">
        <div className="filter-tabs" role="tablist" aria-label="Filtro da biblioteca">
          <button className={filter === "all" ? "filter-tab active" : "filter-tab"} onClick={() => setFilter("all")}><Library size={15} /> Todas <span>{tracks.length}</span></button>
          <button className={filter === "favorites" ? "filter-tab active" : "filter-tab"} onClick={() => setFilter("favorites")}><Heart size={15} /> Favoritas <span>{tracks.filter((track) => track.isFavorite).length}</span></button>
        </div>
        <label className="library-search"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Filtrar sua coleção" /><SlidersHorizontal size={15} /></label>
      </div>

      {isLoadingLibrary ? <div className="loading-state">Carregando sua coleção…</div> : filteredTracks.length > 0 ? (
        <div className="track-table library-track-table">
          <div className="track-table-head"><span>FAIXA</span><span>ÁLBUM / ORIGEM</span><span>DURAÇÃO</span><span /></div>
          {filteredTracks.map((track, index) => <TrackRow track={track} index={index} showDelete key={track.id} />)}
        </div>
      ) : (
        <div className="empty-library-card library-empty">
          <div className="empty-icon"><ArrowDownWideNarrow size={24} strokeWidth={1.5} /></div>
          <div className="empty-copy"><h3>{query ? "Nenhuma faixa encontrada." : filter === "favorites" ? "Suas favoritas aparecem aqui." : "Sua coleção ainda está vazia."}</h3><p>{query ? "Tente outro título, artista ou nome de arquivo." : filter === "favorites" ? "Marque uma música com o coração para guardá-la nesta seção." : "Adicione arquivos de áudio para começar a montar sua biblioteca."}</p></div>
          {filter === "all" && !query ? <ImportMusicButton compact label="Adicionar áudio" /> : null}
        </div>
      )}
      <p className="privacy-note"><span className="privacy-dot" /> Seus arquivos permanecem neste navegador. Limpar os dados do site pode apagar a biblioteca local.</p>
    </div>
  );
}

export default function LibraryPage() {
  return <Suspense fallback={<div className="loading-state">Carregando sua biblioteca…</div>}><LibraryContent /></Suspense>;
}
