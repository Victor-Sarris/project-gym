// Tela acesa durante o modo treino (web: Screen Wake Lock, quando o navegador tem)
let lock: any = null;

export async function keepScreenOn() {
  try {
    lock = await (navigator as any).wakeLock?.request("screen");
  } catch {
    lock = null;
  }
}

export function allowScreenOff() {
  lock?.release?.().catch?.(() => {});
  lock = null;
}
