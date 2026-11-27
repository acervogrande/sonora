export type MusicTrack = {
  id: string;
  title: string;
  artist: string;
  album: string;
  duration: number;
  fileName: string;
  mimeType: string;
  addedAt: number;
  isFavorite: boolean;
  audio: Blob;
  /** Artwork and descriptive tags customized inside SONORA. The original audio Blob is preserved. */
  coverArt?: Blob | null;
  genre?: string;
  year?: string;
  composer?: string;
  trackNumber?: string;

  /** Synchronized lyrics imported into SONORA. */
  lyrics?: string;
  lyricsOffsetMs?: number;
};

export type MusicTrackMetadata = Pick<MusicTrack, "title" | "artist" | "album"> & {
  genre?: string;
  year?: string;
  composer?: string;
  trackNumber?: string;
  coverArt?: Blob | null;
};

export type MusicPlaylist = {
  id: string;
  name: string;
  description: string;
  trackIds: string[];
  createdAt: number;
  updatedAt: number;
  coverArt?: Blob | null;
};

export type MusicPlaylistUpdate = Partial<Pick<MusicPlaylist, "name" | "description" | "trackIds" | "coverArt">>;

export type RepeatMode = "off" | "all" | "one";
