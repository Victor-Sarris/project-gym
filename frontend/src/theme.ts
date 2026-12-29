// Cores e medidas usadas em todas as telas (tema escuro, destaque verde-limão)
export const colors = {
  bg: "#101010",
  surface: "#181818",
  card: "#1E1E1E",
  cardPressed: "#262626",
  border: "#2A2A2A",
  accent: "#A3FF47",
  accentSoft: "rgba(163, 255, 71, 0.12)",
  accentBorder: "rgba(163, 255, 71, 0.45)",
  onAccent: "#101010",
  text: "#FFFFFF",
  textMuted: "#B0B0B0",
  // #8A8A8A ainda tem contraste suficiente sobre o fundo escuro (o antigo #666 era fraco)
  textFaint: "#8A8A8A",
  danger: "#FF5A5A",
  dangerSoft: "rgba(255, 90, 90, 0.12)",
  overlay: "rgba(0, 0, 0, 0.65)",
};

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
