import {
  BODY_COLORS,
  SLUG_TO_GROUP,
  STATUS_COLORS,
  type BodyFigure,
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
