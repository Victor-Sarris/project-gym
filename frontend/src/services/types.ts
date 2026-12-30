// Centralização de todas as tipagens do App
export type MuscleStatus = "untrained" | "recovering" | "trained";
export type Sex = "M" | "F";

export interface UserProfile {
  id: number;
  username: string;
  email: string;
  first_name: string;
  age: number | null;
  weight: number | null;
  height: number | null;
  sex: Sex;
  avatar: string | null;
  weekly_goal: number;
}

export interface MuscleData {
  name: string;
  status: MuscleStatus;
  lastTrained: string;
  exercises: number;
  volume: string;
}

export interface Exercise {
  id: string;
  exercise: number; // ID na biblioteca
  name: string;
  muscleGroup: string;
  sets: number;
  reps: string;
  weight: number;
  restTime: string;
  equipment: string;
  notes?: string;
  demonstration_url?: string;
  secondary_muscles?: string[];
  category?: string;
  description?: string;
  is_custom?: boolean;
  // Cardio (corrida, bike, natação...): meta em tempo e distância
  is_cardio?: boolean;
  duration_minutes?: number | null;
  distance_km?: number | null;
  // Isometria (prancha, L-sit...): "reps" é o tempo de cada série, como "30s"
  is_timed?: boolean;
}

// Exercício da biblioteca (GET /planning/library/)
export interface LibraryExercise {
  id: number;
  name: string;
  primary_muscle: string;
  secondary_muscles: string[];
  equipment: string;
  category: string;
  description: string;
  demonstration_url: string | null;
  is_custom?: boolean;
  is_cardio?: boolean;
  is_timed?: boolean;
}

export interface DayPlan {
  id: string;
  dayName: string;
  shortName: string;
  isRestDay: boolean;
  exercises: Exercise[];
}

export interface WorkoutRecord {
  id: number;
  date: string; // YYYY-MM-DD
  confirmed: boolean;
  duration_minutes: number | null;
  notes: string;
}

// --- Modo treino ---
export interface SessionSet {
  reps: string; // texto para dar para digitar
  weight: string;
  done: boolean;
}
export interface SessionExercise {
  exercise: number;
  name: string;
  muscleGroup: string;
  demonstration_url?: string | null;
  targetSets: number;
  targetReps: string;
  restTime: string;
  /** Isometria: cada série é em segundos (o campo reps guarda os segundos) */
  timed?: boolean;
  sets: SessionSet[];
  // Cardio: em vez de séries, tempo e distância
  cardio?: {
    duration: string;
    distance: string;
    targetDuration: number;
    targetDistance: number | null;
    done: boolean;
    // Cronômetro opcional (esteira, bike...): tempo acumulado e quando foi ligado
    timerMs?: number;
    timerStartedAt?: number | null;
  };
}
export interface WorkoutSession {
  date: string;
  startedAt: number;
  dayTitle: string;
  current: number;
  exercises: SessionExercise[];
}

// --- Evolução ---
export interface ProgressItem {
  exercise: number;
  name: string;
  primary_muscle: string;
  demonstration_url: string | null;
  sessions: number;
  last_date: string;
  last_weight: number;
  best_weight: number;
  is_cardio?: boolean;
  last_duration?: number;
  last_distance?: number | null;
  best_duration?: number;
  best_distance?: number;
  is_timed?: boolean;
  last_time?: number;
  best_time?: number;
}
export interface ProgressPoint {
  date: string;
  best_weight: number;
  best_reps: number;
  volume: number;
  total_reps: number;
  est_1rm: number;
  sets: { reps: number; weight: number }[];
}
export interface CardioPoint {
  date: string;
  duration: number;
  distance: number | null;
  pace: number | null; // minutos por km
}
export interface TimedPoint {
  date: string;
  best_time: number; // segundos
  total_time: number;
  extra_weight: number;
  sets: { seconds: number; weight: number }[];
}
export interface ProgressDetail {
  exercise: { id: number; name: string; primary_muscle: string; demonstration_url: string | null; is_cardio?: false; is_timed?: false };
  planned: { sets: number; reps: string; weight: number } | null;
  points: ProgressPoint[];
  record: { reps: number; weight: number; date: string } | null;
  suggestion: string | null;
}
export interface TimedProgressDetail {
  exercise: { id: number; name: string; primary_muscle: string; demonstration_url: string | null; is_cardio?: false; is_timed: true };
  planned: { sets: number; reps: string; weight: number } | null;
  points: TimedPoint[];
  record: { seconds: number; weight: number; date: string } | null;
  suggestion: string | null;
}
export interface CardioProgressDetail {
  exercise: { id: number; name: string; primary_muscle: string; demonstration_url: string | null; is_cardio: true };
  planned: { duration_minutes: number | null; distance_km: number | null } | null;
  points: CardioPoint[];
  record: { duration: number; distance: number | null; date: string } | null;
  suggestion: null;
}
export interface WeekSummary {
  weekly_goal: number;
  this_week: number;
  streak_weeks: number;
  best_streak_weeks: number;
}

// --- Treinos prontos ---
export interface WorkoutTemplate {
  id: string;
  name: string;
  level: string;
  description: string;
  days_per_week: number;
  days: { day: number; title: string; exercises: string[] }[];
}

// --- Corpo e medidas ---
export const MEASUREMENT_FIELDS = ["weight", "body_fat", "waist", "chest", "hip", "arm", "thigh"] as const;
export type MeasurementField = (typeof MEASUREMENT_FIELDS)[number];
export type BodyMeasurement = {
  id: number;
  date: string;
  notes: string;
  photo: string | null;
} & Record<MeasurementField, number | null>;

export interface RegisterData {
  name: string;
  email: string;
  password: string;
  sex: Sex;
}
