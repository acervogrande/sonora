"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { Plus, Upload } from "lucide-react";
import { usePlayer } from "@/features/playback/PlayerProvider";

type ImportMusicButtonProps = { compact?: boolean; label?: string };

export function ImportMusicButton({ compact = false, label = "Adicionar músicas" }: ImportMusicButtonProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isImporting, setIsImporting] = useState(false);
  const { importFiles } = usePlayer();

  async function handleSelection(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    if (files.length === 0) return;
    setIsImporting(true);
    await importFiles(files);
    setIsImporting(false);
    event.target.value = "";
  }

  return (
    <>
      <input
        ref={inputRef}
        className="visually-hidden"
        type="file"
        accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg,.flac,.opus"
        multiple
        onChange={handleSelection}
      />
      <button className={compact ? "button button-secondary button-compact" : "button button-primary"} onClick={() => inputRef.current?.click()} disabled={isImporting}>
        {compact ? <Plus size={16} /> : <Upload size={17} />}
        <span>{isImporting ? "Importando…" : label}</span>
      </button>
    </>
  );
}
