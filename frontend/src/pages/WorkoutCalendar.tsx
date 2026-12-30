import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import BottomSheet from "../components/BottomSheet";
import { Button, Stepper, useBottomSpace, useToast } from "../components/ui";
import { apiService, getErrorMessage } from "../services/api";
import { showAlert } from "../services/alert";
import { muscleSummary } from "../services/muscles";
import { QUEUED_MESSAGE } from "../services/offline";
import { estimateWorkoutMinutes, formatMinutes } from "../services/workout";
import { DayPlan } from "../services/types";
import { colors, radius, TOUCH } from "../theme";

const WEEK_DAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const MONTHS = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

const WEEKDAY_NAMES = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

/** "2026-12-28" -> "Segunda, 28 de dezembro" */
const formatLongDate = (key: string) => {
  const [y, m, d] = key.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return `${WEEKDAY_NAMES[date.getDay()]}, ${d} de ${MONTHS[m - 1].toLowerCase()}`;
};

export default function WorkoutCalendar() {
  const bottomSpace = useBottomSpace();
  const { toast, showToast } = useToast();
  const [currentDate, setCurrentDate] = useState(new Date());
  // Data do treino confirmado -> duração em minutos (null se não informada)
  const [completedDays, setCompletedDays] = useState<Map<string, number | null>>(new Map());
  const [durationText, setDurationText] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [weekPlan, setWeekPlan] = useState<DayPlan[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [modalVisible, setModalVisible] = useState(false);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  // Busca o mês exibido e os meses cobertos pelo gráfico de 90 dias
  const fetchCompletedDays = async () => {
    const now = new Date();
    const months = [new Date(year, month, 1)];
    for (let i = 0; i < 4; i++) {
      const m = new Date(now.getFullYear(), now.getMonth() - i, 1);
      if (m.getTime() !== months[0].getTime()) months.push(m);
    }
    const results = await Promise.all(
      months.map((m) =>
        apiService.getCalendar(m.getMonth() + 1, m.getFullYear()),
      ),
    );
    return new Map(
      results
        .flat()
        .filter((r) => r.confirmed)
        .map((r) => [r.date, r.duration_minutes] as [string, number | null]),
    );
  };

  useEffect(() => {
    let cancelled = false; // Ignora respostas de um mês que já não está na tela
    setIsLoading(true);
    fetchCompletedDays()
      .then((days) => {
        if (!cancelled) setCompletedDays(days);
      })
      .catch((error) => {
        console.error("Erro ao carregar calendário", error);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [month, year]);

  useEffect(() => {
    apiService
      .getWeeklyPlanning()
      .then(setWeekPlan)
      .catch((error) => console.error("Erro ao carregar planejamento", error));
  }, []);

  const getDaysInMonth = (y: number, m: number) =>
    new Date(y, m + 1, 0).getDate();
  const getFirstDayOfMonth = (y: number, m: number) =>
    new Date(y, m, 1).getDay();
  const formatDateKey = (y: number, m: number, d: number) =>
    `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

  // Data local (toISOString usa UTC e virava o dia às 21h no Brasil)
  const now = new Date();
  const todayKey = formatDateKey(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  );
  const daysInMonth = getDaysInMonth(year, month);
  const firstDay = getFirstDayOfMonth(year, month);

  const openDay = (dateKey: string) => {
    setSelectedDate(dateKey);
    // Sugere a duração pelo treino planejado para aquele dia da semana
    const estimate = estimateWorkoutMinutes(getPlannedExercises(dateKey));
    setDurationText(String(completedDays.get(dateKey) ?? (estimate || 45)));
    setModalVisible(true);
  };

  const confirmWorkout = async () => {
    if (!selectedDate) return;
    const minutes = durationText ? parseInt(durationText, 10) : null;
    if (minutes !== null && (isNaN(minutes) || minutes < 1 || minutes > 600)) {
      return showAlert("Atenção", "A duração deve ficar entre 1 e 600 minutos.");
    }
    setIsSaving(true);
    try {
      const { result: record, queued } = await apiService.confirmWorkout(selectedDate, minutes);
      setCompletedDays((prev) => new Map(prev).set(record.date, record.duration_minutes));
      setModalVisible(false);
      showToast(queued ? QUEUED_MESSAGE : "Treino registrado");
    } catch (error) {
      showAlert("Erro", getErrorMessage(error, "Não foi possível salvar a confirmação."));
    } finally {
      setIsSaving(false);
    }
  };

  const undoWorkout = async () => {
    if (!selectedDate) return;
    setIsSaving(true);
    try {
      const { queued } = await apiService.undoWorkout(selectedDate);
      setCompletedDays((prev) => {
        const next = new Map(prev);
        next.delete(selectedDate);
        return next;
      });
      setModalVisible(false);
      showToast(queued ? QUEUED_MESSAGE : "Registro removido");
    } catch (error) {
      showAlert("Erro", getErrorMessage(error, "Não foi possível desfazer a confirmação."));
    } finally {
      setIsSaving(false);
    }
  };

  const generateContributionData = () => {
    const data = [];
    const today = new Date();
    for (let i = 89; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = formatDateKey(d.getFullYear(), d.getMonth(), d.getDate());
      data.push({ date: key, active: completedDays.has(key) });
    }
    return data;
  };

  // Exercícios planejados para o dia da semana da data selecionada
  const getPlannedExercises = (dateKey: string) => {
    const [y, m, d] = dateKey.split("-").map(Number);
    const dayId = (new Date(y, m - 1, d).getDay() + 6) % 7; // 0 = Segunda
    return weekPlan.find((day) => day.id === String(dayId))?.exercises ?? [];
  };
  const plannedExercises = selectedDate
    ? getPlannedExercises(selectedDate)
    : [];

  const contributionData = generateContributionData();
  const monthPrefix = `${year}-${String(month + 1).padStart(2, "0")}`;
  const monthEntries = Array.from(completedDays).filter(([d]) => d.startsWith(monthPrefix));
  const monthWorkouts = monthEntries.length;
  const monthMinutes = monthEntries.reduce((total, [, minutes]) => total + (minutes ?? 0), 0);

  // Média semanal: no mês atual conta só os dias que já passaram
  const isCurrentMonth = year === now.getFullYear() && month === now.getMonth();
  const isFutureMonth = new Date(year, month, 1) > now;
  const daysCounted = isCurrentMonth ? now.getDate() : daysInMonth;
  const perWeek = isFutureMonth ? 0 : monthWorkouts / (daysCounted / 7);
  const perWeekText = perWeek.toFixed(1).replace(".", ",");

  const selectedIsCompleted = !!selectedDate && completedDays.has(selectedDate);
  const selectedIsFuture = !!selectedDate && selectedDate > todayKey;
  const selectedMinutes = selectedDate ? completedDays.get(selectedDate) : null;

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: 8, paddingBottom: bottomSpace + 24 },
        ]}
        showsVerticalScrollIndicator={false}
      >

        <View style={styles.statsContainer}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{monthWorkouts}</Text>
            <Text style={styles.statLabel}>Treinos no mês</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{perWeekText}x</Text>
            <Text style={styles.statLabel}>Por semana</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{formatMinutes(monthMinutes)}</Text>
            <Text style={styles.statLabel}>Tempo Total</Text>
          </View>
        </View>

        <View style={styles.calendarControls}>
          <TouchableOpacity
            onPress={() => setCurrentDate(new Date(year, month - 1, 1))}
            style={styles.iconButton}
            accessibilityRole="button" accessibilityLabel="Mês anterior"
          >
            <Ionicons name="chevron-back" size={24} color="#FFF" />
          </TouchableOpacity>
          <Text style={styles.monthTitle}>
            {MONTHS[month]} {year}
          </Text>
          <TouchableOpacity
            onPress={() => setCurrentDate(new Date(year, month + 1, 1))}
            style={styles.iconButton}
            accessibilityRole="button" accessibilityLabel="Próximo mês"
          >
            <Ionicons name="chevron-forward" size={24} color="#FFF" />
          </TouchableOpacity>
        </View>

        <View style={styles.weekDaysRow}>
          {WEEK_DAYS.map((day) => (
            <Text key={day} style={styles.weekDayText}>
              {day}
            </Text>
          ))}
        </View>

        {isLoading ? (
          <ActivityIndicator
            size="large"
            color={colors.accent}
            style={{ marginVertical: 40 }}
          />
        ) : (
          <View style={styles.calendarGrid}>
            {Array.from({ length: firstDay }).map((_, i) => (
              <View key={`empty-${i}`} style={styles.dayCell} />
            ))}
            {Array.from({ length: daysInMonth }).map((_, i) => {
              const dayNum = i + 1;
              const dateKey = formatDateKey(year, month, dayNum);
              const isCompleted = completedDays.has(dateKey);
              const isToday = dateKey === todayKey;
              const isFuture = dateKey > todayKey;

              return (
                <TouchableOpacity
                  key={dateKey}
                  style={[
                    styles.dayCell,
                    isCompleted && styles.dayCellCompleted,
                    isToday && styles.dayCellToday,
                    isFuture && !isCompleted && styles.dayCellFuture,
                  ]}
                  onPress={() => openDay(dateKey)}
                  accessibilityRole="button"
                  accessibilityLabel={`Dia ${dayNum}${isCompleted ? ", treino feito" : ""}${isToday ? ", hoje" : ""}`}
                >
                  <Text
                    style={[
                      styles.dayText,
                      isCompleted && styles.dayTextCompleted,
                      isToday && styles.dayTextToday,
                      isFuture && !isCompleted && styles.dayTextFuture,
                    ]}
                  >
                    {dayNum}
                  </Text>
                  {isCompleted && <View style={styles.completedDot} />}
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        <View style={styles.consistencySection}>
          <Text style={styles.sectionTitle}>Sua Consistência</Text>
          <Text style={styles.sectionSubtitle}>
            Você treinou{" "}
            <Text style={{ color: colors.accent, fontWeight: "bold" }}>
              {monthWorkouts} {monthWorkouts === 1 ? "dia" : "dias"}
            </Text>{" "}
            neste mês.
          </Text>
          <View style={styles.contributionWrapper}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.contributionGrid}>
                {Array.from({
                  length: Math.ceil(contributionData.length / 7),
                }).map((_, colIndex) => (
                  <View key={colIndex} style={styles.contributionColumn}>
                    {contributionData
                      .slice(colIndex * 7, colIndex * 7 + 7)
                      .map((day) => (
                        <View
                          key={day.date}
                          style={[
                            styles.contributionCell,
                            day.active && styles.contributionCellActive,
                            day.date === todayKey && {
                              borderColor: "#FFF",
                              borderWidth: 1,
                            },
                          ]}
                        />
                      ))}
                  </View>
                ))}
              </View>
            </ScrollView>
          </View>
        </View>
      </ScrollView>

      <BottomSheet
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        title={selectedDate ? formatLongDate(selectedDate) : ""}
        subtitle={
          selectedIsCompleted
            ? `Treino feito${selectedMinutes ? ` · ${formatMinutes(selectedMinutes)}` : ""}`
            : selectedIsFuture
              ? "Dia futuro"
              : "Sem treino registrado"
        }
        footer={
          selectedIsCompleted ? (
            <Button label="Desfazer registro" icon="close-circle-outline" variant="danger" onPress={undoWorkout} loading={isSaving} />
          ) : (
            <Button
              label={selectedIsFuture ? "Ainda não chegou esse dia" : "Registrar treino"}
              icon="checkmark"
              onPress={confirmWorkout}
              loading={isSaving}
              disabled={selectedIsFuture}
            />
          )
        }
      >
        {selectedDate && (
          <ScrollView contentContainerStyle={styles.sheetBody} keyboardShouldPersistTaps="handled">
            <Text style={styles.infoTitle}>Treino planejado para o dia</Text>
            <View style={styles.infoCard}>
              <Text style={styles.infoCardTitle}>
                {plannedExercises.length > 0 ? muscleSummary(plannedExercises) : "Nada planejado"}
              </Text>
              <Text style={styles.infoCardDesc}>
                {plannedExercises.length > 0
                  ? plannedExercises.map((e) => e.name).join(" · ")
                  : "Monte o treino deste dia da semana na aba Treinos."}
              </Text>
            </View>

            {!selectedIsCompleted && !selectedIsFuture && (
              <Stepper
                label="Duração do treino"
                value={durationText}
                onChange={setDurationText}
                step={5}
                min={5}
                max={600}
                unit="min"
              />
            )}
          </ScrollView>
        )}
      </BottomSheet>
      {toast}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#101010" },
  scrollContent: { paddingHorizontal: 20 },
  statsContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 24,
  },
  statCard: {
    backgroundColor: "#1A1A1A",
    flex: 1,
    marginHorizontal: 4,
    paddingVertical: 16,
    paddingHorizontal: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#222",
    alignItems: "center",
  },
  statValue: { color: colors.accent, fontSize: 20, fontWeight: "800" },
  statLabel: {
    color: colors.textFaint,
    fontSize: 11,
    textAlign: "center",
    fontWeight: "600",
    marginTop: 4,
    textTransform: "uppercase",
  },
  calendarControls: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  monthTitle: { color: "#FFF", fontSize: 18, fontWeight: "700" },
  iconButton: {
    width: TOUCH,
    height: TOUCH,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#1A1A1A",
    borderRadius: radius.sm,
  },
  weekDaysRow: {
    flexDirection: "row",
    marginBottom: 8,
  },
  weekDayText: {
    color: colors.textFaint,
    fontSize: 12,
    fontWeight: "700",
    flex: 1,
    textAlign: "center",
  },
  calendarGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-start",
  },
  dayCell: {
    width: "14.28%",
    height: 50,
    justifyContent: "center",
    alignItems: "center",
    marginVertical: 2,
  },
  dayCellCompleted: { backgroundColor: colors.accentDeep, borderRadius: 12 },
  dayCellToday: { borderWidth: 1.5, borderColor: colors.accent, borderRadius: 12 },
  dayCellFuture: { opacity: 0.45 },
  dayText: { color: "#FFF", fontSize: 16, fontWeight: "600" },
  dayTextCompleted: { color: "#FFF", fontWeight: "800" },
  dayTextToday: { color: colors.accent },
  dayTextFuture: { color: colors.textFaint },
  completedDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.accent,
    marginTop: 2,
  },
  consistencySection: { marginTop: 32, marginBottom: 20 },
  sectionTitle: {
    color: "#FFF",
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 4,
  },
  sectionSubtitle: { color: "#A0A0A0", fontSize: 15, marginBottom: 16 },
  contributionWrapper: {
    backgroundColor: "#1A1A1A",
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#222",
  },
  contributionGrid: { flexDirection: "row" },
  contributionColumn: { marginRight: 4 },
  contributionCell: {
    width: 12,
    height: 12,
    backgroundColor: "#2A2A2A",
    borderRadius: 2,
    marginBottom: 4,
  },
  contributionCellActive: { backgroundColor: colors.accent },
  infoTitle: {
    color: "#FFF",
    fontSize: 14,
    fontWeight: "700",
    marginBottom: 8,
  },
  sheetBody: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 12 },
  infoCard: {
    backgroundColor: "#121212",
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#2A2A2A",
    marginBottom: 24,
  },
  infoCardTitle: {
    color: "#FFF",
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 4,
  },
  infoCardDesc: { color: "#A0A0A0", fontSize: 14, lineHeight: 20 },
});
