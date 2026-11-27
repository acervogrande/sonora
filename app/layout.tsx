import type { Metadata } from "next";
import type { ReactNode } from "react";
import { PlayerProvider } from "@/features/playback/PlayerProvider";
import { AppShell } from "@/components/layout/AppShell";
import "./globals.css";

export const metadata: Metadata = {
  title: "SONORA",
  description: "Sua música, sua biblioteca, seu universo.",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body>
        <PlayerProvider>
          <AppShell>{children}</AppShell>
        </PlayerProvider>
      </body>
    </html>
  );
}
