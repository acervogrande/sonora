import type { MusicPlaylist, MusicPlaylistUpdate, MusicTrack, MusicTrackMetadata } from "@/types/music";

const DATABASE_NAME = "sonora-local-library";
const DATABASE_VERSION = 3;
const TRACK_STORE = "tracks";
const PLAYLIST_STORE = "playlists";

function openLibraryDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("Este navegador não oferece suporte ao armazenamento local de músicas."));
      return;
    }

    const request = window.indexedDB.open(DATABASE_NAME, DATABASE_VERSION);

    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(TRACK_STORE)) {
        const store = database.createObjectStore(TRACK_STORE, { keyPath: "id" });
        store.createIndex("addedAt", "addedAt", { unique: false });
        store.createIndex("title", "title", { unique: false });
      }
      if (!database.objectStoreNames.contains(PLAYLIST_STORE)) {
        const playlistStore = database.createObjectStore(PLAYLIST_STORE, { keyPath: "id" });
        playlistStore.createIndex("updatedAt", "updatedAt", { unique: false });
        playlistStore.createIndex("name", "name", { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Não foi possível abrir a biblioteca local."));
    request.onblocked = () => reject(new Error("Feche outras abas do SONORA para atualizar a biblioteca."));
  });
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error("Falha ao salvar a biblioteca."));
    transaction.onabort = () => reject(transaction.error ?? new Error("A operação na biblioteca foi cancelada."));
  });
}

export async function getAllTracks(): Promise<MusicTrack[]> {
  const database = await openLibraryDatabase();
  try {
    const transaction = database.transaction(TRACK_STORE, "readonly");
    const request = transaction.objectStore(TRACK_STORE).getAll() as IDBRequest<MusicTrack[]>;
    const tracks = await new Promise<MusicTrack[]>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result ?? []);
      request.onerror = () => reject(request.error ?? new Error("Não foi possível carregar as músicas."));
    });
    await transactionDone(transaction);
    return tracks.sort((a, b) => b.addedAt - a.addedAt);
  } finally {
    database.close();
  }
}

export async function saveTracks(tracks: MusicTrack[]): Promise<void> {
  if (tracks.length === 0) return;
  const database = await openLibraryDatabase();
  try {
    const transaction = database.transaction(TRACK_STORE, "readwrite");
    const store = transaction.objectStore(TRACK_STORE);
    tracks.forEach((track) => store.put(track));
    await transactionDone(transaction);
  } finally {
    database.close();
  }
}

export async function updateTrackMetadata(id: string, metadata: MusicTrackMetadata): Promise<void> {
  const database = await openLibraryDatabase();
  try {
    const transaction = database.transaction(TRACK_STORE, "readwrite");
    const store = transaction.objectStore(TRACK_STORE);
    const request = store.get(id) as IDBRequest<MusicTrack | undefined>;
    await new Promise<void>((resolve, reject) => {
      request.onsuccess = () => {
        if (!request.result) {
          reject(new Error("Esta faixa não está mais na biblioteca."));
          return;
        }
        store.put({ ...request.result, ...metadata });
        resolve();
      };
      request.onerror = () => reject(request.error ?? new Error("Não foi possível editar os dados da faixa."));
    });
    await transactionDone(transaction);
  } finally {
    database.close();
  }
}

// ==========================================
// SONORA — TRACK LYRICS STORAGE
// ==========================================

export async function updateTrackLyrics(
  id: string,
  lyrics: string,
  lyricsOffsetMs = 0,
): Promise<void> {
  const database = await openLibraryDatabase();

  try {
    const transaction = database.transaction(
      TRACK_STORE,
      "readwrite",
    );

    const store = transaction.objectStore(TRACK_STORE);

    const request = store.get(id) as IDBRequest<
      MusicTrack | undefined
    >;

    await new Promise<void>((resolve, reject) => {
      request.onsuccess = () => {
        const track = request.result;

        if (!track) {
          reject(
            new Error("Esta música não está mais na biblioteca."),
          );
          return;
        }

        store.put({
          ...track,
          lyrics,
          lyricsOffsetMs,
        });

        resolve();
      };

      request.onerror = () => {
        reject(
          request.error ??
            new Error("Não foi possível salvar as letras."),
        );
      };
    });

    await transactionDone(transaction);
  } finally {
    database.close();
  }
}

export async function updateTrackFavorite(id: string, isFavorite: boolean): Promise<void> {
  const database = await openLibraryDatabase();
  try {
    const transaction = database.transaction(TRACK_STORE, "readwrite");
    const store = transaction.objectStore(TRACK_STORE);
    const request = store.get(id) as IDBRequest<MusicTrack | undefined>;
    await new Promise<void>((resolve, reject) => {
      request.onsuccess = () => {
        if (!request.result) {
          resolve();
          return;
        }
        store.put({ ...request.result, isFavorite });
        resolve();
      };
      request.onerror = () => reject(request.error ?? new Error("Não foi possível atualizar a faixa."));
    });
    await transactionDone(transaction);
  } finally {
    database.close();
  }
}

export async function deleteTrackFromDatabase(id: string): Promise<void> {
  const database = await openLibraryDatabase();
  try {
    const transaction = database.transaction([TRACK_STORE, PLAYLIST_STORE], "readwrite");
    transaction.objectStore(TRACK_STORE).delete(id);
    const playlistStore = transaction.objectStore(PLAYLIST_STORE);
    const request = playlistStore.getAll() as IDBRequest<MusicPlaylist[]>;
    request.onsuccess = () => {
      (request.result ?? []).forEach((playlist) => {
        if (playlist.trackIds.includes(id)) {
          playlistStore.put({
            ...playlist,
            trackIds: playlist.trackIds.filter((trackId) => trackId !== id),
            updatedAt: Date.now(),
          });
        }
      });
    };
    await transactionDone(transaction);
  } finally {
    database.close();
  }
}

