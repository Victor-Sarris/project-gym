// Lembretes nos dias de treino (avisos agendados no próprio celular, funcionam sem internet)
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

import { muscleSummary } from "./muscles";
import { DayPlan } from "./types";

export interface ReminderSettings {
  enabled: boolean;
  hour: number;
  minute: number;
}

const KEY = "@ProjectGym:reminders";
const CHANNEL = "treinos";
export const remindersSupported = true;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

export async function getReminderSettings(): Promise<ReminderSettings> {
  const raw = await AsyncStorage.getItem(KEY).catch(() => null);
  return raw ? JSON.parse(raw) : { enabled: false, hour: 18, minute: 0 };
}

/** Salva e reagenda. Devolve false se a pessoa não deu permissão de notificação. */
export async function saveReminderSettings(settings: ReminderSettings, week?: DayPlan[]): Promise<boolean> {
  if (settings.enabled) {
    const current = await Notifications.getPermissionsAsync();
    const granted = current.granted || (await Notifications.requestPermissionsAsync()).granted;
    if (!granted) return false;
  }
  await AsyncStorage.setItem(KEY, JSON.stringify(settings));
  if (week) await syncReminders(week);
  else if (!settings.enabled) await Notifications.cancelAllScheduledNotificationsAsync();
  return true;
}

/** Agenda um aviso por semana em cada dia que tem treino planejado. */
export async function syncReminders(week: DayPlan[]): Promise<void> {
  try {
    const settings = await getReminderSettings();
    await Notifications.cancelAllScheduledNotificationsAsync();
    if (!settings.enabled) return;
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync(CHANNEL, {
        name: "Lembretes de treino",
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    }
    for (let i = 0; i < week.length; i++) {
      const exercises = week[i]?.exercises ?? [];
      if (!exercises.length) continue;
      await Notifications.scheduleNotificationAsync({
        content: {
          title: "Hora do treino",
          body: `Hoje: ${muscleSummary(exercises)} · ${exercises.length} ${exercises.length === 1 ? "exercício" : "exercícios"}`,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
          weekday: ((i + 1) % 7) + 1, // plano: 0 = segunda; aviso: 1 = domingo, 2 = segunda...
          hour: settings.hour,
          minute: settings.minute,
          channelId: CHANNEL,
        },
      });
    }
  } catch {
    // Sem permissão ou aparelho sem suporte: segue sem lembrete
  }
}
