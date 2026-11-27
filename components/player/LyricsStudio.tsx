"use client";

import { useMemo, useState } from "react";

import {
  Check,
  Clock3,
  RotateCcw,
  Save,
  Trash2,
  X,
} from "lucide-react";

import { parseLrc } from "@/lib/audio/lrc";

type LyricsStudioTab = "sync" | "editor" | "manual";

type LyricsStudioProps = {
  lyrics: string;
  offsetMs: number;
  currentTime: number;
  onSave: (lyrics: string, offsetMs: number) => Promise<void>;
  onRemove: () => Promise<void>;
  onClose: () => void;
};

function formatOffset(value: number) {
  return `${value > 0 ? "+" : ""}${value} ms`;
}

function formatManualTime(seconds: number) {
  const centiseconds = Math.max(0, Math.round(seconds * 100));

  const minutes = Math.floor(centiseconds / 6000);
  const remainingSeconds = Math.floor(
    (centiseconds % 6000) / 100,
  );

  const fraction = centiseconds % 100;

  return `[${String(minutes).padStart(2, "0")}:${String(
    remainingSeconds,
  ).padStart(2, "0")}.${String(fraction).padStart(2, "0")}]`;
}

function formatDisplayTime(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remaining = Math.floor(seconds % 60);

  return `${minutes}:${String(remaining).padStart(2, "0")}`;
}

