import { useEffect, useRef } from "react";
import { AppState } from "react-native";
import * as Updates from "expo-updates";

// App de celular: as atualizações chegam pelo EAS Update (publicadas a cada push, ver
// .github/workflows/app-update.yml). O app já procura ao abrir e baixa em segundo plano;
// aqui também procura ao voltar para o app (no máximo a cada 15 min) e avisa quando a nova
// versão já está baixada. Se a pessoa não tocar em "Atualizar", ela entra na próxima abertura.
const CHECK_EVERY_MS = 15 * 60 * 1000;

export function useAppUpdate() {
  const { isUpdatePending } = Updates.useUpdates();
  const lastCheck = useRef(Date.now());

  useEffect(() => {
    if (!Updates.isEnabled) return; // Expo Go e desenvolvimento
    const sub = AppState.addEventListener("change", async (state) => {
      if (state !== "active" || Date.now() - lastCheck.current < CHECK_EVERY_MS) return;
      lastCheck.current = Date.now();
      try {
        const result = await Updates.checkForUpdateAsync();
        if (result.isAvailable) await Updates.fetchUpdateAsync();
      } catch {
        // Sem internet ou servidor fora: tenta de novo na próxima vez
      }
    });
    return () => sub.remove();
  }, []);

  return {
    ready: Updates.isEnabled && isUpdatePending,
    apply: () => {
      Updates.reloadAsync().catch(() => {});
    },
  };
}
