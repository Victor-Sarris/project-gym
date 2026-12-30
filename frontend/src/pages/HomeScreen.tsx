import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Avatar from "../components/Avatar";
import BottomSheet from "../components/BottomSheet";
import MuscleFocus from "../components/MuscleFocus";
import MuscleMap from "../components/MuscleMap";
import { STATUS_COLORS } from "../components/muscleMap.data";
import { Button, OfflineNotice, Stepper, textStyles, useBottomSpace, useToast } from "../components/ui";
import { sessionTotals } from "../services/activeSession";
import { apiService, getErrorMessage } from "../services/api";
import { confirmAction, showAlert } from "../services/alert";
import { MUSCLE_KEY_TO_GROUP, muscleSummary } from "../services/muscles";
import { QUEUED_MESSAGE } from "../services/offline";
import { syncReminders } from "../services/reminders";
import { DayPlan, MuscleData, UserProfile, WeekSummary, WorkoutSession } from "../services/types";
import { estimateWorkoutMinutes, exerciseTarget, formatMinutes } from "../services/workout";
import { colors, DAY_SHORT, dateKey, radius, weekdayIndex } from "../theme";

const MONTHS = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];
const WEEKDAYS = ["Domingo", "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado"];

const greeting = (hour: number) => (hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite");

/** Datas (AAAA-MM-DD) de segunda a domingo da semana atual */
function currentWeekKeys(now: Date) {
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - weekdayIndex(now));
  return Array.from({ length: 7 }, (_, i) =>
    dateKey(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i)),
  );
}

/** "3 séries feitas · 30 min de cardio" */
const activeSummary = (session: WorkoutSession) => {
  const t = sessionTotals(session);
  const parts = [];
  if (t.sets || !t.cardioMinutes) parts.push(`${t.sets} ${t.sets === 1 ? "série feita" : "séries feitas"}`);
  if (t.cardioMinutes) parts.push(`${t.cardioMinutes} min de cardio`);
  return parts.join(" · ");
};

interface HomeScreenProps {
  /** Versão nova do app já disponível: mostra o aviso com "Atualizar" */
  appUpdate: { ready: boolean; apply: () => void };
  /** Treino em andamento no modo treino (se houver) */
  activeWorkout: WorkoutSession | null;
  onStartWorkout: (day: number) => void;
  onResumeWorkout: () => void;
  onOpenProfile: () => void;
  /** Abre a aba Treinos num dia (0 = segunda) ou com a biblioteca filtrada por um grupo */
  onOpenPlanner: (intent: { day?: number; muscle?: string }) => void;
  onOpenHistory: () => void;
}

