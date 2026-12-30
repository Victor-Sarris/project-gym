import { Exercise } from "./types";

/** "1 min" -> 60, "90s" -> 90, "1:30" -> 90, "1m30" -> 90, "2" -> 120. Sem número -> 60. */
export function parseRestSeconds(text?: string): number {
  const t = (text || "").toLowerCase().replace(",", ".").trim();
  const clock = t.match(/^(\d+):(\d{1,2})$/);
  if (clock) return Number(clock[1]) * 60 + Number(clock[2]);

  const min = t.match(/(\d+(?:\.\d+)?)\s*m/);
  const sec = t.match(/(\d+)\s*s/) || t.match(/m\s*(\d+)\s*$/);
  if (min || sec) {
    return Math.round((min ? Number(min[1]) * 60 : 0) + (sec ? Number(sec[1]) : 0));
  }

  const n = Number(t);
  if (!t || Number.isNaN(n)) return 60;
  return n <= 10 ? n * 60 : n; // "2" = 2 minutos, "90" = 90 segundos
}

const num = (n: number) => String(Math.round(n * 100) / 100).replace(".", ",");

/** Meta do exercício em texto: "4 × 8-12" ou, no cardio, "30 min · 5 km". */
export function exerciseTarget(e: Pick<Exercise, "sets" | "reps" | "is_cardio" | "duration_minutes" | "distance_km">) {
  if (e.is_cardio) {
    const parts = [`${e.duration_minutes || 30} min`];
    if (e.distance_km) parts.push(`${num(e.distance_km)} km`);
    return parts.join(" · ");
  }
  return `${e.sets}×${e.reps}`;
}

/** 5.5 min/km -> "5:30/km" */
export function formatPace(minutesPerKm: number) {
  const total = Math.round(minutesPerKm * 60);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}/km`;
}

/** Estimativa em minutos: ~40 s por série + descanso entre séries + 5 min de aquecimento. Cardio: o tempo planejado. */
export function estimateWorkoutMinutes(exercises: Exercise[]): number {
  if (!exercises.length) return 0;
  const seconds = exercises.reduce((total, e) => {
    if (e.is_cardio) return total + (e.duration_minutes || 30) * 60;
    const sets = Math.max(1, Number(e.sets) || 1);
    const work = e.is_timed ? Number((e.reps || "").match(/\d+/)?.[0]) || 30 : 40;
    return total + sets * work + (sets - 1) * parseRestSeconds(e.restTime);
  }, 0);
  return Math.max(10, Math.round((seconds / 60 + 5) / 5) * 5);
}

/** 95 -> "1h 35min", 40 -> "40 min" */
export function formatMinutes(total: number): string {
  if (total < 60) return `${total} min`;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return m ? `${h}h ${m}min` : `${h}h`;
}
