"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type {
  MusicPlaylist,
  MusicPlaylistUpdate,
  MusicTrack,
  MusicTrackMetadata,
  RepeatMode,
} from "@/types/music";
import {
  createTracksFromFiles,
  deletePlaylistFromDatabase,
  deleteTrackFromDatabase,
  getAllPlaylists,
  getAllTracks,
  insertPlaylist,
  saveTracks,
  updatePlaylistInDatabase,
  updateTrackFavorite,
  updateTrackMetadata,
  updateTrackLyrics,
} from "@/lib/audio/library-db";

type EqualizerBand =
  | "bass"
  | "lowMid"
  | "mid"
  | "highMid"
  | "treble";

type EqualizerPreset =
  | "flat"
  | "bassBoost"
  | "vocal"
  | "rock"
  | "electronic"
  | "classical"
  | "custom";

type EqualizerValues = Record<EqualizerBand, number>;

const DEFAULT_EQUALIZER: EqualizerValues = {
  bass: 0,
  lowMid: 0,
  mid: 0,
  highMid: 0,
  treble: 0,
};

const EQUALIZER_PRESETS: Record<
  Exclude<EqualizerPreset, "custom">,
  EqualizerValues
> = {
  flat: {
    bass: 0,
    lowMid: 0,
    mid: 0,
    highMid: 0,
    treble: 0,
  },

  bassBoost: {
    bass: 6,
    lowMid: 4,
    mid: 0,
    highMid: -1,
    treble: 2,
  },

  vocal: {
    bass: -2,
    lowMid: 1,
    mid: 4,
    highMid: 3,
    treble: 0,
  },

  rock: {
    bass: 4,
    lowMid: 2,
    mid: -1,
    highMid: 2,
    treble: 4,
  },

  electronic: {
    bass: 5,
    lowMid: 2,
    mid: 0,
    highMid: 3,
    treble: 5,
  },

  classical: {
    bass: 0,
    lowMid: 0,
    mid: 0,
    highMid: 1,
    treble: 3,
  },
};

// ==========================================
// SONORA — EQUALIZER STORAGE
// ==========================================

const EQUALIZER_STORAGE_KEY = "sonora.equalizer.v1";

const VALID_EQUALIZER_PRESETS: EqualizerPreset[] = [
  "flat",
  "bassBoost",
  "vocal",
  "rock",
  "electronic",
  "classical",
  "custom",
];

function isEqualizerPreset(value: unknown): value is EqualizerPreset {
  return (
    typeof value === "string" &&
    VALID_EQUALIZER_PRESETS.includes(value as EqualizerPreset)
  );
}

function normalizeEqualizerValues(value: unknown): EqualizerValues {
  const source =
    value && typeof value === "object"
      ? value as Record<string, unknown>
      : {};

  const normalize = (gain: unknown): number => {
    if (typeof gain !== "number" || !Number.isFinite(gain)) {
      return 0;
    }

    const clamped = Math.max(-12, Math.min(12, gain));

    return Math.round(clamped * 2) / 2;
  };

  return {
    bass: normalize(source.bass),
    lowMid: normalize(source.lowMid),
    mid: normalize(source.mid),
    highMid: normalize(source.highMid),
    treble: normalize(source.treble),
  };
}

