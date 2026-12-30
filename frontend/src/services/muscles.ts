// Chave do mapa muscular (backend/muscle_map) -> nome do grupo na biblioteca de exercícios
export const MUSCLE_KEY_TO_GROUP: Record<string, string> = {
  peitoral: "Peito",
  costas: "Costas",
  ombros: "Ombros",
  biceps: "Bíceps",
  triceps: "Tríceps",
  antebracos: "Antebraço",
  abdomen: "Abdômen",
  trapezio: "Trapézio",
  lombar: "Lombar",
  gluteos: "Glúteos",
  quadriceps: "Quadríceps",
  posterior_coxa: "Posterior de coxa",
  adutores: "Adutores",
  panturrilhas: "Panturrilhas",
};

// Mesmos nomes do cadastro de exercícios (backend/exercises/models.py)
export const CARDIO = "Cardio";
// Filtro da biblioteca: categoria "Calistenia" + tudo que é só com o peso do corpo
export const CALISTHENICS = "Calistenia";
// Grupos do filtro da biblioteca: cardio (corrida, bike, natação...) primeiro, para ser fácil de achar, e os músculos do mapa
export const MUSCLE_GROUPS = [CARDIO, ...Object.values(MUSCLE_KEY_TO_GROUP)];

// Mesmos nomes de equipamento da biblioteca (backend/exercises/data/biblioteca.json)
export const EQUIPMENTS = [
  "Barra",
  "Barra W",
  "Halteres",
  "Máquina",
  "Polia",
  "Smith",
  "Anilha",
  "Banco",
  "Bola suíça",
  "Peso corporal",
];

/** Grupos musculares de uma lista de exercícios, sem repetir: "Peito, Tríceps" */
export const muscleSummary = (exercises: { muscleGroup: string }[]) =>
  Array.from(new Set(exercises.map((e) => e.muscleGroup))).join(", ");
