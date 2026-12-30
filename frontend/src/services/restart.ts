/** Recarrega o app. Usado ao trocar a cor: os estilos das telas são montados na abertura. */
export async function restartApp(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  window.location.reload();
  return true;
}