export async function getAllPlaylists(): Promise<MusicPlaylist[]> {
  const database = await openLibraryDatabase();
  try {
    const transaction = database.transaction(PLAYLIST_STORE, "readonly");
    const request = transaction.objectStore(PLAYLIST_STORE).getAll() as IDBRequest<MusicPlaylist[]>;
    const playlists = await new Promise<MusicPlaylist[]>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result ?? []);
      request.onerror = () => reject(request.error ?? new Error("Não foi possível carregar suas playlists."));
    });
    await transactionDone(transaction);
    return playlists.sort((a, b) => b.updatedAt - a.updatedAt);
  } finally {
    database.close();
  }
}

export async function insertPlaylist(playlist: MusicPlaylist): Promise<void> {
  const database = await openLibraryDatabase();
  try {
    const transaction = database.transaction(PLAYLIST_STORE, "readwrite");
    transaction.objectStore(PLAYLIST_STORE).add(playlist);
    await transactionDone(transaction);
  } finally {
    database.close();
  }
}

export async function updatePlaylistInDatabase(id: string, changes: MusicPlaylistUpdate): Promise<MusicPlaylist> {
  const database = await openLibraryDatabase();
  try {
    const transaction = database.transaction(PLAYLIST_STORE, "readwrite");
    const store = transaction.objectStore(PLAYLIST_STORE);
    const request = store.get(id) as IDBRequest<MusicPlaylist | undefined>;
    const updated = await new Promise<MusicPlaylist>((resolve, reject) => {
      request.onsuccess = () => {
        if (!request.result) {
          reject(new Error("Esta playlist não existe mais."));
          return;
        }
        const nextPlaylist: MusicPlaylist = {
          ...request.result,
          ...changes,
          name: changes.name?.trim() ?? request.result.name,
          description: changes.description ?? request.result.description,
          trackIds: changes.trackIds ? [...new Set(changes.trackIds)] : request.result.trackIds,
          updatedAt: Date.now(),
        };
        store.put(nextPlaylist);
        resolve(nextPlaylist);
      };
      request.onerror = () => reject(request.error ?? new Error("Não foi possível atualizar a playlist."));
    });
    await transactionDone(transaction);
    return updated;
  } finally {
    database.close();
  }
}

export async function deletePlaylistFromDatabase(id: string): Promise<void> {
  const database = await openLibraryDatabase();
  try {
    const transaction = database.transaction(PLAYLIST_STORE, "readwrite");
    transaction.objectStore(PLAYLIST_STORE).delete(id);
    await transactionDone(transaction);
  } finally {
    database.close();
  }
}

function readDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const temporaryUrl = URL.createObjectURL(file);
    const audio = new Audio();
    let settled = false;
    let timeoutId: number | undefined;

    const finish = (duration: number) => {
      if (settled) return;
      settled = true;
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
      URL.revokeObjectURL(temporaryUrl);
      audio.removeAttribute("src");
      resolve(Number.isFinite(duration) && duration > 0 ? duration : 0);
    };

    audio.preload = "metadata";
    audio.onloadedmetadata = () => finish(audio.duration);
    audio.onerror = () => finish(0);
    audio.src = temporaryUrl;
    timeoutId = window.setTimeout(() => finish(0), 8000);
  });
}

function inferTrackMetadata(fileName: string): { title: string; artist: string; album: string } {
  const withoutExtension = fileName.replace(/\.[^/.]+$/, "").trim();
  const parts = withoutExtension.split(" - ").map((part) => part.trim()).filter(Boolean);

  if (parts.length >= 2) {
    return {
      artist: parts[0] || "Artista desconhecido",
      title: parts.slice(1).join(" - ") || withoutExtension,
      album: "Arquivo local",
    };
  }

  return {
    title: withoutExtension || "Faixa sem título",
    artist: "Artista desconhecido",
    album: "Arquivo local",
  };
}

export async function createTracksFromFiles(files: File[]): Promise<MusicTrack[]> {
  const audioFiles = files.filter((file) => file.type.startsWith("audio/") || /\.(mp3|wav|m4a|aac|ogg|oga|flac|opus|aiff?)$/i.test(file.name));
  const tracks = await Promise.all(
    audioFiles.map(async (file): Promise<MusicTrack> => {
      const metadata = inferTrackMetadata(file.name);
      const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
      const inferredMimeTypes: Record<string, string> = {
        mp3: "audio/mpeg", wav: "audio/wav", m4a: "audio/mp4", aac: "audio/aac",
        ogg: "audio/ogg", oga: "audio/ogg", opus: "audio/ogg", flac: "audio/flac",
        aif: "audio/aiff", aiff: "audio/aiff",
      };
      const mimeType = file.type || inferredMimeTypes[extension] || "application/octet-stream";
      const audioBlob = file.type ? file : file.slice(0, file.size, mimeType);
      return {
        id: globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        ...metadata,
        duration: await readDuration(file),
        fileName: file.name,
        mimeType,
        addedAt: Date.now(),
        isFavorite: false,
        coverArt: null,
        genre: "",
        year: "",
        composer: "",
        trackNumber: "",
        audio: audioBlob,
      };
    }),
  );

  return tracks;
}