type PlayerContextValue = {
  tracks: MusicTrack[];
  playlists: MusicPlaylist[];
  currentTrack: MusicTrack | null;
  isPlaying: boolean;
  isLoadingLibrary: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isShuffle: boolean;
  repeatMode: RepeatMode;
  analyser: AnalyserNode | null;
  errorMessage: string | null;
  equalizer: EqualizerValues;
  equalizerPreset: EqualizerPreset;
  setEqualizerBand: (band: EqualizerBand, gain: number) => void;
  applyEqualizerPreset: (
    preset: Exclude<EqualizerPreset, "custom">
  ) => void;
  importFiles: (files: File[]) => Promise<number>;
  playTrack: (id: string, queueTrackIds?: string[]) => void;
  playNext: () => void;
  playPrevious: () => void;
  togglePlayback: () => void;
  seekTo: (time: number) => void;
  setPlayerVolume: (volume: number) => void;
  toggleShuffle: () => void;
  cycleRepeatMode: () => void;
  toggleFavorite: (id: string) => Promise<void>;
  updateMetadata: (id: string, metadata: MusicTrackMetadata) => Promise<void>;
  updateLyrics: (
    id: string,
    lyrics: string,
    offsetMs?: number,
  ) => Promise<void>; removeTrack: (id: string) => Promise<void>;
  createPlaylist: (name: string, description?: string, coverArt?: Blob | null) => Promise<MusicPlaylist>;
  updatePlaylist: (id: string, changes: MusicPlaylistUpdate) => Promise<void>;
  deletePlaylist: (id: string) => Promise<void>;
  addTracksToPlaylist: (id: string, trackIds: string[]) => Promise<number>;
  removeTrackFromPlaylist: (id: string, trackId: string) => Promise<void>;
  reorderPlaylistTracks: (id: string, trackIds: string[]) => Promise<void>;
  clearError: () => void;
};

const PlayerContext = createContext<PlayerContextValue | null>(null);

