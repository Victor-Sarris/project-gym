import { Platform } from "react-native";

// Versão web instalável (PWA): guarda o convite de instalação do Chrome/Android,
// que o navegador dispara uma vez só, logo que a página abre.
type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

let deferred: InstallPrompt | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((fn) => fn());

if (Platform.OS === "web" && typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault(); // a gente mostra o botão no Perfil
    deferred = event as InstallPrompt;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    notify();
  });
}

export const pwa = {
  /** Já está aberto como app (tela inicial), sem a barra do navegador */
  isStandalone: () =>
    Platform.OS === "web" &&
    typeof window !== "undefined" &&
    (window.matchMedia?.("(display-mode: standalone)").matches || (navigator as any).standalone === true),
  isIOS: () =>
    typeof navigator !== "undefined" &&
    (/iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)),
  canPrompt: () => deferred !== null,
  /** Abre o convite de instalação do navegador. Resolve true se o usuário aceitou. */
  install: async () => {
    if (!deferred) return false;
    const prompt = deferred;
    deferred = null;
    await prompt.prompt();
    const choice = await prompt.userChoice;
    notify();
    return choice.outcome === "accepted";
  },
  subscribe: (fn: () => void) => {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
};

// Service worker: guarda o app (HTML, JS, ícones e GIFs) para abrir mesmo sem internet.
// Só no site publicado; em desenvolvimento atrapalharia o recarregamento automático.
if (
  Platform.OS === "web" &&
  typeof window !== "undefined" &&
  "serviceWorker" in navigator &&
  !["localhost", "127.0.0.1"].includes(window.location.hostname)
) {
  // O código do app pode chegar depois do evento "load"; aí registra na hora
  const register = () => navigator.serviceWorker.register("/sw.js").catch(() => {});
  if (document.readyState === "complete") register();
  else window.addEventListener("load", register);
}
