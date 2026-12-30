import { useEffect, useState } from "react";

// Versão web (site e app instalado pela tela inicial): cada deploy na Vercel gera um arquivo
// de código com nome novo (entry-<hash>.js). Ao abrir e ao voltar para o app, compara o nome
// carregado com o do site publicado; se mudou, avisa que tem versão nova.
const CHECK_EVERY_MS = 10 * 60 * 1000;

const entryOf = (html: string) => html.match(/\/_expo\/static\/js\/web\/entry-[\w]+\.js/)?.[0] ?? null;

export function useAppUpdate() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (typeof document === "undefined" || ["localhost", "127.0.0.1"].includes(window.location.hostname)) return;
    const running = entryOf(document.documentElement.innerHTML);
    if (!running) return;
    let lastCheck = 0;

    const check = async () => {
      if (document.visibilityState !== "visible" || Date.now() - lastCheck < CHECK_EVERY_MS) return;
      lastCheck = Date.now();
      try {
        const html = await (await fetch("/", { cache: "no-store" })).text();
        const published = entryOf(html);
        if (published && published !== running) setReady(true);
      } catch {
        // Sem internet: tenta de novo depois
      }
    };

    check();
    document.addEventListener("visibilitychange", check);
    const id = setInterval(check, CHECK_EVERY_MS);
    return () => {
      document.removeEventListener("visibilitychange", check);
      clearInterval(id);
    };
  }, []);

  return { ready, apply: () => window.location.reload() };
}
