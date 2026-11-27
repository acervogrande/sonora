"use client";

import {
  Heart,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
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
import { TrackWaveform } from "@/components/player/TrackWaveform";
import { NowPlaying } from "@/components/player/NowPlaying";
import {
  useCallback,
  useState,
  type CSSProperties,
} from "react";

export function formatTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60);
  return `${minutes}:${String(remainingSeconds).padStart(2, "0")}`;
}

const EQUALIZER_BANDS = [
  { key: "bass", label: "BASS", frequency: "60 Hz" },
  { key: "lowMid", label: "LOW MID", frequency: "250 Hz" },
  { key: "mid", label: "MID", frequency: "1 kHz" },
  { key: "highMid", label: "HIGH MID", frequency: "4 kHz" },
  { key: "treble", label: "TREBLE", frequency: "10 kHz" },
] as const;

export function PlayerBar() {
  const {
    currentTrack, isPlaying, currentTime, duration, volume, isShuffle, repeatMode, equalizer,
    equalizerPreset,
    setEqualizerBand,
    applyEqualizerPreset,
    togglePlayback, playNext, playPrevious, seekTo, setPlayerVolume,
    toggleShuffle, cycleRepeatMode, toggleFavorite,
  } = usePlayer();

  const volumeStyle = { "--range-progress": `${volume * 100}%` } as CSSProperties;

  const [isEqualizerOpen, setIsEqualizerOpen] = useState(false);

  const [isNowPlayingOpen, setIsNowPlayingOpen] = useState(false);

  // Fecha a experiência expandida.
  const closeNowPlaying = useCallback(() => {
    setIsNowPlayingOpen(false);
    setIsEqualizerOpen(false);
  }, []);

  // Abre o equalizador existente a partir do Now Playing.
  const openEqualizerFromNowPlaying = useCallback(() => {
    setIsNowPlayingOpen(false);
    setIsEqualizerOpen(true);
  }, []);

  return (
    <>
      <footer className="player-bar" aria-label="Controles de reprodução">
        <div className="player-track">
          <button
            type="button"
            className="player-track-open"
            onClick={() => {
              if (currentTrack) {
                setIsNowPlayingOpen(true);
              }
            }}
            disabled={!currentTrack}
            aria-haspopup="dialog"
            aria-label={
              currentTrack
                ? `Abrir reprodução de ${currentTrack.title}`
                : "Nenhuma música em reprodução"
            }
            title="Abrir Now Playing"
          >
            <TrackArtwork
              track={currentTrack}
              className="player-cover"
            />

            <div className="player-track-copy">
              <strong title={currentTrack?.title}>
                {currentTrack?.title ?? "Escolha sua primeira faixa"}
              </strong>

              <span title={currentTrack?.artist}>
                {currentTrack?.artist ?? "Sua biblioteca começa aqui"}
              </span>
            </div>
          </button>
          {currentTrack ? <button className={`icon-button player-like ${currentTrack.isFavorite ? "is-favorite" : ""}`} onClick={() => void toggleFavorite(currentTrack.id)} aria-label={currentTrack.isFavorite ? "Remover dos favoritos" : "Adicionar aos favoritos"}><Heart size={17} fill={currentTrack.isFavorite ? "currentColor" : "none"} /></button> : null}
        </div>

        <div className="player-center">
          <div className="player-controls">
            <button className={`icon-button control-secondary ${isShuffle ? "control-active" : ""}`} onClick={toggleShuffle} aria-label="Alternar reprodução aleatória"><Shuffle size={16} /></button>
            <button className="icon-button control-main" onClick={playPrevious} aria-label="Faixa anterior"><SkipBack size={19} fill="currentColor" /></button>
            <button className="play-button" onClick={togglePlayback} aria-label={isPlaying ? "Pausar" : "Reproduzir"} disabled={!currentTrack}><span>{isPlaying ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}</span></button>
            <button className="icon-button control-main" onClick={playNext} aria-label="Próxima faixa"><SkipForward size={19} fill="currentColor" /></button>
            <button className={`icon-button control-secondary ${repeatMode !== "off" ? "control-active" : ""}`} onClick={cycleRepeatMode} aria-label={`Repetição: ${repeatMode}`}>{repeatMode === "one" ? <Repeat1 size={16} /> : <Repeat size={16} />}</button>
          </div>
          <div className="timeline-row">
            <span>{formatTime(currentTime)}</span>
            <TrackWaveform
              audio={currentTrack?.audio ?? null}
              currentTime={currentTime}
              duration={duration}
              onSeek={seekTo}
              disabled={!currentTrack || duration <= 0}
            />
            <span>{formatTime(duration)}</span>
          </div>
        </div>

        <div className="player-extras">
          <div className="equalizer-control">
            <button
              type="button"
              className={`icon-button equalizer-trigger ${isEqualizerOpen ? "control-active" : ""
                }`}
              onClick={() => setIsEqualizerOpen((open) => !open)}
              aria-label="Abrir equalizador"
              aria-expanded={isEqualizerOpen}
              aria-controls="sonora-equalizer-panel"
              title="Equalizador"
            >
              <SlidersHorizontal size={17} />
            </button>

            {isEqualizerOpen && (
              <section
                className="equalizer-panel"
                id="sonora-equalizer-panel"
                aria-label="Equalizador de áudio"
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    setIsEqualizerOpen(false);
                  }
                }}
              >
                <header className="equalizer-header">
                  <div>
                    <strong>Equalizador</strong>
                    <span>SONORA · AUDIO PROCESSING</span>
                  </div>

                  <button
                    type="button"
                    className="icon-button"
                    onClick={() => setIsEqualizerOpen(false)}
                    aria-label="Fechar equalizador"
                  >
                    <X size={16} />
                  </button>
                </header>

                <div className="equalizer-preset-row">
                  <label htmlFor="sonora-equalizer-preset">
                    PREDEFINIÇÃO
                  </label>

                  <select
                    id="sonora-equalizer-preset"
                    value={equalizerPreset}
                    onChange={(event) => {
                      const selected = event.target.value;

                      if (
                        selected === "flat" ||
                        selected === "bassBoost" ||
                        selected === "vocal" ||
                        selected === "rock" ||
                        selected === "electronic" ||
                        selected === "classical"
                      ) {
                        applyEqualizerPreset(selected);
                      }
                    }}
                  >
                    <option value="flat">Flat</option>
                    <option value="bassBoost">Bass Boost</option>
                    <option value="vocal">Vocal</option>
                    <option value="rock">Rock</option>
                    <option value="electronic">Electronic</option>
                    <option value="classical">Classical</option>
                    <option value="custom" disabled>Personalizado</option>
                  </select>
                </div>

                <div className="equalizer-scale">
                  <span>+12 dB</span>
                  <span>0 dB</span>
                  <span>-12 dB</span>
                </div>

                <div className="equalizer-bands">
                  {EQUALIZER_BANDS.map((band) => (
                    <div className="equalizer-band" key={band.key}>
                      <strong>{band.label}</strong>

                      <output>
                        {equalizer[band.key] > 0 ? "+" : ""}
                        {equalizer[band.key].toFixed(1)}
                      </output>

                      <input
                        type="range"
                        className="equalizer-slider"
                        min="-12"
                        max="12"
                        step="0.5"
                        value={equalizer[band.key]}
                        onChange={(event) => {
                          setEqualizerBand(
                            band.key,
                            Number(event.target.value),
                          );
                        }}
                        aria-label={`${band.label}, ${band.frequency}`}
                      />

                      <span>{band.frequency}</span>
                    </div>
                  ))}
                </div>

                <footer className="equalizer-footer">
                  <span>GAIN CONTROL</span>
                  <span>±12 dB</span>
                </footer>
              </section>
            )}
          </div>
          <div className="volume-control">
            {volume === 0 ? <VolumeX size={17} /> : volume < 0.5 ? <Volume1 size={17} /> : <Volume2 size={17} />}
            <input className="range-input volume-input" style={volumeStyle} type="range" min="0" max="1" step="0.01" value={volume} onChange={(event) => setPlayerVolume(Number(event.target.value))} aria-label="Volume" />
          </div>
          <span className="player-quality">SONORA · LOCAL</span>
        </div>
      </footer>

      {isNowPlayingOpen && currentTrack && (
        <NowPlaying
          onClose={closeNowPlaying}
          onOpenEqualizer={openEqualizerFromNowPlaying}
        />
      )}
    </>
  );
}
