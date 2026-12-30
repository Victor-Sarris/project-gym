import axios, { AxiosError, InternalAxiosRequestConfig } from "axios";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  BodyMeasurement,
  CardioProgressDetail,
  DayPlan,
  LibraryExercise,
  MuscleData,
  ProgressDetail,
  ProgressItem,
  RegisterData,
  TimedProgressDetail,
  UserProfile,
  WeekSummary,
  WorkoutRecord,
  WorkoutTemplate,
} from "./types";
import { cached, clearOfflineData, network, PendingOp, sendOrQueue, setOutboxRunner } from "./offline";

// Mude para o IP da sua máquina se for testar no celular físico
// Sem a variável: no desenvolvimento usa o backend local; no app publicado (APK, atualização
// automática) usa o servidor de produção, para nunca sair um app apontando para 127.0.0.1
export const API_URL =
  process.env.EXPO_PUBLIC_API_URL ||
  (__DEV__ ? "http://127.0.0.1:8000/api/v1" : "https://project-gym-api.vercel.app/api/v1");

const TOKEN_KEY = "@ProjectGym:token";
const REFRESH_KEY = "@ProjectGym:refresh";

const api = axios.create({
  baseURL: API_URL,
  timeout: 15000,
});

// --- SESSÃO ---
let onSessionExpired: (() => void) | null = null;

/** Chamado quando o login expira e não dá para renovar (volta para a tela de login). */
export function setOnSessionExpired(callback: (() => void) | null) {
  onSessionExpired = callback;
}

export const session = {
  hasToken: async () => !!(await AsyncStorage.getItem(TOKEN_KEY)),
  save: async (access: string, refresh: string) => {
    await AsyncStorage.multiSet([
      [TOKEN_KEY, access],
      [REFRESH_KEY, refresh],
    ]);
  },
  clear: async () => {
    await AsyncStorage.multiRemove([TOKEN_KEY, REFRESH_KEY]);
  },
};

api.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem(TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Renova o token de acesso uma vez só, mesmo com várias requisições falhando juntas
let refreshing: Promise<string> | null = null;

async function refreshAccessToken(): Promise<string> {
  const refresh = await AsyncStorage.getItem(REFRESH_KEY);
  if (!refresh) throw new Error("Sem refresh token");
  const response = await axios.post(`${API_URL}/auth/token/refresh/`, {
    refresh,
  });
  await AsyncStorage.setItem(TOKEN_KEY, response.data.access);
  return response.data.access;
}

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as
      | (InternalAxiosRequestConfig & { _retried?: boolean })
      | undefined;
    const isAuthRoute = original?.url?.startsWith("/auth/");

    if (error.response?.status === 401 && original && !original._retried && !isAuthRoute) {
      original._retried = true;
      try {
        refreshing = refreshing ?? refreshAccessToken();
        const token = await refreshing;
        original.headers.Authorization = `Bearer ${token}`;
        return api(original);
      } catch {
        await session.clear();
        onSessionExpired?.();
      } finally {
        refreshing = null;
      }
    }
    return Promise.reject(error);
  },
);

/** Transforma a resposta de erro do Django em uma frase para mostrar ao usuário. */
export function getErrorMessage(error: unknown, fallback: string): string {
  const err = error as AxiosError<any>;
  if (!err?.response) {
    return err?.request ? "Sem conexão com a internet. Tente de novo quando a conexão voltar." : fallback;
  }
  const data = err.response.data;
  if (typeof data === "string") return fallback;
  if (data?.detail) return String(data.detail);
  if (data && typeof data === "object") {
    const first = Object.values(data)[0];
    if (Array.isArray(first) && first.length) return String(first[0]);
    if (typeof first === "string") return first;
  }
  return fallback;
}

