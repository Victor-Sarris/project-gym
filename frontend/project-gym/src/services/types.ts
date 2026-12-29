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

export interface RegisterData {
  name: string;
  email: string;
  password: string;
  sex: Sex;
}
