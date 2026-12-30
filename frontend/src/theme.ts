import AsyncStorage from "@react-native-async-storage/async-storage";

// Cores e medidas usadas em todas as telas (tema escuro + uma cor de destaque que a pessoa escolhe no Perfil)

export type ThemeId = "verde" | "vermelho" | "azul";

/** Cor de destaque e os tons dela (botões, calendário, mapa muscular). O texto sobre o destaque é sempre escuro. */
const ACCENTS = {
  verde: {
    accent: "#A3FF47",
    accentSoft: "rgba(163, 255, 71, 0.12)",
    accentBorder: "rgba(163, 255, 71, 0.45)",
    accentTint: "#18200F", // fundo de série feita
    accentMid: "#4C6B2C", // barrinha de exercício começado
    accentDeep: "#1B7339", // dia treinado no calendário
    mapTrained: "#58A02B",
    mapRecovering: "#2E4F1C",
  },
  vermelho: {
    accent: "#FF2B45",
    accentSoft: "rgba(255, 43, 69, 0.13)",
    accentBorder: "rgba(255, 43, 69, 0.5)",
    accentTint: "#2B0E12",
    accentMid: "#7E1724",
    accentDeep: "#C8172F",
    mapTrained: "#E01E37",
    mapRecovering: "#5E1019",
  },
  azul: {
    accent: "#1E90FF",
    accentSoft: "rgba(30, 144, 255, 0.13)",
    accentBorder: "rgba(30, 144, 255, 0.5)",
    accentTint: "#0A1B2F",
    accentMid: "#154F8C",
    accentDeep: "#0F6AD6",
    mapTrained: "#1A7FF0",
    mapRecovering: "#0E3563",
  },
};

export const THEMES: { id: ThemeId; label: string; color: string }[] = [
  { id: "verde", label: "Verde", color: ACCENTS.verde.accent },
  { id: "vermelho", label: "Vermelho", color: ACCENTS.vermelho.accent },
  { id: "azul", label: "Azul", color: ACCENTS.azul.accent },
];

export const colors = {
  bg: "#101010",
  surface: "#181818",
  card: "#1E1E1E",
  cardPressed: "#262626",
  border: "#2A2A2A",
  ...ACCENTS.verde,
  onAccent: "#101010",
  text: "#FFFFFF",
  textMuted: "#B0B0B0",
  // #8A8A8A ainda tem contraste suficiente sobre o fundo escuro (o antigo #666 era fraco)
  textFaint: "#8A8A8A",
  danger: "#FF5A5A",
  dangerSoft: "rgba(255, 90, 90, 0.12)",
  overlay: "rgba(0, 0, 0, 0.65)",
};

const THEME_KEY = "@ProjectGym:theme";
let currentTheme: ThemeId = "verde";

/** Cor escolhida agora */
export const getTheme = () => currentTheme;

/** Troca a cor de destaque. Precisa rodar antes das telas carregarem, porque os estilos são montados uma vez só. */
export function applyTheme(id: ThemeId) {
  if (!(id in ACCENTS)) return;
  currentTheme = id;
  Object.assign(colors, ACCENTS[id]);
}

/** Aplica a cor salva no aparelho (padrão: verde). Usado na abertura do app, antes de carregar as telas. */
export async function loadSavedTheme() {
  try {
    const saved = await AsyncStorage.getItem(THEME_KEY);
    if (saved) applyTheme(saved as ThemeId);
  } catch {
    // Sem acesso ao armazenamento: fica no verde
  }
}

export const saveTheme = (id: ThemeId) => AsyncStorage.setItem(THEME_KEY, id);

export const radius = { sm: 10, md: 14, lg: 20, xl: 28, pill: 999 };

// Altura da barra de abas (sem contar a área segura de baixo do aparelho)
export const TAB_BAR_HEIGHT = 62;

// Tamanho mínimo confortável para tocar com o dedo
export const TOUCH = 44;

export const DAY_SHORT = ["SEG", "TER", "QUA", "QUI", "SEX", "SÁB", "DOM"];
export const DAY_FULL = [
  "Segunda-feira",
  "Terça-feira",
  "Quarta-feira",
  "Quinta-feira",
  "Sexta-feira",
  "Sábado",
  "Domingo",
];

/** Dia da semana do planejamento (0 = segunda ... 6 = domingo) */
export const weekdayIndex = (date = new Date()) => (date.getDay() + 6) % 7;

/** "2026-12-29" na data local (toISOString usa UTC e virava o dia às 21h no Brasil) */
export const dateKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
