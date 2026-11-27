
"use client";

import {
    useEffect,
    useRef,
    useState,
    type CSSProperties,
    type ChangeEvent,
} from "react";

import {
    Heart,
    Pause,
    Play,
    Repeat,
    Repeat1,
    Shuffle,
    FileText,
    FileUp,
    SkipBack,
    SkipForward,
    SlidersHorizontal,
    Volume1,
    Volume2,
    VolumeX,
    X,
} from "lucide-react";

import { usePlayer } from "@/features/playback/PlayerProvider";

import { TrackArtwork } from "@/components/music-cards/TrackArtwork";
import { CoverAtmosphere } from "@/components/player/CoverAtmosphere";
import { LyricsStudio } from "@/components/player/LyricsStudio";
import { TrackLyrics } from "@/components/player/TrackLyrics";

import {
    AudioVisualizer,
    type VisualizerMode,
} from "@/components/visualizer/AudioVisualizer";

import {
    parseLrc,
    parseLrcMetadata,
} from "@/lib/audio/lrc";

// ==========================================
// TYPES
// ==========================================

type NowPlayingProps = {
    onClose: () => void;
    onOpenEqualizer: () => void;
};

type LyricsMetadataSuggestion = {
    trackId: string;
    title?: string;
    artist?: string;
    album?: string;
};

// ==========================================
// VISUALIZER OPTIONS
// ==========================================

const VISUALIZER_OPTIONS: {
    value: VisualizerMode;
    label: string;
}[] = [
    { value: "spectrum", label: "SPECTRUM" },
    { value: "waveform", label: "WAVEFORM" },
    { value: "immersive", label: "IMMERSIVE" },
];

// ==========================================
// TIME FORMATTER
// ==========================================

function formatNowPlayingTime(seconds: number) {
    if (!Number.isFinite(seconds) || seconds < 0) {
        return "0:00";
    }

    const minutes = Math.floor(seconds / 60);
    const remaining = Math.floor(seconds % 60);

    return `${minutes}:${String(remaining).padStart(2, "0")}`;
}

// ==========================================
// NOW PLAYING
// ==========================================

