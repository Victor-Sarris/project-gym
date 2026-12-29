// Na versão web não dá para agendar avisos com o app fechado; os lembretes ficam no app do celular.
import { DayPlan } from "./types";

export interface ReminderSettings {
  enabled: boolean;
  hour: number;
  minute: number;
}

export const remindersSupported = false;

export async function getReminderSettings(): Promise<ReminderSettings> {
  return { enabled: false, hour: 18, minute: 0 };
}

export async function saveReminderSettings(_settings: ReminderSettings, _week?: DayPlan[]): Promise<boolean> {
  return false;
}

export async function syncReminders(_week: DayPlan[]): Promise<void> {}
