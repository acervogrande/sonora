"use client";

import { useEffect, useState, type FormEvent } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Search, ArrowLeft, ArrowRight } from "lucide-react";

const pageNames: Record<string, string> = {
  "/library": "Biblioteca / Todas as faixas",
  "/search": "Buscar / Sua coleção",
  "/settings": "SONORA / Configurações",
};

export function Topbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [dateLabel, setDateLabel] = useState("");

  useEffect(() => {
    setDateLabel(new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long" }).format(new Date()));
    if (pathname === "/search") setQuery(new URLSearchParams(window.location.search).get("q") ?? "");
    else setQuery("");
  }, [pathname]);

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleaned = query.trim();
    router.push(cleaned ? `/search?q=${encodeURIComponent(cleaned)}` : "/search");
  }

  return (
    <header className="topbar">
      <div className="topbar-history"><button type="button" onClick={() => router.back()} aria-label="Voltar"><ArrowLeft size={17} /></button><button type="button" onClick={() => router.forward()} aria-label="Avançar"><ArrowRight size={17} /></button></div>
      <div className="topbar-context"><span>{pageNames[pathname] ?? "SONORA"}</span></div>
      <form className="global-search" onSubmit={handleSearch} role="search">
        <Search size={16} />
        <input aria-label="Buscar na sua biblioteca" placeholder="O que você quer ouvir?" value={query} onChange={(event) => setQuery(event.target.value)} />
      </form>
    </header>
  );
}
