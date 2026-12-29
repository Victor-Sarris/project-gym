import AsyncStorage from "@react-native-async-storage/async-storage";
import { AppState, Platform } from "react-native";

// Funcionar sem internet (academia costuma ter sinal ruim):
// 1) toda leitura bem-sucedida fica guardada no aparelho e é usada quando a rede cai;
// 2) registros de treino e medidas feitos sem rede entram numa fila e são enviados depois.

const CACHE_PREFIX = "@ProjectGym:cache:";
const OUTBOX_KEY = "@ProjectGym:outbox";

export type PendingKind = "confirm" | "undo" | "session" | "measurement";
export interface PendingOp {
  id: string;
  kind: PendingKind;
  date: string; // um registro por dia: o mais novo substitui o anterior na fila
  payload: any;
  createdAt: number;
}

let offline = false;
let outbox: PendingOp[] = [];
let loaded: Promise<void> | null = null;
let runner: ((op: PendingOp) => Promise<void>) | null = null;
let flushing = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((fn) => fn());

function load() {
  loaded =
    loaded ??
    AsyncStorage.getItem(OUTBOX_KEY)
      .then((raw) => {
        outbox = raw ? JSON.parse(raw) : [];
        notify();
      })
      .catch(() => {});
  return loaded;
}

const persist = () => AsyncStorage.setItem(OUTBOX_KEY, JSON.stringify(outbox)).catch(() => {});

function setOffline(value: boolean) {
  if (offline !== value) {
    offline = value;
    notify();
  }
}

/** Erro de rede (sem resposta do servidor), diferente de um erro de validação. */
export function isNetworkError(error: any) {
  return !!error && !error.response && (!!error.request || error.code === "ECONNABORTED" || error.message === "Network Error");
}

export const network = {
  isOffline: () => offline,
  pending: () => outbox,
  subscribe: (fn: () => void) => {
    listeners.add(fn);
    load();
    return () => {
      listeners.delete(fn);
    };
  },
};

/** Busca no servidor; sem rede, devolve a última cópia salva no aparelho. */
export async function cached<T>(key: string, fetcher: () => Promise<T>): Promise<T> {
  try {
    const data = await fetcher();
    setOffline(false);
    AsyncStorage.setItem(CACHE_PREFIX + key, JSON.stringify(data)).catch(() => {});
    flushSoon();
    return data;
  } catch (error) {
    if (!isNetworkError(error)) throw error;
    setOffline(true);
    const raw = await AsyncStorage.getItem(CACHE_PREFIX + key).catch(() => null);
    if (raw) return JSON.parse(raw) as T;
    throw error;
  }
}

/** Envia agora; sem rede, guarda na fila e devolve o resultado esperado para a tela seguir normal. */
export async function sendOrQueue<T>(
  op: Omit<PendingOp, "id" | "createdAt">,
  send: () => Promise<T>,
  optimistic: () => T,
): Promise<{ result: T; queued: boolean }> {
  await load();
  try {
    const result = await send();
    setOffline(false);
    // Já enviou: tira da fila o que estava pendente para o mesmo dia
    if (dropFor(op.kind, op.date)) persist();
    notify();
    return { result, queued: false };
  } catch (error) {
    if (!isNetworkError(error)) throw error;
    setOffline(true);
    dropFor(op.kind, op.date);
    outbox.push({ ...op, id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, createdAt: Date.now() });
    await persist();
    notify();
    return { result: optimistic(), queued: true };
  }
}

// confirm/undo/session do mesmo dia se substituem; medida só substitui medida
function dropFor(kind: PendingKind, date: string) {
  const sameGroup = (k: PendingKind) => (kind === "measurement" ? k === "measurement" : k !== "measurement");
  const before = outbox.length;
  outbox = outbox.filter((o) => !(o.date === date && sameGroup(o.kind)));
  return outbox.length !== before;
}

export function setOutboxRunner(fn: (op: PendingOp) => Promise<void>) {
  runner = fn;
}

/** Tenta mandar a fila (na ordem em que foi criada). */
export async function flushOutbox() {
  await load();
  if (flushing || !runner || outbox.length === 0) return;
  flushing = true;
  try {
    while (outbox.length) {
      const op = outbox[0];
      try {
        await runner(op);
      } catch (error: any) {
        if (isNetworkError(error) || (error?.response?.status ?? 0) >= 500) {
          setOffline(isNetworkError(error));
          break; // tenta de novo mais tarde
        }
        // O servidor recusou (ex.: dado inválido): não adianta insistir
      }
      outbox = outbox.filter((o) => o.id !== op.id);
      await persist();
      notify();
    }
    if (!outbox.length) setOffline(false);
  } finally {
    flushing = false;
  }
}

let timer: ReturnType<typeof setTimeout> | null = null;
function flushSoon() {
  if (outbox.length && !timer) {
    timer = setTimeout(() => {
      timer = null;
      flushOutbox();
    }, 300);
  }
}

// Tenta de novo de tempos em tempos, quando o app volta para a frente e quando a rede volta (web)
setInterval(() => {
  if (outbox.length) flushOutbox();
}, 20000);
AppState.addEventListener("change", (state) => state === "active" && flushOutbox());
if (Platform.OS === "web" && typeof window !== "undefined") {
  window.addEventListener("online", () => flushOutbox());
  window.addEventListener("offline", () => setOffline(true));
}

/** Ao sair da conta: apaga as cópias e a fila (são da pessoa que saiu). */
export async function clearOfflineData() {
  const keys = await AsyncStorage.getAllKeys().catch(() => [] as readonly string[]);
  await AsyncStorage.multiRemove(keys.filter((k) => k.startsWith(CACHE_PREFIX) || k === OUTBOX_KEY)).catch(() => {});
  outbox = [];
  notify();
}

export const QUEUED_MESSAGE = "Salvo no aparelho. Envia sozinho quando a internet voltar.";
