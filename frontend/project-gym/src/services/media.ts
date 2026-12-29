import { API_URL } from "./api";

// Endereço do servidor sem o "/api/v1" (ex: http://127.0.0.1:8000)
const SERVER_ORIGIN = API_URL.replace(/\/api\/v\d+\/?$/, "");

// Links do Giphy apontam para uma página (ou um <iframe>), não para uma imagem.
// Aqui viram o endereço direto do GIF; os demais links http são usados como estão.
// Caminhos como /static/exercises/gifs/x.gif são arquivos do próprio backend.
export function getDemoImageUrl(url?: string | null): string | null {
  if (!url) return null;
  if (url.startsWith("/")) return SERVER_ORIGIN + url;

  const giphy = url.match(
    /giphy\.com\/(?:embed\/|gifs\/(?:[\w-]*-)?)([A-Za-z0-9]+)/,
  );
  if (giphy) return `https://media.giphy.com/media/${giphy[1]}/giphy.gif`;

  return /^https?:\/\/\S+$/.test(url) ? url : null;
}