export const apiService = {
  // --- AUTENTICAÇÃO ---
  login: async (username: string, password: string): Promise<void> => {
    const response = await api.post("/auth/login/", { username, password });
    await session.save(response.data.access, response.data.refresh);
  },
  register: async (data: RegisterData): Promise<UserProfile> => {
    const response = await api.post("/auth/register/", data);
    await session.save(response.data.access, response.data.refresh);
    return response.data.user;
  },
  logout: async (): Promise<void> => {
    await session.clear();
    await clearOfflineData();
  },
  /** Manda um código de 6 dígitos para o e-mail. */
  requestPasswordReset: async (email: string): Promise<string> => {
    const response = await api.post("/auth/password-reset/", { email });
    return response.data.detail;
  },
  /** Troca a senha com o código e já entra no app. */
  confirmPasswordReset: async (email: string, code: string, password: string): Promise<void> => {
    const response = await api.post("/auth/password-reset/confirm/", { email, code, password });
    await session.save(response.data.access, response.data.refresh);
  },

  // --- PERFIL ---
  getProfile: (): Promise<UserProfile> =>
    cached("profile", async () => (await api.get("/users/profile/")).data),
  updateProfile: async (data: Partial<UserProfile>): Promise<UserProfile> => {
    const response = await api.patch("/users/profile/", data);
    return response.data;
  },
  uploadAvatar: async (dataUrl: string): Promise<UserProfile> => {
    const response = await api.post("/users/profile/avatar/", { image: dataUrl });
    return response.data;
  },
  removeAvatar: async (): Promise<UserProfile> => {
    const response = await api.delete("/users/profile/avatar/");
    return response.data;
  },

  // --- MAPA MUSCULAR ---
  getMuscleMap: (): Promise<Record<string, MuscleData>> =>
    cached("muscle-map", async () => (await api.get("/muscle-map/")).data),

  // --- BIBLIOTECA DE EXERCÍCIOS ---
  getExerciseLibrary: (): Promise<LibraryExercise[]> =>
    cached("library", async () => (await api.get("/planning/library/")).data),
  createCustomExercise: async (data: {
    name: string;
    primary_muscle: string;
    secondary_muscles: string[];
    equipment: string;
    description: string;
    /** "time": cada série é em segundos (prancha, isometria) */
    measure?: "reps" | "time";
    image?: string;
  }): Promise<LibraryExercise> => (await api.post("/exercises/", data)).data,
  deleteCustomExercise: async (id: number): Promise<void> => {
    await api.delete(`/exercises/${id}/`);
  },

  // --- TREINOS PRONTOS ---
  getTemplates: (): Promise<WorkoutTemplate[]> =>
    cached("templates", async () => (await api.get("/planning/templates/")).data),
  applyTemplate: async (id: string, mode: "replace" | "add"): Promise<DayPlan[]> =>
    (await api.post(`/planning/templates/${id}/apply/`, { mode })).data,

  // --- PLANEJAMENTO (KANBAN) ---
  getWeeklyPlanning: (): Promise<DayPlan[]> =>
    cached("weekly", async () => (await api.get("/planning/weekly/")).data),
  saveExercise: async (dayId: string, exercise: any): Promise<any> => {
    const response = await api.post("/planning/exercises/", {
      ...exercise,
      day_of_week: dayId,
    });
    return response.data;
  },
  updatePlannedExercise: async (id: string, data: any): Promise<any> => {
    const response = await api.patch(`/planning/exercises/${id}/`, data);
    return response.data;
  },
  deleteExercise: async (exerciseId: string): Promise<void> => {
    await api.delete(`/planning/exercises/${exerciseId}/`);
  },
  moveExercise: async (
    exerciseId: string,
    targetDay: string,
  ): Promise<void> => {
    await api.post(`/planning/exercises/${exerciseId}/move/`, {
      day_of_week: targetDay,
    });
  },
  /** Muda a posição do exercício dentro do dia (0 = primeiro). */
  reorderExercise: async (exerciseId: string, position: number): Promise<void> => {
    await api.post(`/planning/exercises/${exerciseId}/move/`, { position });
  },

  // --- CALENDÁRIO ---
  getCalendar: async (month: number, year: number): Promise<WorkoutRecord[]> => {
    const records: WorkoutRecord[] = await cached(
      `calendar-${year}-${month}`,
      async () => (await api.get("/tracking/calendar/", { params: { month, year } })).data,
    );
    // O que ainda está na fila (sem internet) já aparece no calendário
    const prefix = `${year}-${String(month).padStart(2, "0")}-`;
    const byDate = new Map(records.map((r) => [r.date, r]));
    for (const op of network.pending()) {
      if (!op.date.startsWith(prefix) || op.kind === "measurement") continue;
      if (op.kind === "undo") byDate.delete(op.date);
      else byDate.set(op.date, fakeRecord(op.date, op.payload.duration_minutes));
    }
    return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
  },
  confirmWorkout: async (date: string, durationMinutes: number | null) => {
    const payload = { date, duration_minutes: durationMinutes };
    return sendOrQueue(
      { kind: "confirm", date, payload },
      async (): Promise<WorkoutRecord> => (await api.post("/tracking/confirm/", payload)).data,
      () => fakeRecord(date, durationMinutes),
    );
  },
  undoWorkout: async (date: string) =>
    sendOrQueue(
      { kind: "undo", date, payload: { date } },
      async () => {
        await api.delete("/tracking/confirm/", { params: { date } });
      },
      () => undefined,
    ),
  /** Treino do modo treino (só as séries feitas). */
  saveSession: async (payload: {
    date: string;
    duration_minutes: number;
    exercises: {
      exercise: number;
      sets: { reps: number; weight: number }[];
      duration_minutes?: number;
      distance_km?: number | null;
    }[];
  }) =>
    sendOrQueue(
      { kind: "session", date: payload.date, payload },
      async (): Promise<WorkoutRecord> => (await api.post("/tracking/sessions/", payload)).data,
      () => fakeRecord(payload.date, payload.duration_minutes),
    ),

  // --- EVOLUÇÃO E META ---
  getProgressList: (): Promise<ProgressItem[]> =>
    cached("progress", async () => (await api.get("/tracking/progress/")).data),
  getProgress: (exerciseId: number): Promise<ProgressDetail | CardioProgressDetail | TimedProgressDetail> =>
    cached(`progress-${exerciseId}`, async () => (await api.get(`/tracking/progress/${exerciseId}/`)).data),
  getSummary: (): Promise<WeekSummary> =>
    cached("summary", async () => (await api.get("/tracking/summary/")).data),

  // --- CORPO E MEDIDAS ---
  getMeasurements: async (): Promise<BodyMeasurement[]> => {
    const items: BodyMeasurement[] = await cached(
      "measurements",
      async () => (await api.get("/body/measurements/")).data,
    );
    const byDate = new Map(items.map((m) => [m.date, m]));
    for (const op of network.pending()) {
      if (op.kind === "measurement") byDate.set(op.date, { ...byDate.get(op.date), ...op.payload, id: -1, photo: null });
    }
    return [...byDate.values()].sort((a, b) => b.date.localeCompare(a.date));
  },
  saveMeasurement: async (payload: Partial<BodyMeasurement> & { date: string }) =>
    sendOrQueue(
      { kind: "measurement", date: payload.date, payload },
      async (): Promise<BodyMeasurement> => (await api.post("/body/measurements/", payload)).data,
      () => ({ id: -1, photo: null, notes: "", ...payload }) as BodyMeasurement,
    ),
  uploadMeasurementPhoto: async (id: number, dataUrl: string): Promise<BodyMeasurement> =>
    (await api.post(`/body/measurements/${id}/photo/`, { image: dataUrl })).data,
  deleteMeasurement: async (id: number): Promise<void> => {
    await api.delete(`/body/measurements/${id}/`);
  },
};

function fakeRecord(date: string, duration: number | null): WorkoutRecord {
  return { id: -1, date, confirmed: true, duration_minutes: duration, notes: "" };
}

// Quem envia a fila quando a internet volta
setOutboxRunner(async (op: PendingOp) => {
  if (op.kind === "confirm") await api.post("/tracking/confirm/", op.payload);
  else if (op.kind === "undo") {
    await api.delete("/tracking/confirm/", { params: { date: op.date } }).catch((error) => {
      if (error?.response?.status !== 404) throw error; // já não existia: tudo certo
    });
  } else if (op.kind === "session") await api.post("/tracking/sessions/", op.payload);
  else if (op.kind === "measurement") await api.post("/body/measurements/", op.payload);
});
