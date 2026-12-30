import {
  BODY_COLORS,
  SLUG_TO_GROUP,
  STATUS_COLORS,
  type BodyFigure,
  type BodySide,
  type MuscleGroup,
  type MuscleStatus,
} from "./muscleMap.data";

export type MuscleValue = MuscleStatus | { status?: MuscleStatus; name?: string };

export const GROUP_LABELS: Record<MuscleGroup, string> = {
  peitoral: "Peitoral",
  ombros: "Ombros",
  biceps: "Bíceps",
  triceps: "Tríceps",
  antebracos: "Antebraços",
  abdomen: "Abdômen",
  trapezio: "Trapézio",
  costas: "Costas",
  lombar: "Lombar",
  gluteos: "Glúteos",
  quadriceps: "Quadríceps",
  adutores: "Adutores",
  posterior_coxa: "Posterior de coxa",
  panturrilhas: "Panturrilhas",
};

export function statusOf(value?: MuscleValue): MuscleStatus {
  if (!value) return "untrained";
  if (typeof value === "string") return value;
  return value.status ?? "untrained";
}

export interface RenderedPart {
  key: string;
  d: string;
  group?: MuscleGroup;
  fill: string;
  stroke: string;
  strokeWidth: number;
}

/**
 * Calcula a cor de cada peça do corpo. Músculos treinados/selecionados vão para o fim
 * da lista para que o contorno deles fique por cima dos vizinhos.
 */
export function renderParts(
  figure: BodyFigure,
  muscleData: Record<string, MuscleValue>,
  selectedGroup?: string,
): RenderedPart[] {
  const parts = figure.parts.map(([slug, side, d], index) => {
    const group = SLUG_TO_GROUP[slug];
    const status = group ? statusOf(muscleData[group]) : "untrained";
    const active = status !== "untrained";
    const selected = !!group && group === selectedGroup;

    let rank = 0;
    if (active) rank = 1;
    if (selected) rank = 2;

    return {
      rank,
      part: {
        key: `${slug}-${side}-${index}`,
        d,
        group,
        fill: group ? STATUS_COLORS[status] : BODY_COLORS.part,
        stroke: selected ? BODY_COLORS.selected : active ? BODY_COLORS.outline : BODY_COLORS.muscleLine,
        strokeWidth: selected ? 9 : active ? 5 : 3,
      },
    };
  });
  return parts.sort((a, b) => a.rank - b.rank).map((p) => p.part);
}

// --- Vista de perto do músculo tocado ---

// De que lado o músculo aparece melhor (o tríceps e a panturrilha aparecem mais por trás)
const FOCUS_SIDE: Record<MuscleGroup, BodySide> = {
  peitoral: "front",
  ombros: "front",
  biceps: "front",
  antebracos: "front",
  abdomen: "front",
  quadriceps: "front",
  adutores: "front",
  trapezio: "back",
  costas: "back",
  lombar: "back",
  gluteos: "back",
  posterior_coxa: "back",
  triceps: "back",
  panturrilhas: "back",
};
// Braços: enquadra um braço só (o da esquerda de quem olha), como uma foto de perto
const ONE_ARM = new Set<MuscleGroup>(["biceps", "triceps", "antebracos"]);
export const FOCUS_ASPECT = 1.4; // largura / altura do quadro

type Box = [number, number, number, number]; // x1 y1 x2 y2

/** Retângulo que contém um path (os paths do desenho já estão em coordenadas absolutas). */
function pathBox(d: string): Box {
  const tokens = d.match(/[A-Za-z]|-?\d*\.?\d+(?:e-?\d+)?/g) ?? [];
  const box: Box = [Infinity, Infinity, -Infinity, -Infinity];
  let cmd = "M";
  let x = 0;
  let y = 0;
  let i = 0;
  const add = () => {
    box[0] = Math.min(box[0], x);
    box[1] = Math.min(box[1], y);
    box[2] = Math.max(box[2], x);
    box[3] = Math.max(box[3], y);
  };
  while (i < tokens.length) {
    if (/[A-Za-z]/.test(tokens[i])) {
      cmd = tokens[i++].toUpperCase();
      if (cmd === "Z") continue;
    }
    if (cmd === "H") x = parseFloat(tokens[i++]);
    else if (cmd === "V") y = parseFloat(tokens[i++]);
    else {
      x = parseFloat(tokens[i++]);
      y = parseFloat(tokens[i++]);
    }
    add();
  }
  return box;
}

const union = (a: Box | null, b: Box): Box =>
  a ? [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])] : b;

/** Qual desenho (frente/costas) e que pedaço dele mostrar para dar zoom no músculo. */
export function focusFrame(figures: Record<BodySide, BodyFigure>, group: MuscleGroup) {
  const side = FOCUS_SIDE[group];
  const figure = figures[side];
  const [vx, vy, vw, vh] = figure.viewBox.split(" ").map(Number);
  const boxes: Record<string, Box | null> = { left: null, right: null, common: null };
  for (const [slug, s, d] of figure.parts) {
    if (SLUG_TO_GROUP[slug] === group) boxes[s] = union(boxes[s], pathBox(d));
  }
  let box: Box | null;
  if (ONE_ARM.has(group) && boxes.left && boxes.right) {
    const l = boxes.left;
    const r = boxes.right;
    box = l[0] + l[2] < r[0] + r[2] ? l : r;
  } else {
    box = [boxes.left, boxes.right, boxes.common].reduce<Box | null>((acc, b) => (b ? union(acc, b) : acc), null);
  }
  if (!box) return { side, figure, viewBox: figure.viewBox };

  const w = box[2] - box[0];
  const h = box[3] - box[1];
  // O músculo ocupa uns 2/3 do quadro; nem tão perto que vire só verde, nem maior que o desenho
  // (num braço, mostra o braço quase inteiro, não só o músculo)
  const minWidth = ONE_ARM.has(group) ? 360 : 280;
  const W = Math.min(Math.max(w / 0.62, (h / 0.66) * FOCUS_ASPECT, minWidth), vw);
  const H = W / FOCUS_ASPECT;
  const x = Math.min(Math.max((box[0] + box[2]) / 2 - W / 2, vx), vx + vw - W);
  const y = Math.min(Math.max((box[1] + box[3]) / 2 - H / 2, vy), vy + vh - H);
  return { side, figure, viewBox: [x, y, W, H].map((n) => Math.round(n)).join(" ") };
}
