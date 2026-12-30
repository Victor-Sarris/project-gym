import AsyncStorage from "@react-native-async-storage/async-storage";

import { DayPlan, ProgressItem, WorkoutSession } from "./types";
import { formatNumber } from "../components/ui";
import { dateKey } from "../theme";

// Treino em andamento fica salvo no aparelho: fechar o app (ou ficar sem internet) não perde nada
const KEY = "@ProjectGym:activeSession";

export const activeSession = {
  load: async (): Promise<WorkoutSession | null> => {
    const raw = await AsyncStorage.getItem(KEY).catch(() => null);
    return raw ? (JSON.parse(raw) as WorkoutSession) : null;
  },
  save: (session: WorkoutSession) => AsyncStorage.setItem(KEY, JSON.stringify(session)).catch(() => {}),
  clear: () => AsyncStorage.removeItem(KEY).catch(() => {}),
};

/** Primeiro número das repetições do plano: "8-12" -> "8", "15" -> "15". */
const firstNumber = (reps: string) => (reps.match(/\d+/) || ["10"])[0];

/** Monta o treino a partir do plano do dia, já com a carga da última vez quando existe. */
export function buildSession(day: DayPlan, title: string, progress: ProgressItem[] = []): WorkoutSession {
  const last = new Map(progress.map((p) => [p.exercise, p.last_weight]));
  return {
    date: dateKey(new Date()),
    startedAt: Date.now(),
    dayTitle: title,
    current: 0,
    exercises: day.exercises.map((e) => {
      if (e.is_cardio) {
        const duration = e.duration_minutes || 30;
        return {
          exercise: e.exercise,
          name: e.name,
          muscleGroup: e.muscleGroup,
          demonstration_url: e.demonstration_url,
          targetSets: 1,
          targetReps: e.reps,
          restTime: "",
          sets: [],
          cardio: {
            duration: String(duration),
            distance: e.distance_km ? formatNumber(e.distance_km) : "",
            targetDuration: duration,
            targetDistance: e.distance_km ?? null,
            done: false,
          },
        };
      }
      const weight = last.get(e.exercise) || Number(e.weight) || 0;
      return {
        exercise: e.exercise,
        name: e.name,
        muscleGroup: e.muscleGroup,
        demonstration_url: e.demonstration_url,
        targetSets: Math.max(1, Number(e.sets) || 1),
        targetReps: e.reps,
        restTime: e.restTime,
        timed: e.is_timed || undefined,
        sets: Array.from({ length: Math.max(1, Number(e.sets) || 1) }, () => ({
          reps: firstNumber(e.reps),
          weight: formatNumber(weight),
          done: false,
        })),
      };
    }),
  };
}

export const toNumber = (text: string) => Number((text || "0").replace(",", ".")) || 0;

/** Séries feitas, volume (kg × repetições) e minutos de cardio do treino. */
export function sessionTotals(session: WorkoutSession) {
  let sets = 0;
  let volume = 0;
  let cardioMinutes = 0;
  for (const ex of session.exercises) {
    if (ex.cardio) {
      if (ex.cardio.done) cardioMinutes += toNumber(ex.cardio.duration);
      continue;
    }
    for (const s of ex.sets) {
      if (!s.done) continue;
      sets += 1;
      // Isometria: "reps" são segundos, não entra no volume
      if (!ex.timed) volume += toNumber(s.reps) * toNumber(s.weight);
    }
  }
  return { sets, volume: Math.round(volume), cardioMinutes: Math.round(cardioMinutes) };
}
