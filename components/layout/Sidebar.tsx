"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AudioLines, Heart, Home, Library, ListMusic, Plus, Search, Settings2, SlidersHorizontal } from "lucide-react";
import { usePlayer } from "@/features/playback/PlayerProvider";
import { ImportMusicButton } from "@/components/player/ImportMusicButton";

const navigation = [
  { label: "Início", href: "/", icon: Home },
  { label: "Buscar", href: "/search", icon: Search },
  { label: "Sua biblioteca", href: "/library", icon: Library },
  { label: "Playlists", href: "/playlists", icon: ListMusic },
];

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { tracks, playlists } = usePlayer();
  const [query, setQuery] = useState("");
  const favoriteCount = tracks.filter((track) => track.isFavorite).length;

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const term = query.trim();
    router.push(term ? `/search?q=${encodeURIComponent(term)}` : "/search");
  }

  return (
    <aside className="sidebar">
      <Link href="/" className="brand-lockup" aria-label="SONORA início">
        <span className="brand-mark"><AudioLines size={22} strokeWidth={2.2} /></span>
        <span className="brand-name">sonora<span>.</span></span>
      </Link>

      <form className="sidebar-search" onSubmit={submitSearch} role="search">
        <Search size={16} />
        <input aria-label="Buscar músicas" placeholder="Buscar" value={query} onChange={(event) => setQuery(event.target.value)} />
        <button type="submit" aria-label="Abrir busca"><SlidersHorizontal size={14} /></button>
      </form>

      <div className="sidebar-section">
        <p className="sidebar-label">MENU</p>
        <nav className="sidebar-nav" aria-label="Navegação principal">
          {navigation.map(({ label, href, icon: Icon }) => {
            const targetPath = href.split("?")[0];
            const active = targetPath === "/" ? pathname === "/" : pathname === targetPath || (targetPath === "/playlists" && pathname.startsWith("/playlists/"));
            return (
              <Link className={`nav-link ${active ? "active" : ""}`} href={href} key={label}>
                <Icon size={17} strokeWidth={1.9} />
                <span>{label}</span>
                {label === "Playlists" && playlists.length > 0 ? <span className="nav-count">{playlists.length}</span> : null}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="sidebar-playlists">
        <div className="sidebar-playlists-head">
          <p className="sidebar-label">SUA COLEÇÃO</p>
          <Link href="/playlists" className="sidebar-add-playlist" title="Criar ou ver playlists" aria-label="Abrir playlists"><Plus size={14} /></Link>
        </div>
        <Link href="/library" className={`sidebar-collection ${pathname === "/library" ? "active" : ""}`}><span className="collection-bars"><i /><i /><i /></span><span>Faixas importadas</span><span className="nav-count">{tracks.length || "—"}</span></Link>
        <Link href="/library?filter=favorites" className="sidebar-collection"><Heart size={14} /><span>Faixas curtidas</span>{favoriteCount > 0 ? <span className="nav-count">{favoriteCount}</span> : null}</Link>
        {playlists.length > 0 ? (
          <div className="sidebar-user-playlists" aria-label="Suas playlists">
            {playlists.slice(0, 6).map((playlist) => (
              <Link href={`/playlists/${playlist.id}`} className={`sidebar-collection sidebar-playlist-link ${pathname === `/playlists/${playlist.id}` ? "active" : ""}`} key={playlist.id} title={playlist.name}>
                <ListMusic size={14} /><span>{playlist.name}</span><small>{playlist.trackIds.length}</small>
              </Link>
            ))}
            {playlists.length > 6 ? <Link href="/playlists" className="sidebar-more-playlists">Ver todas ({playlists.length})</Link> : null}
          </div>
        ) : null}
        <div className="sidebar-import"><ImportMusicButton compact label="Importar músicas" /></div>
      </div>

      <div className="sidebar-bottom">
        <Link href="/settings" className={`nav-link settings-link ${pathname === "/settings" ? "active" : ""}`}>
          <Settings2 size={17} strokeWidth={1.8} /><span>Configurações</span>
        </Link>
      </div>
    </aside>
  );
}
