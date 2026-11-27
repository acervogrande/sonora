"use client";

import { HardDrive, Info, ShieldCheck, Volume2 } from "lucide-react";
import { usePlayer } from "@/features/playback/PlayerProvider";

export default function SettingsPage() {
  const { tracks } = usePlayer();
  return (
    <div className="page-stack inner-page">
      <div className="page-title-row"><div><p className="eyebrow"><span className="eyebrow-line" /> PREFERENCES / 01</p><h1>Configurações<span>.</span></h1><p className="page-subtitle">Informações e preferências do seu SONORA.</p></div></div>
      <section className="settings-card"><div className="settings-card-icon"><HardDrive size={19} /></div><div className="settings-card-body"><h2>Armazenamento local</h2><p>Suas músicas são salvas no IndexedDB deste navegador. O áudio não é enviado a um servidor.</p><div className="settings-card-meta"><span>BIBLIOTECA</span><strong>{tracks.length} {tracks.length === 1 ? "faixa" : "faixas"}</strong></div></div><span className="settings-status">ATIVO</span></section>
      <section className="settings-card"><div className="settings-card-icon"><Volume2 size={19} /></div><div className="settings-card-body"><h2>Reprodução de áudio</h2><p>O player utiliza os recursos de áudio do navegador. A compatibilidade com formatos depende do navegador e do sistema operacional.</p><div className="settings-card-meta"><span>MOTOR</span><strong>HTML Audio + Web Audio API</strong></div></div><span className="settings-status">ATIVO</span></section>
      <section className="settings-card"><div className="settings-card-icon"><ShieldCheck size={19} /></div><div className="settings-card-body"><h2>Privacidade</h2><p>Nesta versão, não há conta, rastreamento ou envio dos arquivos de música. A biblioteca é vinculada ao perfil do navegador neste dispositivo.</p><div className="settings-card-meta"><span>ARMAZENAMENTO</span><strong>Neste dispositivo</strong></div></div><span className="settings-status">LOCAL</span></section>
      <div className="settings-disclaimer"><Info size={16} /><p>Importante: dados do site, perfil do navegador ou armazenamento local podem ser removidos pelo próprio navegador. Faça cópias dos arquivos originais para não depender apenas da biblioteca do SONORA.</p></div>
    </div>
  );
}
