"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ImagePlus, ListMusic, Save, Trash2, X } from "lucide-react";
import type { MusicPlaylist } from "@/types/music";
import { PlaylistArtwork } from "@/components/playlists/PlaylistArtwork";

export type PlaylistFormValues = {
  name: string;
  description: string;
  coverArt: Blob | null;
};

type PlaylistDialogProps = {
  initial?: MusicPlaylist | null;
  onClose: () => void;
  onSave: (values: PlaylistFormValues) => Promise<void>;
};

export function PlaylistDialog({ initial = null, onClose, onSave }: PlaylistDialogProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [coverArt, setCoverArt] = useState<Blob | null>(initial?.coverArt ?? null);
  const [coverTouched, setCoverTouched] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!coverArt) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(coverArt);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [coverArt]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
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
    setCoverArt(file);
    setCoverTouched(true);
    setError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) {
      setError("Dê um nome para sua playlist.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave({ name: name.trim(), description: description.trim(), coverArt: coverTouched ? coverArt : initial?.coverArt ?? null });
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Não foi possível salvar a playlist.");
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) onClose(); }}>
      <section className="playlist-dialog" role="dialog" aria-modal="true" aria-labelledby="playlist-dialog-title">
        <header className="playlist-dialog-header">
          <div>
            <p className="eyebrow"><span className="eyebrow-line" /> SUA COLEÇÃO / PLAYLIST</p>
            <h2 id="playlist-dialog-title">{initial ? "Editar playlist" : "Criar playlist"}</h2>
            <p>{initial ? "Mude o nome, a descrição ou a capa da sua coleção." : "Dê forma a uma coleção com a sua identidade."}</p>
          </div>
          <button type="button" className="icon-button editor-close" onClick={onClose} disabled={saving} aria-label="Fechar"><X size={19} /></button>
        </header>

        <form onSubmit={handleSubmit}>
          <div className="playlist-dialog-cover-row">
            <div className="playlist-dialog-preview">
              {previewUrl ? <img src={previewUrl} alt="Prévia da capa da playlist" /> : <PlaylistArtwork seed={initial?.id ?? "new-playlist"} />}
            </div>
            <div className="playlist-dialog-cover-copy">
              <strong>Identidade visual</strong>
              <span>Escolha uma imagem quadrada para representar sua playlist. JPG, PNG ou WEBP, até 12 MB.</span>
              <div className="playlist-dialog-cover-actions">
                <button type="button" className="button button-secondary button-small" onClick={() => inputRef.current?.click()}><ImagePlus size={15} /> Escolher capa</button>
                {coverArt ? <button type="button" className="editor-remove-cover" onClick={() => { setCoverArt(null); setCoverTouched(true); }}><Trash2 size={14} /> Remover</button> : null}
              </div>
              <input ref={inputRef} type="file" accept="image/*" className="visually-hidden" onChange={(event) => selectCover(event.currentTarget.files?.[0])} />
            </div>
          </div>

          <div className="playlist-dialog-fields">
            <label className="editor-field editor-field-wide"><span>Nome da playlist <b>*</b></span><div className="editor-input-wrap"><ListMusic size={16} /><input value={name} onChange={(event) => setName(event.target.value)} maxLength={70} placeholder="Ex.: Noites em movimento" autoFocus required /></div></label>
            <label className="editor-field editor-field-wide"><span>Descrição <small>OPCIONAL</small></span><textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={240} rows={3} placeholder="Que história essa coleção conta?" /></label>
          </div>

          {error ? <p className="editor-error" role="alert">{error}</p> : null}
          <footer className="playlist-dialog-footer">
            <span>Você pode mudar a ordem e as músicas a qualquer momento.</span>
            <div>
              <button type="button" className="button button-secondary" onClick={onClose} disabled={saving}>Cancelar</button>
              <button type="submit" className="button button-primary" disabled={saving}><Save size={15} /> {saving ? "Salvando…" : initial ? "Salvar alterações" : "Criar playlist"}</button>
            </div>
          </footer>
        </form>
      </section>
    </div>
  );
}
