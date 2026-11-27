"use client";

import type { ReactNode } from "react";
import { Sidebar } from "@/components/layout/Sidebar";
import { Topbar } from "@/components/layout/Topbar";
import { PlayerBar } from "@/components/player/PlayerBar";
import { usePlayer } from "@/features/playback/PlayerProvider";
import { X } from "lucide-react";

export function AppShell({ children }: { children: ReactNode }) {
  const { errorMessage, clearError } = usePlayer();
  return (
    <div className="app-shell">
      <Sidebar />
      <div className="main-column">
        <Topbar />
        <main className="page-content">{children}</main>
      </div>
      <PlayerBar />
      {errorMessage ? (
        <div className="toast-message" role="status">
          <span>{errorMessage}</span>
          <button onClick={clearError} aria-label="Fechar aviso"><X size={16} /></button>
        </div>
      ) : null}
    </div>
  );
}