function createId() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function PlayerProvider({ children }: { children: ReactNode }) {
  const [tracks, setTracks] = useState<MusicTrack[]>([]);
  const [playlists, setPlaylists] = useState<MusicPlaylist[]>([]);
  const [currentTrackId, setCurrentTrackId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoadingLibrary, setIsLoadingLibrary] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.82);
  const [isShuffle, setIsShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>("off");
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [equalizer, setEqualizer] =
    useState<EqualizerValues>({ ...DEFAULT_EQUALIZER });

  const [equalizerPreset, setEqualizerPreset] =
    useState<EqualizerPreset>("flat");

  const [equalizerSettingsLoaded, setEqualizerSettingsLoaded] =
    useState(false);

  const audioRef = useRef<HTMLAudioElement>(null);
  const sourceUrlRef = useRef<string | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const equalizerValuesRef =
    useRef<EqualizerValues>({ ...DEFAULT_EQUALIZER });

  const equalizerFiltersRef =
    useRef<Record<EqualizerBand, BiquadFilterNode> | null>(null);
  const queueTrackIdsRef = useRef<string[]>([]);
  const activePlaylistIdRef = useRef<string | null>(null);

  const currentTrack = tracks.find((track) => track.id === currentTrackId) ?? null;

  // ==========================================
  // RESTORE EQUALIZER SETTINGS
  // ==========================================

  useEffect(() => {
    try {
      const savedData = window.localStorage.getItem(
        EQUALIZER_STORAGE_KEY,
      );

      if (savedData) {
        const parsed: unknown = JSON.parse(savedData);

        if (
          parsed &&
          typeof parsed === "object" &&
          (parsed as Record<string, unknown>).version === 1
        ) {
          const saved = parsed as Record<string, unknown>;

          const restoredValues = normalizeEqualizerValues(
            saved.values,
          );

          const restoredPreset = isEqualizerPreset(saved.preset)
            ? saved.preset
            : "custom";

          // Atualiza a referência utilizada pelos filtros.
          equalizerValuesRef.current = restoredValues;

          // Atualiza a interface.
          setEqualizer(restoredValues);
          setEqualizerPreset(restoredPreset);
        }
      }
    } catch {
      // Se houver dados inválidos ou armazenamento indisponível,
      // o SONORA continuará usando a configuração padrão.
    } finally {
      setEqualizerSettingsLoaded(true);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    Promise.all([getAllTracks(), getAllPlaylists()])
      .then(([savedTracks, savedPlaylists]) => {
        if (!mounted) return;
        setTracks((current) => {
          const merged = new Map(savedTracks.map((track) => [track.id, track]));
          current.forEach((track) => merged.set(track.id, track));
          return Array.from(merged.values()).sort((a, b) => b.addedAt - a.addedAt);
        });
        setPlaylists((current) => {
          const merged = new Map(savedPlaylists.map((playlist) => [playlist.id, playlist]));
          current.forEach((playlist) => merged.set(playlist.id, playlist));
          return Array.from(merged.values()).sort((a, b) => b.updatedAt - a.updatedAt);
        });
        queueTrackIdsRef.current = savedTracks.map((track) => track.id);
      })
      .catch((error: unknown) => {
        if (mounted) setErrorMessage(error instanceof Error ? error.message : "Não foi possível abrir sua biblioteca.");
      })
      .finally(() => {
        if (mounted) setIsLoadingLibrary(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const activateAudioGraph = useCallback(async () => {
    const audioElement = audioRef.current;
    if (!audioElement || typeof window === "undefined") return;

    try {
      if (!audioContextRef.current) {
        const AudioContextConstructor = window.AudioContext;
        if (!AudioContextConstructor) return;
        const context = new AudioContextConstructor();
        const frequencyAnalyser = context.createAnalyser();
        frequencyAnalyser.fftSize = 128;
        frequencyAnalyser.smoothingTimeConstant = 0.84;
        const source = context.createMediaElementSource(audioElement);

        // BAND 1 — BASS
        const bassFilter = context.createBiquadFilter();
        bassFilter.type = "lowshelf";
        bassFilter.frequency.value = 60;
        bassFilter.gain.value = equalizerValuesRef.current.bass;

        // BAND 2 — LOW MID
        const lowMidFilter = context.createBiquadFilter();
        lowMidFilter.type = "peaking";
        lowMidFilter.frequency.value = 250;
        lowMidFilter.Q.value = 0.9;
        lowMidFilter.gain.value = equalizerValuesRef.current.lowMid;

        // BAND 3 — MID
        const midFilter = context.createBiquadFilter();
        midFilter.type = "peaking";
        midFilter.frequency.value = 1000;
        midFilter.Q.value = 1;
        midFilter.gain.value = equalizerValuesRef.current.mid;

        // BAND 4 — HIGH MID
        const highMidFilter = context.createBiquadFilter();
        highMidFilter.type = "peaking";
        highMidFilter.frequency.value = 4000;
        highMidFilter.Q.value = 0.9;
        highMidFilter.gain.value = equalizerValuesRef.current.highMid;

        // BAND 5 — TREBLE
        const trebleFilter = context.createBiquadFilter();
        trebleFilter.type = "highshelf";
        trebleFilter.frequency.value = Math.min(
          10000,
          context.sampleRate * 0.4
        );
        trebleFilter.gain.value = equalizerValuesRef.current.treble;

        // Armazenamos os filtros para alterações em tempo real.

        const filters: Record<EqualizerBand, BiquadFilterNode> = {
          bass: bassFilter,
          lowMid: lowMidFilter,
          mid: midFilter,
          highMid: highMidFilter,
          treble: trebleFilter,
        };

        equalizerFiltersRef.current = filters;

        // Conectamos os filtros em sequência.

        source.connect(bassFilter);
        bassFilter.connect(lowMidFilter);
        lowMidFilter.connect(midFilter);
        midFilter.connect(highMidFilter);
        highMidFilter.connect(trebleFilter);

        // O analisador recebe o áudio já equalizado.

        trebleFilter.connect(frequencyAnalyser);
        frequencyAnalyser.connect(context.destination);
        audioContextRef.current = context;
        setAnalyser(frequencyAnalyser);
      }

      if (audioContextRef.current.state === "suspended") await audioContextRef.current.resume();
    } catch {
      // Playback remains available if the browser blocks the visualizer graph.
    }
  }, []);

  const startPlayback = useCallback(async () => {
    const audioElement = audioRef.current;
    if (!audioElement) return;

    const graphPromise = activateAudioGraph();
    const playbackPromise = audioElement.play();
    try {
      await Promise.all([graphPromise, playbackPromise]);
      setErrorMessage(null);
    } catch {
      setIsPlaying(false);
      setErrorMessage("Não foi possível reproduzir este arquivo. Tente outro formato de áudio.");
    }
  }, [activateAudioGraph]);

  const playTrack = useCallback((id: string, requestedQueueIds?: string[]) => {
    const track = tracks.find((item) => item.id === id);
    const audioElement = audioRef.current;
    if (!track || !audioElement) return;

    const queueSource = requestedQueueIds?.length ? requestedQueueIds : tracks.map((item) => item.id);
    const nextQueue = Array.from(new Set(queueSource.filter((trackId) => tracks.some((item) => item.id === trackId))));
    if (!nextQueue.includes(id)) nextQueue.unshift(id);
    queueTrackIdsRef.current = nextQueue;
    if (requestedQueueIds?.length) {
      const matchingPlaylist = playlists.find((playlist) => {
        const playlistQueue = playlist.trackIds.filter((trackId) => tracks.some((item) => item.id === trackId));
        return playlistQueue.length === nextQueue.length && playlistQueue.every((trackId, index) => trackId === nextQueue[index]);
      });
      activePlaylistIdRef.current = matchingPlaylist?.id ?? null;
    } else {
      activePlaylistIdRef.current = null;
    }

    if (currentTrackId !== id || !audioElement.src) {
      if (sourceUrlRef.current) URL.revokeObjectURL(sourceUrlRef.current);
      const nextUrl = URL.createObjectURL(track.audio);
      sourceUrlRef.current = nextUrl;
      audioElement.pause();
      audioElement.src = nextUrl;
      audioElement.load();
      setCurrentTrackId(id);
      setCurrentTime(0);
      setDuration(track.duration || 0);
    }

    setErrorMessage(null);
    void startPlayback();
  }, [tracks, playlists, currentTrackId, startPlayback]);

  const playNext = useCallback(() => {
    if (tracks.length === 0) return;
    const queue = queueTrackIdsRef.current.filter((id) => tracks.some((track) => track.id === id));
    const activeQueue = queue.length ? queue : tracks.map((track) => track.id);
    const currentIndex = activeQueue.indexOf(currentTrackId ?? "");
    let nextIndex = currentIndex + 1;

    if (isShuffle && activeQueue.length > 1) {
      const choices = activeQueue.map((_, index) => index).filter((index) => index !== currentIndex);
      nextIndex = choices[Math.floor(Math.random() * choices.length)] ?? 0;
    } else if (nextIndex >= activeQueue.length) {
      if (repeatMode === "all") nextIndex = 0;
      else {
        audioRef.current?.pause();
        setIsPlaying(false);
        return;
      }
    }

    const nextId = activeQueue[nextIndex];
    if (nextId && nextId === currentTrackId && repeatMode === "all") {
      if (audioRef.current) audioRef.current.currentTime = 0;
      setCurrentTime(0);
      void startPlayback();
      return;
    }
    if (nextId) playTrack(nextId, activeQueue);
  }, [tracks, currentTrackId, isShuffle, repeatMode, playTrack, startPlayback]);

  const playPrevious = useCallback(() => {
    const audioElement = audioRef.current;
    if (!audioElement || tracks.length === 0) return;
    if (audioElement.currentTime > 3) {
      audioElement.currentTime = 0;
      setCurrentTime(0);
      return;
    }

    const queue = queueTrackIdsRef.current.filter((id) => tracks.some((track) => track.id === id));
    const activeQueue = queue.length ? queue : tracks.map((track) => track.id);
    const currentIndex = activeQueue.indexOf(currentTrackId ?? "");
    const previousIndex = currentIndex > 0 ? currentIndex - 1 : repeatMode === "all" ? activeQueue.length - 1 : 0;
    const previousId = activeQueue[previousIndex];
    if (previousId && previousId === currentTrackId) {
      audioElement.currentTime = 0;
      setCurrentTime(0);
      return;
    }
    if (previousId) playTrack(previousId, activeQueue);
  }, [tracks, currentTrackId, repeatMode, playTrack]);

  const togglePlayback = useCallback(() => {
    const audioElement = audioRef.current;
    if (!audioElement) return;
    if (isPlaying) {
      audioElement.pause();
      return;
    }
    if (!currentTrack && tracks[0]) {
      playTrack(tracks[0].id);
      return;
    }
    void startPlayback();
  }, [isPlaying, currentTrack, tracks, playTrack, startPlayback]);

  const importFiles = useCallback(async (files: File[]) => {
    try {
      const newTracks = await createTracksFromFiles(files);
      if (newTracks.length === 0) {
        setErrorMessage("Não encontrei arquivos de áudio compatíveis na seleção.");
        return 0;
      }
      await saveTracks(newTracks);
      setTracks((previous) => {
        const merged = [...newTracks, ...previous].sort((a, b) => b.addedAt - a.addedAt);
        if (queueTrackIdsRef.current.length === 0) queueTrackIdsRef.current = merged.map((track) => track.id);
        return merged;
      });
      setErrorMessage(null);
      return newTracks.length;
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Não foi possível importar os arquivos.");
      return 0;
    }
  }, []);

  const toggleFavorite = useCallback(async (id: string) => {
    const track = tracks.find((item) => item.id === id);
    if (!track) return;
    const nextValue = !track.isFavorite;
    try {
      await updateTrackFavorite(id, nextValue);
      setTracks((previous) => previous.map((item) => item.id === id ? { ...item, isFavorite: nextValue } : item));
    } catch {
      setErrorMessage("Não foi possível atualizar seus favoritos.");
    }
  }, [tracks]);

  const updateMetadata = useCallback(async (id: string, metadata: MusicTrackMetadata) => {
    try {
      await updateTrackMetadata(id, metadata);
      setTracks((previous) => previous.map((track) => track.id === id ? { ...track, ...metadata } : track));
      setErrorMessage(null);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Não foi possível salvar os dados da faixa.");
      throw error;
    }
  }, []);

  // ==========================================
  // SONORA — UPDATE TRACK LYRICS
  // ==========================================

  const updateLyrics = useCallback(
  async (
    id: string,
    lyrics: string,
    offsetMs = 0,
  ) => {
    try {
      const safeOffset = Number.isFinite(offsetMs)
        ? Math.max(-60000, Math.min(60000, offsetMs))
        : 0;

      await updateTrackLyrics(
        id,
        lyrics,
        safeOffset,
      );

      setTracks((previous) =>
        previous.map((track) =>
          track.id === id
            ? {
                ...track,
                lyrics,
                lyricsOffsetMs: safeOffset,
              }
            : track,
        ),
      );

      setErrorMessage(null);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Não foi possível salvar as letras.";

      setErrorMessage(message);

      throw error;
    }
  },
  [],
);
  const removeTrack = useCallback(async (id: string) => {
    try {
      await deleteTrackFromDatabase(id);
      setTracks((previous) => previous.filter((item) => item.id !== id));
      setPlaylists((previous) => previous.map((playlist) => playlist.trackIds.includes(id)
        ? { ...playlist, trackIds: playlist.trackIds.filter((trackId) => trackId !== id), updatedAt: Date.now() }
        : playlist));
      queueTrackIdsRef.current = queueTrackIdsRef.current.filter((trackId) => trackId !== id);
      if (currentTrackId === id) {
        audioRef.current?.pause();
        audioRef.current?.removeAttribute("src");
        audioRef.current?.load();
        if (sourceUrlRef.current) URL.revokeObjectURL(sourceUrlRef.current);
        sourceUrlRef.current = null;
        setCurrentTrackId(null);
        setIsPlaying(false);
        setCurrentTime(0);
        setDuration(0);
      }
    } catch {
      setErrorMessage("Não foi possível remover esta faixa da biblioteca.");
    }
  }, [currentTrackId]);

  const createPlaylist = useCallback(async (name: string, description = "", coverArt: Blob | null = null) => {
    const cleanName = name.trim();
    if (!cleanName) throw new Error("Dê um nome para sua playlist.");
    const now = Date.now();
    const playlist: MusicPlaylist = {
      id: createId(),
      name: cleanName,
      description: description.trim(),
      trackIds: [],
      createdAt: now,
      updatedAt: now,
      coverArt,
    };
    await insertPlaylist(playlist);
    setPlaylists((previous) => [playlist, ...previous]);
    return playlist;
  }, []);

  const updatePlaylist = useCallback(async (id: string, changes: MusicPlaylistUpdate) => {
    const safeChanges = changes.trackIds
      ? { ...changes, trackIds: Array.from(new Set(changes.trackIds.filter((trackId) => tracks.some((track) => track.id === trackId)))) }
      : changes;
    try {
      const updated = await updatePlaylistInDatabase(id, safeChanges);
      setPlaylists((previous) => previous.map((playlist) => playlist.id === id ? updated : playlist).sort((a, b) => b.updatedAt - a.updatedAt));
      if (activePlaylistIdRef.current === id && safeChanges.trackIds) {
        queueTrackIdsRef.current = [...updated.trackIds];
      }
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Não foi possível atualizar a playlist.");
      throw error;
    }
  }, [tracks, playlists]);

  const deletePlaylist = useCallback(async (id: string) => {
    try {
      await deletePlaylistFromDatabase(id);
      setPlaylists((previous) => previous.filter((playlist) => playlist.id !== id));
      if (activePlaylistIdRef.current === id) {
        activePlaylistIdRef.current = null;
        queueTrackIdsRef.current = tracks.map((track) => track.id);
      }
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Não foi possível excluir esta playlist.");
      throw error;
    }
  }, [tracks]);

  const addTracksToPlaylist = useCallback(async (id: string, trackIds: string[]) => {
    const playlist = playlists.find((item) => item.id === id);
    if (!playlist) throw new Error("Não encontrei esta playlist.");
    const validIds = trackIds.filter((trackId) => tracks.some((track) => track.id === trackId));
    const nextIds = Array.from(new Set([...playlist.trackIds, ...validIds]));
    const addedCount = nextIds.length - playlist.trackIds.length;
    if (addedCount > 0) await updatePlaylist(id, { trackIds: nextIds });
    return addedCount;
  }, [playlists, tracks, updatePlaylist]);

  const removeTrackFromPlaylist = useCallback(async (id: string, trackId: string) => {
    const playlist = playlists.find((item) => item.id === id);
    if (!playlist) return;
    await updatePlaylist(id, { trackIds: playlist.trackIds.filter((idInPlaylist) => idInPlaylist !== trackId) });
  }, [playlists, updatePlaylist]);

  const reorderPlaylistTracks = useCallback(async (id: string, trackIds: string[]) => {
    const playlist = playlists.find((item) => item.id === id);
    if (!playlist) return;
    const allowed = new Set(playlist.trackIds);
    const ordered = Array.from(new Set(trackIds.filter((trackId) => allowed.has(trackId))));
    playlist.trackIds.forEach((trackId) => { if (!ordered.includes(trackId)) ordered.push(trackId); });
    await updatePlaylist(id, { trackIds: ordered });
  }, [playlists, updatePlaylist]);

  const seekTo = useCallback((time: number) => {
    const audioElement = audioRef.current;
    if (!audioElement || !Number.isFinite(time)) return;
    const safeTime = Math.max(0, Math.min(time, audioElement.duration || duration || 0));
    audioElement.currentTime = safeTime;
    setCurrentTime(safeTime);
  }, [duration]);

  const setEqualizerBand = useCallback(
    (band: EqualizerBand, gain: number) => {
      const safeGain = Math.max(
        -12,
        Math.min(12, Number.isFinite(gain) ? gain : 0),
      );

      const nextValues = {
        ...equalizerValuesRef.current,
        [band]: safeGain,
      };

      equalizerValuesRef.current = nextValues;

      setEqualizer(nextValues);
      setEqualizerPreset("custom");
    },
    [],
  );

  const applyEqualizerPreset = useCallback(
    (preset: Exclude<EqualizerPreset, "custom">) => {
      const nextValues = { ...EQUALIZER_PRESETS[preset] };

      equalizerValuesRef.current = nextValues;

      setEqualizer(nextValues);
      setEqualizerPreset(preset);
    },
    [],
  );
  const setPlayerVolume = useCallback((nextVolume: number) => {
    const safeVolume = Math.max(0, Math.min(1, nextVolume));
    setVolume(safeVolume);
    if (audioRef.current) audioRef.current.volume = safeVolume;
  }, []);

  const toggleShuffle = useCallback(() => setIsShuffle((value) => !value), []);
  const cycleRepeatMode = useCallback(() => {
    setRepeatMode((mode) => mode === "off" ? "all" : mode === "all" ? "one" : "off");
  }, []);

  const handleEnded = useCallback(() => {
    if (repeatMode === "one" && audioRef.current) {
      audioRef.current.currentTime = 0;
      void startPlayback();
      return;
    }
    playNext();
  }, [repeatMode, startPlayback, playNext]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
  }, [volume]);

  useEffect(() => {
    const filters = equalizerFiltersRef.current;
    const audioContext = audioContextRef.current;

    if (!filters || !audioContext) return;

    const now = audioContext.currentTime;

    const bands: EqualizerBand[] = [
      "bass",
      "lowMid",
      "mid",
      "highMid",
      "treble",
    ];

    bands.forEach((band) => {
      const gain = filters[band].gain;

      gain.cancelScheduledValues(now);

      gain.setTargetAtTime(
        equalizer[band],
        now,
        0.035,
      );
    });
  }, [equalizer]);

  // ==========================================
  // SAVE EQUALIZER SETTINGS
  // ==========================================

  useEffect(() => {
    // Não salvar antes de recuperar as configurações anteriores.
    if (!equalizerSettingsLoaded) return;

    const settings = {
      version: 1,
      preset: equalizerPreset,
      values: equalizer,
    };

    try {
      window.localStorage.setItem(
        EQUALIZER_STORAGE_KEY,
        JSON.stringify(settings),
      );
    } catch {
      // A reprodução continua normalmente mesmo se o navegador
      // bloquear o armazenamento local.
    }
  }, [equalizer, equalizerPreset, equalizerSettingsLoaded]);

  useEffect(() => () => {
    if (sourceUrlRef.current) URL.revokeObjectURL(sourceUrlRef.current);
    if (audioContextRef.current) void audioContextRef.current.close();
  }, []);

  const clearError = useCallback(() => setErrorMessage(null), []);

  const value = useMemo<PlayerContextValue>(() => ({
    tracks,
    playlists,
    currentTrack,
    isPlaying,
    isLoadingLibrary,
    currentTime,
    duration,
    volume,
    isShuffle,
    repeatMode,
    analyser,
    errorMessage,
    equalizer,
    equalizerPreset,
    setEqualizerBand,
    applyEqualizerPreset,
    importFiles,
    playTrack,
    playNext,
    playPrevious,
    togglePlayback,
    seekTo,
    setPlayerVolume,
    toggleShuffle,
    cycleRepeatMode,
    toggleFavorite,
    updateMetadata,
    updateLyrics,
    removeTrack,
    createPlaylist,
    updatePlaylist,
    deletePlaylist,
    addTracksToPlaylist,
    removeTrackFromPlaylist,
    reorderPlaylistTracks,
    clearError,
  }), [
    tracks, playlists, currentTrack, isPlaying, isLoadingLibrary, currentTime, duration, volume,
    isShuffle, repeatMode, analyser, errorMessage, importFiles, playTrack, playNext, playPrevious,
    togglePlayback, seekTo, setPlayerVolume, toggleShuffle, cycleRepeatMode, toggleFavorite,
    updateMetadata, updateLyrics, removeTrack, createPlaylist, updatePlaylist, deletePlaylist, addTracksToPlaylist,
    removeTrackFromPlaylist, reorderPlaylistTracks, clearError, equalizer,
    equalizerPreset,
    setEqualizerBand,
    applyEqualizerPreset,
  ]);

  return (
    <PlayerContext.Provider value={value}>
      {children}
      <audio
        ref={audioRef}
        preload="metadata"
        onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime)}
        onLoadedMetadata={(event) => setDuration(event.currentTarget.duration || currentTrack?.duration || 0)}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={handleEnded}
        onError={() => {
          if (currentTrackId) setErrorMessage("Este arquivo não pôde ser decodificado pelo navegador.");
          setIsPlaying(false);
        }}
      />
    </PlayerContext.Provider>
  );
}

export function usePlayer() {
  const context = useContext(PlayerContext);
  if (!context) throw new Error("usePlayer precisa ser usado dentro de PlayerProvider.");
  return context;
}
