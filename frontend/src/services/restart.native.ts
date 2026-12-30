import { DevSettings } from "react-native";
import * as Updates from "expo-updates";

/** Reabre o app na hora. Usado ao trocar a cor: os estilos das telas são montados na abertura. */
export async function restartApp(): Promise<boolean> {
  if (__DEV__) {
    DevSettings.reload();
    return true;
  }
  try {
    await Updates.reloadAsync();
    return true;
  } catch {
    // Build sem expo-updates: a cor nova aparece na próxima vez que abrir o app
    return false;
  }
}