export default function HomeScreen({
  appUpdate,
  activeWorkout,
  onStartWorkout,
  onResumeWorkout,
  onOpenProfile,
  onOpenPlanner,
  onOpenHistory,
}: HomeScreenProps) {
  const insets = useSafeAreaInsets();
  const bottomSpace = useBottomSpace();
  const { toast, showToast } = useToast();

  const [user, setUser] = useState<UserProfile | null>(null);
  const [muscleData, setMuscleData] = useState<Record<string, MuscleData>>({});
  const [week, setWeek] = useState<DayPlan[]>([]);
  // Treinos confirmados nesta semana: data -> minutos
  const [done, setDone] = useState<Map<string, number | null>>(new Map());
  const [summary, setSummary] = useState<WeekSummary | null>(null);
  const [selectedMuscleId, setSelectedMuscleId] = useState("peitoral");
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [finishOpen, setFinishOpen] = useState(false);
  const [duration, setDuration] = useState("45");
  const [isSaving, setIsSaving] = useState(false);

  const now = new Date();
  const todayIndex = weekdayIndex(now);
  const todayKey = dateKey(now);
  const weekKeys = currentWeekKeys(now);

  const load = useCallback(async () => {
    const months = Array.from(new Set(weekKeys.map((k) => k.slice(0, 7)))); // a semana pode cruzar dois meses
    const [profile, map, plan, ...calendars] = await Promise.all([
      apiService.getProfile(),
      apiService.getMuscleMap(),
      apiService.getWeeklyPlanning(),
      ...months.map((m) => apiService.getCalendar(Number(m.slice(5, 7)), Number(m.slice(0, 4)))),
    ]);
    setUser(profile);
    setMuscleData(map);
    setWeek(plan);
    syncReminders(plan);
    apiService.getSummary().then(setSummary).catch(() => {});
    setDone(
      new Map(
        calendars
          .flat()
          .filter((r) => r.confirmed && weekKeys.includes(r.date))
          .map((r) => [r.date, r.duration_minutes] as [string, number | null]),
      ),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [todayKey]);

  useEffect(() => {
    load()
      .catch((error) => {
        if (error?.response?.status !== 401) {
          showAlert("Erro de conexão", "Não foi possível carregar seus dados. Verifique sua internet.");
        }
      })
      .finally(() => setIsLoading(false));
  }, [load]);

  const refresh = async () => {
    setIsRefreshing(true);
    try {
      await load();
    } catch {
      showAlert("Erro de conexão", "Não foi possível atualizar.");
    } finally {
      setIsRefreshing(false);
    }
  };

  if (isLoading) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    );
  }

  const todayPlan = week[todayIndex]?.exercises ?? [];
  const estimate = estimateWorkoutMinutes(todayPlan);
  const doneToday = done.has(todayKey);
  const doneMinutes = done.get(todayKey);
  const goal = summary?.weekly_goal ?? user?.weekly_goal ?? 3;
  // A semana atual só conta na sequência quando a meta é batida
  const streak = summary ? summary.streak_weeks + (done.size >= goal && summary.this_week < goal ? 1 : 0) : 0;
  const selectedMuscle = muscleData[selectedMuscleId];
  const firstName = user?.first_name?.split(" ")[0] || "atleta";

  const openFinish = () => {
    setDuration(String(estimate || 45));
    setFinishOpen(true);
  };

  const finishWorkout = async () => {
    const minutes = parseInt(duration, 10);
    if (isNaN(minutes) || minutes < 1 || minutes > 600) {
      return showAlert("Atenção", "A duração deve ficar entre 1 e 600 minutos.");
    }
    setIsSaving(true);
    try {
      const { result, queued } = await apiService.confirmWorkout(todayKey, minutes);
      setDone((prev) => new Map(prev).set(result.date, result.duration_minutes));
      setFinishOpen(false);
      showToast(queued ? QUEUED_MESSAGE : "Treino registrado. Mandou bem!");
      if (!queued) {
        apiService.getMuscleMap().then(setMuscleData).catch(() => {});
        apiService.getSummary().then(setSummary).catch(() => {});
      }
    } catch (error) {
      showAlert("Erro", getErrorMessage(error, "Não foi possível registrar o treino."));
    } finally {
      setIsSaving(false);
    }
  };

  const undoToday = async () => {
    const ok = await confirmAction("Desfazer", "Tirar o registro do treino de hoje?", "Desfazer");
    if (!ok) return;
    try {
      const { queued } = await apiService.undoWorkout(todayKey);
      setDone((prev) => {
        const next = new Map(prev);
        next.delete(todayKey);
        return next;
      });
      if (queued) showToast(QUEUED_MESSAGE);
      else {
        apiService.getMuscleMap().then(setMuscleData).catch(() => {});
        apiService.getSummary().then(setSummary).catch(() => {});
      }
    } catch (error) {
      showAlert("Erro", getErrorMessage(error, "Não foi possível desfazer."));
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 14, paddingBottom: bottomSpace + 24 }]}
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={refresh} tintColor={colors.accent} colors={[colors.accent]} />
        }
      >
        {/* Cabeçalho */}
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.date}>
              {WEEKDAYS[now.getDay()]}, {now.getDate()} de {MONTHS[now.getMonth()]}
            </Text>
            <Text style={styles.hello} numberOfLines={1}>
              {greeting(now.getHours())}, {firstName}
            </Text>
            <OfflineNotice />
          </View>
          <TouchableOpacity onPress={onOpenProfile} accessibilityRole="button" accessibilityLabel="Abrir perfil" hitSlop={8}>
            <Avatar uri={user?.avatar} name={user?.first_name || user?.username} size={46} />
          </TouchableOpacity>
        </View>

        {/* Versão nova do app */}
        {appUpdate.ready && (
          <TouchableOpacity
            style={styles.updateBanner}
            onPress={appUpdate.apply}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Atualizar o app para a versão nova"
          >
            <Ionicons name="sparkles" size={20} color={colors.accent} />
            <View style={{ flex: 1 }}>
              <Text style={styles.activeTitle}>Versão nova do app</Text>
              <Text style={styles.activeMeta}>Toque para atualizar agora</Text>
            </View>
            <Text style={styles.activeAction}>Atualizar</Text>
          </TouchableOpacity>
        )}

        {/* Treino em andamento (modo treino minimizado) */}
        {activeWorkout && (
          <TouchableOpacity
            style={styles.activeBanner}
            onPress={onResumeWorkout}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Continuar o treino em andamento"
          >
            <View style={styles.activeIcon}>
              <Ionicons name="barbell" size={20} color={colors.onAccent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.activeTitle}>Treino em andamento</Text>
              <Text style={styles.activeMeta} numberOfLines={1}>
                {activeWorkout.dayTitle} · {activeSummary(activeWorkout)}
              </Text>
            </View>
            <Text style={styles.activeAction}>Continuar</Text>
          </TouchableOpacity>
        )}

        {/* Treino de hoje */}
        <View style={[styles.todayCard, doneToday && styles.todayCardDone]}>
          <View style={styles.todayTop}>
            <Text style={textStyles.section}>Treino de hoje</Text>
            {doneToday && (
              <View style={styles.donePill}>
                <Ionicons name="checkmark-circle" size={16} color={colors.onAccent} />
                <Text style={styles.donePillText}>
                  Concluído{doneMinutes ? ` · ${formatMinutes(doneMinutes)}` : ""}
                </Text>
              </View>
            )}
          </View>

          {todayPlan.length > 0 ? (
            <>
              <Text style={styles.todayTitle}>{muscleSummary(todayPlan)}</Text>
              <Text style={styles.todayMeta}>
                {todayPlan.length} {todayPlan.length === 1 ? "exercício" : "exercícios"} · ~{estimate} min
              </Text>
              <View style={styles.todayList}>
                {todayPlan.slice(0, 3).map((e) => (
                  <View key={e.id} style={styles.todayItem}>
                    <View style={styles.bullet} />
                    <Text style={styles.todayItemText} numberOfLines={1}>
                      {e.name}
                    </Text>
                    <Text style={styles.todayItemSets}>
                      {exerciseTarget(e)}
                    </Text>
                  </View>
                ))}
                {todayPlan.length > 3 && (
                  <Text style={styles.more}>
                    + {todayPlan.length - 3} {todayPlan.length - 3 === 1 ? "exercício" : "exercícios"}
                  </Text>
                )}
              </View>
            </>
          ) : (
            <>
              <Text style={styles.todayTitle}>Dia de descanso</Text>
              <Text style={styles.todayMeta}>Nada planejado para hoje. Recuperar também é treino.</Text>
            </>
          )}

          <View style={styles.todayActions}>
            {todayPlan.length > 0 && doneToday ? (
              <>
                <Button
                  label="Ver treino"
                  variant="secondary"
                  onPress={() => onOpenPlanner({ day: todayIndex })}
                  style={{ flex: 1 }}
                />
                <Button label="Desfazer" variant="ghost" onPress={undoToday} style={{ flex: 1 }} />
              </>
            ) : todayPlan.length > 0 ? (
              <View style={{ flex: 1, gap: 10 }}>
                <Button
                  label={activeWorkout ? "Continuar treino" : "Começar treino"}
                  icon="play"
                  onPress={() => (activeWorkout ? onResumeWorkout() : onStartWorkout(todayIndex))}
                />
                <View style={{ flexDirection: "row", gap: 10 }}>
                  <Button
                    label="Ver treino"
                    variant="secondary"
                    compact
                    onPress={() => onOpenPlanner({ day: todayIndex })}
                    style={{ flex: 1 }}
                  />
                  <Button label="Já treinei" variant="secondary" compact icon="checkmark" onPress={openFinish} style={{ flex: 1 }} />
                </View>
              </View>
            ) : (
              <>
                <Button
                  label="Planejar"
                  variant="secondary"
                  icon="add"
                  onPress={() => onOpenPlanner({ day: todayIndex })}
                  style={{ flex: 1 }}
                />
                {doneToday ? (
                  <Button label="Desfazer" variant="ghost" onPress={undoToday} style={{ flex: 1 }} />
                ) : (
                  <Button label="Treinei hoje" variant="secondary" onPress={openFinish} style={{ flex: 1 }} />
                )}
              </>
            )}
          </View>
        </View>

        {/* Semana */}
        <TouchableOpacity style={styles.weekCard} onPress={onOpenHistory} activeOpacity={0.8}>
          <View style={styles.weekTop}>
            <Text style={textStyles.section}>Esta semana</Text>
            <Text style={[styles.weekCount, done.size >= goal && { color: colors.accent }]}>
              {done.size} de {goal} {goal === 1 ? "treino" : "treinos"}
            </Text>
          </View>
          <View style={styles.goalTrack}>
            <View style={[styles.goalFill, { width: `${Math.min(100, (100 * done.size) / goal)}%` }]} />
          </View>
          <View style={styles.weekRow}>
            {weekKeys.map((key, i) => {
              const isDone = done.has(key);
              const planned = (week[i]?.exercises.length ?? 0) > 0;
              const isToday = key === todayKey;
              return (
                <View key={key} style={styles.weekDay}>
                  <View
                    style={[
                      styles.weekDot,
                      planned && styles.weekDotPlanned,
                      isDone && styles.weekDotDone,
                      isToday && !isDone && styles.weekDotToday,
                    ]}
                  >
                    {isDone ? (
                      <Ionicons name="checkmark" size={16} color={colors.onAccent} />
                    ) : (
                      <Text style={[styles.weekDotText, isToday && { color: colors.accent }]}>
                        {Number(key.slice(8, 10))}
                      </Text>
                    )}
                  </View>
                  <Text style={[styles.weekLabel, isToday && { color: colors.accent }]}>{DAY_SHORT[i]}</Text>
                </View>
              );
            })}
          </View>
          <View style={styles.streakRow}>
            <Ionicons
              name={streak > 0 ? "flame" : "flag-outline"}
              size={16}
              color={streak > 0 ? "#FF9F43" : colors.textFaint}
            />
            <Text style={styles.streakText}>
              {done.size >= goal
                ? `Meta da semana batida!${streak > 1 ? ` ${streak} semanas seguidas.` : ""}`
                : streak > 0
                  ? `${streak} ${streak === 1 ? "semana seguida" : "semanas seguidas"} na meta. Faltam ${goal - done.size}.`
                  : `Meta: ${goal} ${goal === 1 ? "treino" : "treinos"} por semana`}
            </Text>
          </View>
        </TouchableOpacity>

        {/* Mapa muscular */}
        <Text style={[textStyles.section, { marginTop: 28 }]}>Mapa muscular</Text>
        <Text style={styles.hint}>Toque em um músculo para ver os detalhes.</Text>

        <MuscleMap
          muscleData={muscleData}
          onMusclePress={setSelectedMuscleId}
          selectedMuscleId={selectedMuscleId}
          sex={user?.sex ?? "M"}
        />

        <View style={styles.legend}>
          <LegendItem color={STATUS_COLORS.untrained} label="Não treinado" />
          <LegendItem color={STATUS_COLORS.recovering} label="Recuperando" />
          <LegendItem color={STATUS_COLORS.trained} label="Treinado" />
        </View>

        {selectedMuscle && (
          <View style={styles.muscleCard}>
            {/* Zoom no músculo tocado */}
            <MuscleFocus group={selectedMuscleId} sex={user?.sex ?? "M"} style={{ marginBottom: 14 }} />
            <View style={styles.muscleInfo}>
            <View style={{ flex: 1 }}>
              <Text style={styles.muscleTitle}>{selectedMuscle.name}</Text>
              <Text style={styles.muscleLine}>Último treino: {selectedMuscle.lastTrained}</Text>
              <Text style={styles.muscleLineFaint}>
                {selectedMuscle.exercises} {selectedMuscle.exercises === 1 ? "exercício" : "exercícios"} · volume{" "}
                {selectedMuscle.volume}
              </Text>
            </View>
            {MUSCLE_KEY_TO_GROUP[selectedMuscleId] && (
              <Button
                label="Exercícios"
                icon="barbell-outline"
                compact
                variant="secondary"
                onPress={() => onOpenPlanner({ muscle: MUSCLE_KEY_TO_GROUP[selectedMuscleId] })}
              />
            )}
            </View>
          </View>
        )}
      </ScrollView>

      {toast}

      <BottomSheet
        visible={finishOpen}
        onClose={() => setFinishOpen(false)}
        title="Concluir treino de hoje"
        subtitle={todayPlan.length ? muscleSummary(todayPlan) : "Treino livre"}
        footer={
          <Button label="Registrar treino" icon="checkmark" onPress={finishWorkout} loading={isSaving} />
        }
      >
        <View style={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 8 }}>
          <Stepper label="Quanto tempo durou?" value={duration} onChange={setDuration} step={5} min={5} max={600} unit="min" />
          <Text style={styles.finishHint}>
            {estimate ? `A estimativa pelo seu plano é de ~${estimate} min. ` : ""}O treino entra no histórico e no
            mapa muscular.
          </Text>
        </View>
      </BottomSheet>
    </View>
  );
}

