"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ImagePlus, Music2, Save, X, Trash2, FileAudio, ImageOff } from "lucide-react";
import { usePlayer } from "@/features/playback/PlayerProvider";
import { TrackArtwork } from "@/components/music-cards/TrackArtwork";
import type { MusicTrack, MusicTrackMetadata } from "@/types/music";

type TrackEditorProps = {
  track: MusicTrack;
  onClose: () => void;
};

export function TrackEditor({ track, onClose }: TrackEditorProps) {
  const { updateMetadata } = usePlayer();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState(track.title);
  const [artist, setArtist] = useState(track.artist);
  const [album, setAlbum] = useState(track.album);
  const [genre, setGenre] = useState(track.genre ?? "");
  const [year, setYear] = useState(track.year ?? "");
  const [composer, setComposer] = useState(track.composer ?? "");
  const [trackNumber, setTrackNumber] = useState(track.trackNumber ?? "");
  const [newCover, setNewCover] = useState<Blob | null>(null);
  const [coverRemoved, setCoverRemoved] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const image = newCover ?? (!coverRemoved ? track.coverArt ?? null : null);
    if (!image) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(image);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [newCover, coverRemoved, track.coverArt]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, saving]);

  function selectCover(file?: File) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Escolha um arquivo de imagem válido.");
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      setError("A capa deve ter no máximo 12 MB.");
      return;
    }
    setNewCover(file);
    setCoverRemoved(false);
    setError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizedTitle = title.trim();
    const normalizedArtist = artist.trim();
    if (!normalizedTitle || !normalizedArtist) {
      setError("Preencha pelo menos o título e o artista.");
      return;
    }

    const metadata: MusicTrackMetadata = {
      title: normalizedTitle,
      artist: normalizedArtist,
      album: album.trim() || "Single",
      genre: genre.trim(),
      year: year.trim(),
      composer: composer.trim(),
      trackNumber: trackNumber.trim(),
      coverArt: newCover ?? (coverRemoved ? null : track.coverArt ?? null),
    };

    setSaving(true);
    setError(null);
    try {
      await updateMetadata(track.id, metadata);
      onClose();
    } catch {
      setError("Não foi possível salvar. Verifique o armazenamento do navegador e tente novamente.");
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) onClose(); }}>
      <section className="track-editor" role="dialog" aria-modal="true" aria-labelledby="track-editor-title">
        <header className="editor-header">
          <div>
            <p className="eyebrow"><span className="eyebrow-line" /> PERSONALIZAÇÃO DA FAIXA</p>
            <h2 id="track-editor-title">Editar informações</h2>
            <p className="editor-subtitle">Ajuste como essa música aparece na sua biblioteca.</p>
          </div>
          <button type="button" className="icon-button editor-close" onClick={onClose} disabled={saving} aria-label="Fechar editor"><X size={19} /></button>
        </header>

        <form onSubmit={handleSubmit}>
          <div className="editor-cover-row">
            <div className="editor-cover-preview">
              {previewUrl ? <img src={previewUrl} alt="Prévia da nova capa" /> : coverRemoved ? <div className="editor-cover-empty"><ImageOff size={23} /><span>Sem capa</span></div> : <TrackArtwork track={track} className="editor-track-art" />}
            </div>
            <div className="editor-cover-copy">
              <strong>Capa da música</strong>
              <span>JPG, PNG, WEBP ou outro formato de imagem aceito pelo navegador. Até 12 MB.</span>
              <div className="editor-cover-actions">
                <button type="button" className="button button-secondary button-small" onClick={() => fileInputRef.current?.click()}><ImagePlus size={15} /> Escolher capa</button>
                {(track.coverArt || newCover) && !coverRemoved ? <button type="button" className="editor-remove-cover" onClick={() => { setNewCover(null); setCoverRemoved(true); }}><Trash2 size={14} /> Remover</button> : null}
              </div>
              <input ref={fileInputRef} type="file" accept="image/*" className="visually-hidden" onChange={(event) => selectCover(event.currentTarget.files?.[0])} />
            </div>
          </div>

          <div className="editor-fields">
            <label className="editor-field editor-field-wide"><span>Título da faixa <b>*</b></span><div className="editor-input-wrap"><Music2 size={16} /><input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={180} required /></div></label>
            <label className="editor-field"><span>Artista <b>*</b></span><input value={artist} onChange={(event) => setArtist(event.target.value)} maxLength={140} required /></label>
            <label className="editor-field"><span>Álbum</span><input value={album} onChange={(event) => setAlbum(event.target.value)} maxLength={140} placeholder="Single" /></label>
            <label className="editor-field"><span>Gênero</span><input value={genre} onChange={(event) => setGenre(event.target.value)} maxLength={80} placeholder="Ex.: Indie, Pop, Jazz" /></label>
            <label className="editor-field"><span>Ano</span><input value={year} onChange={(event) => setYear(event.target.value)} maxLength={4} inputMode="numeric" placeholder="2026" /></label>
            <label className="editor-field"><span>Compositor</span><input value={composer} onChange={(event) => setComposer(event.target.value)} maxLength={140} placeholder="Nome do compositor" /></label>
            <label className="editor-field"><span>Número da faixa</span><input value={trackNumber} onChange={(event) => setTrackNumber(event.target.value)} maxLength={12} placeholder="01" /></label>
          </div>

          <div className="editor-file-info"><FileAudio size={15} /><span>Arquivo original: <strong>{track.fileName}</strong></span></div>
          {error ? <p className="editor-error" role="alert">{error}</p> : null}
          <footer className="editor-footer">
            <span>As alterações ficam salvas na biblioteca do SONORA. O áudio original não é modificado.</span>
            <div><button type="button" className="button button-secondary" onClick={onClose} disabled={saving}>Cancelar</button><button type="submit" className="button button-primary" disabled={saving}><Save size={15} /> {saving ? "Salvando…" : "Salvar alterações"}</button></div>
          </footer>
        </form>
      </section>
    </div>
  );
}