export function NowPlaying({
    onClose,
    onOpenEqualizer,
}: NowPlayingProps) {
    const {
        currentTrack,
        isPlaying,
        currentTime,
        duration,
        volume,
        analyser,
        isShuffle,
        repeatMode,
        togglePlayback,
        playNext,
        playPrevious,
        seekTo,
        setPlayerVolume,
        toggleShuffle,
        cycleRepeatMode,
        toggleFavorite,
        updateLyrics,
        updateMetadata,
    } = usePlayer();

    // ==========================================
    // VISUAL ENGINE
    // ==========================================

    const [visualizerMode, setVisualizerMode] =
        useState<VisualizerMode>("immersive");

    // ==========================================
    // LYRICS EXPERIENCE
    // ==========================================

    const [contentMode, setContentMode] =
        useState<"visual" | "lyrics">("visual");

    const [isImportingLyrics, setIsImportingLyrics] =
        useState(false);

    const [lyricsFeedback, setLyricsFeedback] =
        useState<{
            type: "success" | "error";
            message: string;
        } | null>(null);

    const [isLyricsStudioOpen, setIsLyricsStudioOpen] =
        useState(false);

    const [lyricsMetadataSuggestion, setLyricsMetadataSuggestion] =
        useState<LyricsMetadataSuggestion | null>(null);

    // ==========================================
    // REFERENCES
    // ==========================================

    const lyricsInputRef = useRef<HTMLInputElement>(null);

    const closeButtonRef = useRef<HTMLButtonElement>(null);

    // ==========================================
    // PLAYBACK VALUES
    // ==========================================

    const safeDuration =
        Number.isFinite(duration) && duration > 0
            ? duration
            : 0;

    const progress =
        safeDuration > 0
            ? Math.min(100, (currentTime / safeDuration) * 100)
            : 0;

    const seekStyle = {
        "--range-progress": `${progress}%`,
    } as CSSProperties;

    const volumeStyle = {
        "--range-progress": `${volume * 100}%`,
    } as CSSProperties;

    // ==========================================
    // IMPORT LYRICS
    // ==========================================

    const handleLyricsImport = async (
        event: ChangeEvent<HTMLInputElement>,
    ) => {
        const input = event.currentTarget;
        const file = input.files?.[0];

        // Permite selecionar novamente o mesmo arquivo.
        input.value = "";

        if (!file || !currentTrack) {
            return;
        }

        // Guarda o ID da música selecionada no início.
        const targetTrackId = currentTrack.id;

        // Aceita .LRC, .TXT e .LRC.TXT.
        if (!/\.(?:lrc|txt)$/i.test(file.name)) {
            setLyricsFeedback({
                type: "error",
                message: "Selecione um arquivo .LRC ou .TXT.",
            });

            return;
        }

        // Limite de segurança para arquivos de texto.
        if (file.size > 1024 * 1024) {
            setLyricsFeedback({
                type: "error",
                message: "O arquivo ultrapassa o limite de 1 MB.",
            });

            return;
        }

        setIsImportingLyrics(true);
        setLyricsFeedback(null);

        try {
            const lyrics = (await file.text()).replace(/^\uFEFF/, "");

            // Tenta interpretar os versos sincronizados.
            const parsedLines = parseLrc(lyrics);

            // Identifica versos sem timestamps.
            const plainLines = lyrics
                .split(/\r?\n/)
                .filter((line) => {
                    const trimmed = line.trim();

                    if (!trimmed) {
                        return false;
                    }

                    // Ignora cabeçalhos de metadados LRC.
                    if (/^\[[a-z]+:.*\]$/i.test(trimmed)) {
                        return false;
                    }

                    // Ignora versos que já possuem timestamps.
                    if (
                        /\[\d{1,3}:[0-5]?\d(?:[.:]\d{1,3})?\]/.test(trimmed)
                    ) {
                        return false;
                    }

                    return true;
                });

            // Impede importar arquivos vazios.
            if (parsedLines.length === 0 && plainLines.length === 0) {
                throw new Error(
                    "Não encontrei letras ou versos válidos no arquivo.",
                );
            }

            // Extrai metadados do arquivo LRC.
            const metadata = parseLrcMetadata(lyrics);

            // Salva as letras na música correta.
            await updateLyrics(targetTrackId, lyrics, 0);

            // Abre automaticamente o modo de letras.
            setContentMode("lyrics");

            // Guarda sugestões de metadados sem aplicá-las automaticamente.
            if (
                metadata.title ||
                metadata.artist ||
                metadata.album
            ) {
                setLyricsMetadataSuggestion({
                    trackId: targetTrackId,
                    title: metadata.title,
                    artist: metadata.artist,
                    album: metadata.album,
                });
            } else {
                setLyricsMetadataSuggestion(null);
            }

            // Feedback específico para cada formato.
            setLyricsFeedback({
                type: "success",
                message:
                    parsedLines.length > 0
                        ? `${parsedLines.length} linhas sincronizadas com sucesso.`
                        : `${plainLines.length} versos importados. Use o Lyrics Studio para sincronizá-los.`,
            });

        } catch (error) {
            setLyricsFeedback({
                type: "error",
                message:
                    error instanceof Error
                        ? error.message
                        : "Não foi possível importar as letras.",
            });

        } finally {
            setIsImportingLyrics(false);
        }
    };

    // ==========================================
    // APPLY LRC METADATA
    // ==========================================

    const handleApplyLyricsMetadata = async () => {
        const suggestion = lyricsMetadataSuggestion;
        const track = currentTrack;

        if (
            !suggestion ||
            !track ||
            suggestion.trackId !== track.id
        ) {
            return;
        }

        try {
            await updateMetadata(track.id, {
                title: suggestion.title || track.title,
                artist: suggestion.artist || track.artist,
                album: suggestion.album || track.album,
            });

            setLyricsMetadataSuggestion(null);

            setLyricsFeedback({
                type: "success",
                message: "Metadados do arquivo LRC aplicados à música.",
            });

        } catch (error) {
            setLyricsFeedback({
                type: "error",
                message:
                    error instanceof Error
                        ? error.message
                        : "Não foi possível aplicar os metadados.",
            });
        }
    };

    // ==========================================
    // LYRICS STUDIO - SAVE
    // ==========================================

    const handleStudioSave = async (
        lyrics: string,
        offsetMs: number,
    ) => {
        const track = currentTrack;

        if (!track) {
            return;
        }

        await updateLyrics(
            track.id,
            lyrics,
            offsetMs,
        );

        setLyricsFeedback({
            type: "success",
            message: "Letras e sincronização salvas na biblioteca.",
        });
    };

    // ==========================================
    // LYRICS STUDIO - REMOVE
    // ==========================================

    const handleStudioRemove = async () => {
        const track = currentTrack;

        if (!track) {
            return;
        }

        await updateLyrics(track.id, "", 0);

        setLyricsMetadataSuggestion(null);
        setIsLyricsStudioOpen(false);

        setLyricsFeedback({
            type: "success",
            message: "Letras removidas desta música.",
        });
    };

    // ==========================================
    // RESET WHEN TRACK CHANGES
    // ==========================================

    useEffect(() => {
        setLyricsFeedback(null);
        setLyricsMetadataSuggestion(null);
        setIsLyricsStudioOpen(false);
    }, [currentTrack?.id]);

    // ==========================================
    // OVERLAY CONTROLS
    // ==========================================

    useEffect(() => {
        const previousOverflow = document.body.style.overflow;

        document.body.style.overflow = "hidden";

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                if (isLyricsStudioOpen) {
                    setIsLyricsStudioOpen(false);
                } else {
                    onClose();
                }
            }
        };

        window.addEventListener("keydown", handleKeyDown);

        closeButtonRef.current?.focus();

        return () => {
            document.body.style.overflow = previousOverflow;

            window.removeEventListener("keydown", handleKeyDown);
        };
    }, [onClose, isLyricsStudioOpen]);

    // ==========================================
    // EMPTY PLAYER STATE
    // ==========================================

    if (!currentTrack) {
        return null;
    }

    // ==========================================
    // RENDER
    // ==========================================

    return (
        <div
            className="now-playing-overlay"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) {
                    onClose();
                }
            }}
        >

            {/* ======================================
                ATMOSPHERIC BACKGROUND
            ====================================== */}

            <CoverAtmosphere track={currentTrack} />

            <section
                className="now-playing-dialog"
                role="dialog"
                aria-modal="true"
                aria-labelledby="now-playing-title"
            >

                {/* ======================================
                    HEADER
                ====================================== */}

                <header className="now-playing-header">

                    <div className="now-playing-brand">

                        <span className="now-playing-brand-mark">
                            <span />
                            <span />
                            <span />
                            <span />
                        </span>

                        <div>
                            <strong>SONORA</strong>
                            <span> / NOW PLAYING</span>
                        </div>

                    </div>

                    <div className="now-playing-header-actions">

                        <span className="now-playing-live-label">
                            <i className={isPlaying ? "is-live" : ""} />
                            {isPlaying ? "PLAYING" : "PAUSED"}
                        </span>

                        <button
                            ref={closeButtonRef}
                            type="button"
                            className="now-playing-close"
                            onClick={onClose}
                            aria-label="Fechar reprodução expandida"
                            title="Fechar"
                        >
                            <X size={19} />
                        </button>

                    </div>

                </header>

                {/* ======================================
                    MAIN CONTENT
                ====================================== */}

                <main className="now-playing-main">

                    {/* ====================================
                        ARTWORK COLUMN
                    ==================================== */}

                    <div className="now-playing-art-column">

                        {/* COVER ART */}

                        <div className="now-playing-cover-frame">

                            <TrackArtwork
                                track={currentTrack}
                                className="now-playing-artwork"
                            />

                            <div className="now-playing-cover-reflection" />

                        </div>

                        {/* ==================================
                            VISUAL ENGINE / LYRICS
                        ================================== */}

                        <div className="now-playing-visual-area">

                            {/* CONTENT TABS */}

                            <div
                                className="now-playing-content-tabs"
                                role="group"
                                aria-label="Experiência de reprodução"
                            >

                                <button
                                    type="button"
                                    className={
                                        contentMode === "visual"
                                            ? "is-selected"
                                            : ""
                                    }
                                    aria-pressed={contentMode === "visual"}
                                    onClick={() => setContentMode("visual")}
                                >
                                    VISUAL ENGINE
                                </button>

                                <button
                                    type="button"
                                    className={
                                        contentMode === "lyrics"
                                            ? "is-selected"
                                            : ""
                                    }
                                    aria-pressed={contentMode === "lyrics"}
                                    onClick={() => setContentMode("lyrics")}
                                >
                                    LYRICS

                                    {currentTrack.lyrics && (
                                        <span className="lyrics-available-dot" />
                                    )}
                                </button>

                            </div>

                            {/* ==================================
                                VISUAL MODE
                            ================================== */}

                            {contentMode === "visual" ? (

                                <>

                                    <div className="now-playing-visual-heading">

                                        <span>SONORA AUDIO ENGINE</span>

                                        <span>
                                            {isPlaying ? "LIVE SIGNAL" : "STANDBY"}
                                        </span>

                                    </div>

                                    <div className="now-playing-visualizer">

                                        <AudioVisualizer
                                            analyser={analyser}
                                            active={isPlaying}
                                            mode={visualizerMode}
                                        />

                                    </div>

                                    <div
                                        className="now-playing-visual-modes"
                                        role="group"
                                        aria-label="Modo de visualização"
                                    >

                                        {VISUALIZER_OPTIONS.map((option) => (

                                            <button
                                                key={option.value}
                                                type="button"
                                                className={
                                                    visualizerMode === option.value
                                                        ? "is-selected"
                                                        : ""
                                                }
                                                aria-pressed={
                                                    visualizerMode === option.value
                                                }
                                                onClick={() =>
                                                    setVisualizerMode(option.value)
                                                }
                                            >
                                                {option.label}
                                            </button>

                                        ))}

                                    </div>

                                </>

                            ) : (

                                /* ==================================
                                    LYRICS MODE
                                ================================== */

                                <section
                                    className="now-playing-lyrics-section"
                                    aria-label="Letras sincronizadas"
                                >

                                    {/* LYRICS HEADER */}

                                    <div className="now-playing-lyrics-heading">

                                        <div>

                                            <span>LYRICS / SYNC</span>

                                            <small>
                                                {currentTrack.lyrics
                                                    ? "SINCRONIZAÇÃO AUTOMÁTICA"
                                                    : "LETRAS AINDA NÃO IMPORTADAS"}
                                            </small>

                                        </div>

                                        <div className="now-playing-lyrics-actions">

                                            <button
                                                type="button"
                                                className="now-playing-lyrics-studio"
                                                onClick={() =>
                                                    setIsLyricsStudioOpen(true)
                                                }
                                            >
                                                <FileText size={13} />
                                                LYRICS STUDIO
                                            </button>

                                            <button
                                                type="button"
                                                className="now-playing-lyrics-import"
                                                onClick={() =>
                                                    lyricsInputRef.current?.click()
                                                }
                                                disabled={isImportingLyrics}
                                            >
                                                <FileUp size={14} />

                                                {isImportingLyrics
                                                    ? "IMPORTANDO..."
                                                    : currentTrack.lyrics
                                                        ? "SUBSTITUIR"
                                                        : "IMPORTAR LRC"}

                                            </button>

                                        </div>

                                    </div>

                                    {/* LYRICS DISPLAY */}

                                    <div className="now-playing-lyrics-panel">

                                        {currentTrack.lyrics ? (

                                            <TrackLyrics
                                                lyrics={currentTrack.lyrics}
                                                currentTime={currentTime}
                                                onSeek={seekTo}
                                                offsetMs={
                                                    currentTrack.lyricsOffsetMs ?? 0
                                                }
                                            />

                                        ) : (

                                            <div className="now-playing-lyrics-empty">

                                                <FileText
                                                    size={28}
                                                    strokeWidth={1.4}
                                                />

                                                <strong>
                                                    Nenhuma letra disponível.
                                                </strong>

                                                <p>
                                                    Importe um arquivo LRC ou TXT para
                                                    acompanhar e sincronizar cada verso
                                                    durante a reprodução.
                                                </p>

                                                <span>
                                                    FORMATOS SUPORTADOS · LRC / TXT
                                                </span>

                                            </div>

                                        )}

                                    </div>

                                    {/* IMPORT / SAVE FEEDBACK */}

                                    {lyricsFeedback && (

                                        <p
                                            className={`now-playing-lyrics-feedback is-${lyricsFeedback.type}`}
                                            role="status"
                                        >
                                            {lyricsFeedback.message}
                                        </p>

                                    )}

                                    {/* ==================================
                                        LRC METADATA SUGGESTION
                                    ================================== */}

                                    {lyricsMetadataSuggestion &&
                                        lyricsMetadataSuggestion.trackId === currentTrack.id && (

                                            <div className="lyrics-metadata-suggestion">

                                                <div className="lyrics-metadata-copy">

                                                    <strong>
                                                        METADADOS ENCONTRADOS NO LRC
                                                    </strong>

                                                    {lyricsMetadataSuggestion.title && (
                                                        <span>
                                                            Título: {lyricsMetadataSuggestion.title}
                                                        </span>
                                                    )}

                                                    {lyricsMetadataSuggestion.artist && (
                                                        <span>
                                                            Artista: {lyricsMetadataSuggestion.artist}
                                                        </span>
                                                    )}

                                                    {lyricsMetadataSuggestion.album && (
                                                        <span>
                                                            Álbum: {lyricsMetadataSuggestion.album}
                                                        </span>
                                                    )}

                                                </div>

                                                <div className="lyrics-metadata-actions">

                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            void handleApplyLyricsMetadata()
                                                        }
                                                    >
                                                        APLICAR METADADOS
                                                    </button>

                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setLyricsMetadataSuggestion(null)
                                                        }
                                                    >
                                                        IGNORAR
                                                    </button>

                                                </div>

                                            </div>

                                        )}

                                </section>

                            )}

                            {/* ==================================
                                HIDDEN LYRICS FILE INPUT
                            ================================== */}

                            <input
                                ref={lyricsInputRef}
                                type="file"
                                accept=".lrc,.txt"
                                hidden
                                onChange={handleLyricsImport}
                            />

                        </div>

                    </div>

                    {/* ======================================
                        TRACK INFORMATION COLUMN
                    ====================================== */}

                    <div className="now-playing-info">

                        {/* TRACK EYEBROW */}

                        <div className="now-playing-eyebrow">
                            <span className="now-playing-eyebrow-line" />
                            CURRENTLY LISTENING
                        </div>

                        {/* TRACK INFORMATION */}

                        <div className="now-playing-track-heading">

                            <div>

                                <h1 id="now-playing-title">
                                    {currentTrack.title}
                                </h1>

                                <p className="now-playing-artist">
                                    {currentTrack.artist}
                                </p>

                            </div>

                            <button
                                type="button"
                                className={`now-playing-favorite ${
                                    currentTrack.isFavorite ? "is-favorite" : ""
                                }`}
                                onClick={() =>
                                    void toggleFavorite(currentTrack.id)
                                }
                                aria-label={
                                    currentTrack.isFavorite
                                        ? "Remover dos favoritos"
                                        : "Adicionar aos favoritos"
                                }
                                title="Favoritar música"
                            >

                                <Heart
                                    size={21}
                                    fill={
                                        currentTrack.isFavorite
                                            ? "currentColor"
                                            : "none"
                                    }
                                />

                            </button>

                        </div>

                        {/* TRACK METADATA */}

                        <div className="now-playing-metadata">

                            <span>ALBUM</span>

                            <strong>
                                {currentTrack.album || "Álbum não identificado"}
                            </strong>

                            {currentTrack.year && (
                                <>
                                    <span>YEAR</span>
                                    <strong>{currentTrack.year}</strong>
                                </>
                            )}

                        </div>

                        <div className="now-playing-divider" />

                        {/* ==================================
                            PLAYBACK CONTROLS
                        ================================== */}

                        <div className="now-playing-controls">

                            {/* SHUFFLE */}

                            <button
                                type="button"
                                className={`now-playing-control-secondary ${
                                    isShuffle ? "is-active" : ""
                                }`}
                                onClick={toggleShuffle}
                                aria-label="Alternar reprodução aleatória"
                                title="Aleatório"
                            >
                                <Shuffle size={19} />
                            </button>

                            {/* PREVIOUS */}

                            <button
                                type="button"
                                className="now-playing-control-main"
                                onClick={playPrevious}
                                aria-label="Faixa anterior"
                                title="Anterior"
                            >
                                <SkipBack size={24} fill="currentColor" />
                            </button>

                            {/* PLAY / PAUSE */}

                            <button
                                type="button"
                                className="now-playing-play"
                                onClick={togglePlayback}
                                aria-label={isPlaying ? "Pausar" : "Reproduzir"}
                                title={isPlaying ? "Pausar" : "Reproduzir"}
                            >

                                {isPlaying ? (
                                    <Pause size={26} fill="currentColor" />
                                ) : (
                                    <Play size={26} fill="currentColor" />
                                )}

                            </button>

                            {/* NEXT */}

                            <button
                                type="button"
                                className="now-playing-control-main"
                                onClick={playNext}
                                aria-label="Próxima faixa"
                                title="Próxima"
                            >
                                <SkipForward size={24} fill="currentColor" />
                            </button>

                            {/* REPEAT */}

                            <button
                                type="button"
                                className={`now-playing-control-secondary ${
                                    repeatMode !== "off" ? "is-active" : ""
                                }`}
                                onClick={cycleRepeatMode}
                                aria-label={`Repetição: ${repeatMode}`}
                                title={`Repetição: ${repeatMode}`}
                            >

                                {repeatMode === "one" ? (
                                    <Repeat1 size={19} />
                                ) : (
                                    <Repeat size={19} />
                                )}

                            </button>

                        </div>

                        {/* ==================================
                            TIMELINE
                        ================================== */}

                        <div className="now-playing-timeline">

                            <div className="now-playing-time-labels">

                                <span>
                                    {formatNowPlayingTime(currentTime)}
                                </span>

                                <span>
                                    {formatNowPlayingTime(duration)}
                                </span>

                            </div>

                            <input
                                type="range"
                                className="range-input now-playing-seek"
                                style={seekStyle}
                                min="0"
                                max={safeDuration || 0}
                                step="0.1"
                                value={Math.min(currentTime, safeDuration)}
                                onChange={(event) =>
                                    seekTo(Number(event.target.value))
                                }
                                disabled={safeDuration <= 0}
                                aria-label="Posição da música"
                            />

                        </div>

                        <div className="now-playing-divider" />

                        {/* ==================================
                            VOLUME AND EQUALIZER
                        ================================== */}

                        <div className="now-playing-audio-actions">

                            <div className="now-playing-volume">

                                {volume === 0 ? (
                                    <VolumeX size={17} />
                                ) : volume < 0.5 ? (
                                    <Volume1 size={17} />
                                ) : (
                                    <Volume2 size={17} />
                                )}

                                <input
                                    type="range"
                                    className="range-input now-playing-volume-input"
                                    style={volumeStyle}
                                    min="0"
                                    max="1"
                                    step="0.01"
                                    value={volume}
                                    onChange={(event) =>
                                        setPlayerVolume(Number(event.target.value))
                                    }
                                    aria-label="Volume"
                                />

                            </div>

                            <button
                                type="button"
                                className="now-playing-equalizer-button"
                                onClick={onOpenEqualizer}
                            >
                                <SlidersHorizontal size={16} />
                                EQUALIZADOR
                            </button>

                        </div>

                        {/* ==================================
                            FOOTER
                        ================================== */}

                        <div className="now-playing-footer-label">

                            <span>SONORA · LOCAL PLAYER</span>

                            <span>HIGH FIDELITY EXPERIENCE</span>

                        </div>

                    </div>

                </main>

                {/* ======================================
                    LYRICS STUDIO
                ====================================== */}

                {isLyricsStudioOpen && (
                    <LyricsStudio
                        key={currentTrack.id}
                        lyrics={currentTrack.lyrics ?? ""}
                        offsetMs={currentTrack.lyricsOffsetMs ?? 0}
                        currentTime={currentTime}
                        onSave={handleStudioSave}
                        onRemove={handleStudioRemove}
                        onClose={() => setIsLyricsStudioOpen(false)}
                    />
                )}

            </section>

        </div>
    );
}