const LegendItem = ({ color, label }: { color: string; label: string }) => (
  <View style={styles.legendItem}>
    <View style={[styles.legendDot, { backgroundColor: color }]} />
    <Text style={styles.legendText}>{label}</Text>
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  center: { justifyContent: "center", alignItems: "center" },
  content: { paddingHorizontal: 16 },

  header: { flexDirection: "row", alignItems: "center", marginBottom: 18, gap: 12 },
  date: { color: colors.textFaint, fontSize: 14, fontWeight: "600" },
  hello: { color: colors.text, fontSize: 26, fontWeight: "800", marginTop: 2 },

  todayCard: {
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    padding: 18,
  },
  todayCardDone: { borderColor: colors.border },
  todayTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 28 },
  donePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: colors.accent,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  donePillText: { color: colors.onAccent, fontSize: 12, fontWeight: "800" },
  todayTitle: { color: colors.text, fontSize: 22, fontWeight: "800", marginTop: 8 },
  todayMeta: { color: colors.textMuted, fontSize: 15, marginTop: 4, lineHeight: 21 },
  todayList: { marginTop: 14, gap: 8 },
  todayItem: { flexDirection: "row", alignItems: "center", gap: 10 },
  bullet: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.accent },
  todayItemText: { color: "#DADADA", fontSize: 15, flex: 1 },
  todayItemSets: { color: colors.textFaint, fontSize: 14, fontWeight: "600" },
  more: { color: colors.textFaint, fontSize: 14, marginLeft: 16 },
  todayActions: { flexDirection: "row", gap: 10, marginTop: 18 },

  weekCard: {
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 18,
    marginTop: 14,
  },
  weekTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
  weekCount: { color: colors.textMuted, fontSize: 14, fontWeight: "800" },
  goalTrack: { height: 4, borderRadius: 2, backgroundColor: colors.border, marginBottom: 14, overflow: "hidden" },
  goalFill: { height: 4, borderRadius: 2, backgroundColor: colors.accent },
  streakRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 14 },
  streakText: { color: colors.textMuted, fontSize: 13, fontWeight: "600", flex: 1 },
  activeBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    borderRadius: radius.lg,
    padding: 12,
    marginBottom: 12,
    minHeight: 60,
  },
  updateBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    borderRadius: radius.lg,
    padding: 12,
    marginBottom: 12,
    minHeight: 60,
  },
  activeIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  activeTitle: { color: colors.text, fontSize: 15, fontWeight: "800" },
  activeMeta: { color: colors.textMuted, fontSize: 13, marginTop: 1 },
  activeAction: { color: colors.accent, fontSize: 15, fontWeight: "800" },
  weekRow: { flexDirection: "row", justifyContent: "space-between" },
  weekDay: { alignItems: "center", gap: 6, flex: 1 },
  weekDot: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#141414",
    alignItems: "center",
    justifyContent: "center",
  },
  weekDotPlanned: { borderWidth: 1.5, borderColor: "#3C3C3C" },
  weekDotDone: { backgroundColor: colors.accent, borderWidth: 0 },
  weekDotToday: { borderWidth: 2, borderColor: colors.accent },
  weekDotText: { color: colors.textMuted, fontSize: 13, fontWeight: "700" },
  weekLabel: { color: colors.textFaint, fontSize: 11, fontWeight: "700" },

  hint: { color: colors.textFaint, fontSize: 14, marginTop: 4, marginBottom: 14 },
  legend: {
    flexDirection: "row",
    justifyContent: "center",
    flexWrap: "wrap",
    columnGap: 16,
    rowGap: 8,
    marginVertical: 18,
  },
  legendItem: { flexDirection: "row", alignItems: "center" },
  legendDot: { width: 12, height: 12, borderRadius: 6, marginRight: 6, borderWidth: 1, borderColor: "#000" },
  legendText: { color: colors.textMuted, fontSize: 13 },

  muscleCard: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
  },
  muscleInfo: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 4, paddingBottom: 4 },
  muscleTitle: { color: colors.text, fontSize: 17, fontWeight: "800", marginBottom: 4 },
  muscleLine: { color: colors.textMuted, fontSize: 14 },
  muscleLineFaint: { color: colors.textFaint, fontSize: 13, marginTop: 2 },

  finishHint: { color: colors.textFaint, fontSize: 14, lineHeight: 20, marginTop: 12 },
});
