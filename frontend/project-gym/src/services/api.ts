import axios, { AxiosError, InternalAxiosRequestConfig } from "axios";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  UserProfile,
  MuscleData,
  DayPlan,
  WorkoutRecord,
  RegisterData,
} from "./types";

// Mude para o IP da sua máquina se for testar no celular físico
export const API_URL =
  process.env.EXPO_PUBLIC_API_URL || "http://127.0.0.1:8000/api/v1";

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
    return err?.request
      ? "Não foi possível conectar ao servidor. Verifique se o backend está rodando."
      : fallback;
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
  },

  // --- PERFIL ---
  getProfile: async (): Promise<UserProfile> => {
    const response = await api.get("/users/profile/");
    return response.data;
  },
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
  getMuscleMap: async (): Promise<Record<string, MuscleData>> => {
    const response = await api.get("/muscle-map/");
    return response.data;
  },

  // --- BIBLIOTECA DE EXERCÍCIOS ---
  getExerciseLibrary: async (search = "", muscle = "", equipment = "") => {
    const response = await api.get("/planning/library/", {
      params: { search, muscle, equipment },
    });
    return response.data;
  },

  // --- PLANEJAMENTO (KANBAN) ---
  getWeeklyPlanning: async (): Promise<DayPlan[]> => {
    const response = await api.get("/planning/weekly/");
    return response.data;
  },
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
  getCalendar: async (
    month: number,
    year: number,
  ): Promise<WorkoutRecord[]> => {
    const response = await api.get("/tracking/calendar/", {
      params: { month, year },
    });
    return response.data;
  },
  confirmWorkout: async (
    date: string,
    durationMinutes: number | null,
  ): Promise<WorkoutRecord> => {
    const response = await api.post("/tracking/confirm/", {
      date,
      duration_minutes: durationMinutes,
    });
    return response.data;
  },
  undoWorkout: async (date: string): Promise<void> => {
    await api.delete("/tracking/confirm/", { params: { date } });
  },
};