export function LyricsStudio({
  lyrics,
  offsetMs,
  currentTime,
  onSave,
  onRemove,
  onClose,
}: LyricsStudioProps) {
  const initialParsedLines = useMemo(
    () => parseLrc(lyrics),
    [lyrics],
  );

  const [activeTab, setActiveTab] =
    useState<LyricsStudioTab>("sync");

  const [localOffset, setLocalOffset] =
    useState(offsetMs);

  const [editorText, setEditorText] =
    useState(lyrics);

  const [manualText, setManualText] = useState(() => {
    if (initialParsedLines.length > 0) {
      return initialParsedLines.map((line) => line.text).join("\n");
    }

    return lyrics
      .split(/\r?\n/)
      .filter(
        (line) =>
          !/^\s*\[(?:ti|ar|al|by|offset):[^\]]*\]\s*$/i.test(line),
      )
      .join("\n")
      .trim();
  });

  const [manualTimes, setManualTimes] =
    useState<(number | null)[]>(() =>
      initialParsedLines.length > 0
        ? initialParsedLines.map((line) => line.time)
        : [],
    );

  const [isSaving, setIsSaving] = useState(false);

  const [feedback, setFeedback] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);

  const manualLines = useMemo(
    () =>
      manualText
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean),
    [manualText],
  );

  const validEditorLines = useMemo(
    () => parseLrc(editorText),
    [editorText],
  );

  const hasTimedLyrics = initialParsedLines.length > 0;

  const setManualContent = (value: string) => {
    const nextLines = value
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

    setManualText(value);

    setManualTimes((previous) =>
      nextLines.map((_, index) => previous[index] ?? null),
    );
  };

  const handleSave = async (
    nextLyrics: string,
    nextOffset: number,
    successMessage: string,
  ) => {
    setIsSaving(true);
    setError(null);
    setFeedback(null);

    try {
      await onSave(nextLyrics, nextOffset);

      setFeedback(successMessage);
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Não foi possível salvar as alterações.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveOffset = async () => {
    if (!hasTimedLyrics) {
      setError(
        "Esta letra ainda não possui timestamps. Utilize a sincronização manual.",
      );
      return;
    }

    await handleSave(
      lyrics,
      localOffset,
      "Ajuste de sincronização salvo.",
    );
  };

  const handleSaveEditor = async () => {
    if (validEditorLines.length === 0) {
      setError(
        "Não encontrei timestamps válidos. Utilize a aba MANUAL para sincronizar os versos.",
      );
      return;
    }

    await handleSave(
      editorText,
      localOffset,
      "Alterações nas letras salvas.",
    );
  };

  const handleSaveManual = async () => {
    if (manualLines.length === 0) {
      setError("Adicione pelo menos um verso.");
      return;
    }

    if (manualTimes.length !== manualLines.length) {
      setError("Confira os tempos de todos os versos.");
      return;
    }

    if (manualTimes.some((time) => time === null)) {
      setError(
        "Marque o tempo de todos os versos antes de salvar.",
      );
      return;
    }

    const times = manualTimes as number[];

    for (let index = 1; index < times.length; index += 1) {
      if (times[index] < times[index - 1]) {
        setError(
          "Os tempos precisam seguir a ordem dos versos. Marque novamente a partir do verso fora de ordem.",
        );
        return;
      }
    }

    const generatedLrc = manualLines
      .map(
        (line, index) =>
          `${formatManualTime(times[index])}${line}`,
      )
      .join("\n");

    // Os tempos manuais já são absolutos.
    // Portanto, zeramos o offset adicional.

    await handleSave(
      generatedLrc,
      0,
      `${manualLines.length} versos sincronizados e salvos.`,
    );
  };

  const handleRemove = async () => {
    if (!lyrics.trim()) {
      onClose();
      return;
    }

    const confirmed = window.confirm(
      "Deseja remover definitivamente as letras desta música do SONORA?",
    );

    if (!confirmed) return;

    setIsSaving(true);
    setError(null);

    try {
      await onRemove();
      onClose();
    } catch (removeError) {
      setError(
        removeError instanceof Error
          ? removeError.message
          : "Não foi possível remover as letras.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="lyrics-studio-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <section
        className="lyrics-studio-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="lyrics-studio-title"
      >
        <header className="lyrics-studio-header">
          <div>
            <span>SONORA / LYRICS ENGINE</span>
            <h2 id="lyrics-studio-title">Lyrics Studio</h2>
          </div>

          <button
            type="button"
            className="lyrics-studio-close"
            onClick={onClose}
            aria-label="Fechar Lyrics Studio"
          >
            <X size={18} />
          </button>
        </header>

        <nav
          className="lyrics-studio-tabs"
          aria-label="Ferramentas de letras"
        >
          <button
            type="button"
            className={activeTab === "sync" ? "is-active" : ""}
            onClick={() => {
              setActiveTab("sync");
              setError(null);
              setFeedback(null);
            }}
          >
            <Clock3 size={14} />
            SYNC
          </button>

          <button
            type="button"
            className={activeTab === "editor" ? "is-active" : ""}
            onClick={() => {
              setActiveTab("editor");
              setError(null);
              setFeedback(null);
            }}
          >
            EDITOR
          </button>

          <button
            type="button"
            className={activeTab === "manual" ? "is-active" : ""}
            onClick={() => {
              setActiveTab("manual");
              setError(null);
              setFeedback(null);
            }}
          >
            MANUAL SYNC
          </button>
        </nav>

        <div className="lyrics-studio-content">
          {activeTab === "sync" && (
            <section className="lyrics-studio-sync">
              <div className="lyrics-studio-description">
                <h3>Ajuste de sincronização</h3>
                <p>
                  Adiante ou atrase todos os versos sem alterar
                  os timestamps originais do arquivo.
                </p>
              </div>

              <div className="lyrics-offset-display">
                <span>GLOBAL LYRICS OFFSET</span>

                <strong>{formatOffset(localOffset)}</strong>
              </div>

              <div className="lyrics-offset-controls">
                {[-500, -100, 100, 500].map((amount) => (
                  <button
                    type="button"
                    key={amount}
                    onClick={() => {
                      setLocalOffset((value) =>
                        Math.max(
                          -60000,
                          Math.min(60000, value + amount),
                        ),
                      );

                      setError(null);
                      setFeedback(null);
                    }}
                  >
                    {amount > 0 ? "+" : ""}
                    {amount} ms
                  </button>
                ))}
              </div>

              <div className="lyrics-offset-actions">
                <button
                  type="button"
                  className="lyrics-studio-reset"
                  onClick={() => {
                    setLocalOffset(0);
                    setError(null);
                    setFeedback(null);
                  }}
                >
                  <RotateCcw size={14} />
                  RESETAR
                </button>

                <button
                  type="button"
                  className="lyrics-studio-save"
                  onClick={handleSaveOffset}
                  disabled={isSaving || !hasTimedLyrics}
                >
                  <Save size={14} />
                  SALVAR AJUSTE
                </button>
              </div>

              {!hasTimedLyrics && (
                <p className="lyrics-studio-hint">
                  Esta letra ainda não está sincronizada.
                  Utilize MANUAL SYNC para adicionar os tempos.
                </p>
              )}
            </section>
          )}

          {activeTab === "editor" && (
            <section className="lyrics-studio-editor">
              <div className="lyrics-studio-description">
                <h3>Editor de letras LRC</h3>
                <p>
                  Corrija os versos e os timestamps diretamente
                  no conteúdo da música.
                </p>
              </div>

              <textarea
                className="lyrics-editor-textarea"
                value={editorText}
                onChange={(event) => {
                  setEditorText(event.target.value);
                  setError(null);
                }}
                spellCheck={false}
                placeholder={"[00:05.00]Primeiro verso\n[00:10.00]Segundo verso"}
                aria-label="Editar conteúdo LRC"
              />

              <div className="lyrics-editor-information">
                <span>
                  {validEditorLines.length} versos com timestamps válidos
                </span>

                <span>FORMATO LRC</span>
              </div>

              <button
                type="button"
                className="lyrics-studio-save lyrics-studio-full-button"
                onClick={handleSaveEditor}
                disabled={isSaving || validEditorLines.length === 0}
              >
                <Save size={14} />
                SALVAR LETRAS EDITADAS
              </button>
            </section>
          )}

          {activeTab === "manual" && (
            <section className="lyrics-studio-manual">
              <div className="lyrics-studio-description">
                <h3>Sincronização manual</h3>
                <p>
                  Coloque um verso por linha. Reproduza a música
                  e clique em MARCAR QUANDO O VERSO FOR CANTADO.
                </p>
              </div>

              <textarea
                className="lyrics-manual-textarea"
                value={manualText}
                onChange={(event) =>
                  setManualContent(event.target.value)
                }
                placeholder={
                  "Primeiro verso da música\nSegundo verso da música\nTerceiro verso da música"
                }
                aria-label="Versos para sincronização manual"
              />

              <div className="lyrics-manual-list">
                {manualLines.map((line, index) => (
                  <div
                    className="lyrics-manual-row"
                    key={`${index}-${line.slice(0, 20)}`}
                  >
                    <span className="lyrics-manual-index">
                      {String(index + 1).padStart(2, "0")}
                    </span>

                    <span className="lyrics-manual-text">
                      {line}
                    </span>

                    <output>
                      {manualTimes[index] === null ||
                      manualTimes[index] === undefined
                        ? "--:--"
                        : formatDisplayTime(manualTimes[index]!)}
                    </output>

                    <button
                      type="button"
                      onClick={() => {
                        setManualTimes((previous) => {
                          const next = [...previous];

                          next[index] = Math.max(0, currentTime);

                          return next;
                        });

                        setError(null);
                        setFeedback(null);
                      }}
                      title="Marcar o tempo atual"
                      aria-label={`Marcar tempo do verso ${index + 1}`}
                    >
                      <Check size={13} />
                      MARCAR
                    </button>
                  </div>
                ))}
              </div>

              <div className="lyrics-manual-current-time">
                TEMPO ATUAL DA MÚSICA
                <strong>{formatDisplayTime(currentTime)}</strong>
              </div>

              <button
                type="button"
                className="lyrics-studio-save lyrics-studio-full-button"
                onClick={handleSaveManual}
                disabled={isSaving || manualLines.length === 0}
              >
                <Save size={14} />
                GERAR E SALVAR LRC
              </button>
            </section>
          )}
        </div>

        {(feedback || error) && (
          <p
            className={`lyrics-studio-feedback ${
              error ? "is-error" : "is-success"
            }`}
            role="status"
          >
            {error ?? feedback}
          </p>
        )}

        <footer className="lyrics-studio-footer">
          <button
            type="button"
            className="lyrics-studio-remove"
            onClick={handleRemove}
            disabled={isSaving || !lyrics.trim()}
          >
            <Trash2 size={14} />
            REMOVER LETRAS
          </button>

          <span>
            {isSaving ? "SALVANDO..." : "SONORA LOCAL STORAGE"}
          </span>
        </footer>
      </section>
    </div>
  );
}