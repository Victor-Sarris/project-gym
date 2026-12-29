import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";

const TAG = "modo-treino";

// Tela acesa durante o modo treino
export async function keepScreenOn() {
  await activateKeepAwakeAsync(TAG).catch(() => {});
}

export function allowScreenOff() {
  deactivateKeepAwake(TAG);
}
