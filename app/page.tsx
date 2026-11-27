"use client";

import Link from "next/link";
import { ArrowUpRight, Disc3, Headphones, Play, Plus, Sparkles, UploadCloud } from "lucide-react";
import { ImportMusicButton } from "@/components/player/ImportMusicButton";
import { TrackRow } from "@/components/music-cards/TrackRow";
import { TrackArtwork } from "@/components/music-cards/TrackArtwork";
import {
    AudioVisualizer,
    type VisualizerMode,
} from "@/components/visualizer/AudioVisualizer"; import { usePlayer } from "@/features/playback/PlayerProvider";
import { useState } from "react";

function formatTotalDuration(seconds: number) {
    if (!seconds) return "0 min";
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes} min`;
    return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

export default function HomePage() {
    const [visualizerMode, setVisualizerMode] =
        useState<VisualizerMode>("spectrum");
    const {
        tracks,
        analyser,
        isPlaying,
        currentTrack,
        isLoadingLibrary,
        playTrack,
    } = usePlayer();
    const totalDuration = tracks.reduce((total, track) => total + track.duration, 0);
    const artistCount = new Set(tracks.map((track) => track.artist.trim().toLowerCase()).filter(Boolean)).size;
    const featuredTrack = tracks[0] ?? null;

    return (
        <div className="page-stack home-page">
            <section className="profile-hero">
                <div className="profile-hero-art"><TrackArtwork track={featuredTrack} className="profile-backdrop" /></div>
                <div className="profile-hero-shade" />
                <div className="profile-hero-top"></div>
                <div className="profile-hero-content">
                    <div className="profile-eyebrow"></div>
                    <h1>Seu som<br /><span>Suas histórias.</span></h1>
                    <p>{tracks.length} {tracks.length === 1 ? "faixa na sua coleção" : "faixas na sua coleção"} <span>·</span> {artistCount} {artistCount === 1 ? "artista" : "artistas"}</p>
                    <div className="profile-hero-actions">
                        <button className="button button-accent profile-play" onClick={() => { if (tracks[0]) playTrack(tracks[0].id); }} disabled={tracks.length === 0}><Play size={15} fill="currentColor" /> Tocar coleção</button>
                        <ImportMusicButton label="Adicionar músicas" compact />
                    </div>
                </div>
                <div className="profile-hero-index"></div>
            </section>

            <nav className="profile-tabs" aria-label="Seções da biblioteca">
                <Link className="profile-tab active" href="/">Visão geral</Link>
                <Link className="profile-tab" href="/library">Faixas</Link>
                <Link className="profile-tab" href="/library?filter=favorites">Favoritas</Link>
                <Link className="profile-tab" href="/search">Buscar música</Link>
                <span className="profile-tab-meta"><Headphones size={14} /> {formatTotalDuration(totalDuration)} de música</span>
            </nav>

            {/* A onda sonora é parte da identidade do SONORA: permanece na home e reage ao áudio real. */}
            <section className="sound-panel" aria-label="Visualizador de áudio em tempo real">
                <div className="sound-panel-copy">
                    <div className="section-overline"><span className={`sound-status-dot ${isPlaying ? "is-live" : ""}`} /> SONORA / AUDIO ENGINE</div>
                    <h2>{currentTrack ? (isPlaying ? "O som está em movimento." : "A música está em pausa.") : "Toda música deixa um rastro."}</h2>
                    <p>
                        {currentTrack
                            ? `${currentTrack.title} — ${currentTrack.artist}`
                            : "Reproduza uma faixa e veja sua assinatura sonora ganhar forma em tempo real."}
                    </p>
                    <div className="sound-panel-foot">
                        <span>WEB AUDIO API</span><span className="sound-foot-divider" />
                        <span>{isPlaying ? "SIGNAL ACTIVE" : "AWAITING SIGNAL"}</span>
                    </div>
                </div>
                <div className="sound-visual-wrap">

                    <div
                        className="visualizer-mode-switch"
                        role="group"
                        aria-label="Modo de visualização sonora"
                    >
                        <button
                            type="button"
                            className="visualizer-mode-button"
                            aria-pressed={visualizerMode === "spectrum"}
                            onClick={() => setVisualizerMode("spectrum")}
                        >
                            SPECTRUM
                        </button>

                        <button
                            type="button"
                            className="visualizer-mode-button"
                            aria-pressed={visualizerMode === "waveform"}
                            onClick={() => setVisualizerMode("waveform")}
                        >
                            WAVEFORM
                        </button>

                        <button
                            type="button"
                            className="visualizer-mode-button"
                            aria-pressed={visualizerMode === "immersive"}
                            onClick={() => setVisualizerMode("immersive")}
                        >
                            IMMERSIVE
                        </button>
                    </div>

                    <AudioVisualizer
                        analyser={analyser}
                        active={isPlaying}
                        mode={visualizerMode}
                    />

                    <div className="visualizer-axis">
                        {visualizerMode === "spectrum" ? (
                            <>
                                <span>LOW</span>
                                <span>MID</span>
                                <span>HIGH</span>
                            </>
                        ) : visualizerMode === "waveform" ? (
                            <>
                                <span>AMPLITUDE</span>
                                <span>LIVE SIGNAL</span>
                                <span>TIME DOMAIN</span>
                            </>
                        ) : (
                            <>
                                <span>ENERGY FIELD</span>
                                <span>FREQUENCY MOTION</span>
                                <span>LIVE</span>
                            </>
                        )}
                    </div>

                </div>
                <div className="sound-panel-index">LIVE<span>/</span> 01</div>
            </section>

            <section className="section-block home-track-section">
                <div className="section-heading home-section-heading">
                    <div><p className="eyebrow small-eyebrow">A SUA COLEÇÃO, EM MOVIMENTO</p><h2>Adicionadas recentemente <span className="heading-count">{tracks.length.toString().padStart(2, "0")}</span></h2></div>
                    <Link href="/library" className="section-link">Ver biblioteca <ArrowUpRight size={15} /></Link>
                </div>

                {isLoadingLibrary ? (
                    <div className="loading-state">Preparando sua biblioteca…</div>
                ) : tracks.length > 0 ? (
                    <div className="track-table">
                        <div className="track-table-head"><span># / FAIXA</span><span>ÁLBUM</span><span>DURAÇÃO</span><span /></div>
                        {tracks.slice(0, 8).map((track, index) => <TrackRow track={track} index={index} key={track.id} />)}
                    </div>
                ) : (
                    <div className="empty-library-card">
                        <div className="empty-icon"><UploadCloud size={23} strokeWidth={1.5} /></div>
                        <div className="empty-copy"><h3>Sua primeira faixa começa aqui.</h3><p>Adicione músicas do computador para criar uma biblioteca particular. Seus arquivos permanecem neste navegador e não são enviados para um servidor.</p></div>
                        <ImportMusicButton compact label="Importar áudio" />
                    </div>
                )}
            </section>

            <section className="collection-insight-row">
                <div className="collection-insight"><span className="insight-icon"><Disc3 size={17} /></span><div><small>ARTISTAS NA COLEÇÃO</small><strong>{artistCount.toString().padStart(2, "0")}</strong></div></div>
                <div className="collection-insight"><span className="insight-icon"><Headphones size={17} /></span><div><small>TEMPO DE MÚSICA</small><strong>{formatTotalDuration(totalDuration)}</strong></div></div>
                <div className="collection-insight collection-insight-note"><span className="insight-icon"><Sparkles size={17} /></span><div><small>FEITO PARA VOCÊ</small><strong>Seu acervo, suas regras.</strong></div><Plus className="insight-plus" size={15} /></div>
            </section>
        </div>
    );
}
