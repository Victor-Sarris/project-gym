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

/** Estimativa em minutos: ~40 s por série + descanso entre séries + 5 min de aquecimento. */
export function estimateWorkoutMinutes(exercises: Exercise[]): number {
  if (!exercises.length) return 0;
  const seconds = exercises.reduce((total, e) => {
    const sets = Math.max(1, Number(e.sets) || 1);
    return total + sets * 40 + (sets - 1) * parseRestSeconds(e.restTime);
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
