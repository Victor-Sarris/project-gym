import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Linking,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

import BottomSheet from "../components/BottomSheet";
import ExerciseMedia from "../components/ExerciseMedia";
import {
  Button,
  Chip,
  ChipScroller,
  EmptyState,
  ScreenHeader,
  Stepper,
  formatNumber,
  textStyles,
  useBottomSpace,
  useToast,
} from "../components/ui";
import { apiService, getErrorMessage } from "../services/api";
import { confirmAction, showAlert } from "../services/alert";
import { EQUIPMENTS, MUSCLE_GROUPS, muscleSummary } from "../services/muscles";
import { DayPlan, Exercise, LibraryExercise } from "../services/types";
import { estimateWorkoutMinutes } from "../services/workout";
import { colors, DAY_FULL, DAY_SHORT, radius, TOUCH, weekdayIndex } from "../theme";

const CREDITS_URL = "https://github.com/everkinetic/data";
const REPS_OPTIONS = ["6-8", "8-10", "8-12", "10-12", "12-15", "15-20"];
const REST_OPTIONS = ["30s", "45s", "1 min", "90s", "2 min", "3 min"];

// Texto nos campos numéricos, para dar para digitar "12,5"
interface ConfigForm {
  sets: string;
  reps: string;
  weight: string;
  restTime: string;
  notes: string;
}
const DEFAULT_CONFIG: ConfigForm = { sets: "3", reps: "10-12", weight: "0", restTime: "1 min", notes: "" };

// Exercício aberto no painel (da biblioteca ou de um cartão do plano)
interface SelectedExercise {
  id: number;
  name: string;
  primary_muscle: string;
  secondary_muscles: string[];
  equipment: string;
  category: string;
  description: string;
  demonstration_url?: string | null;
}

// Busca sem acento e sem diferença de maiúsculas ("triceps" acha "Tríceps")
const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

const splitSteps = (description?: string) =>
  (description || "")
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);

const exerciseMeta = (e: Exercise) =>
  [`${e.sets} × ${e.reps}`, Number(e.weight) > 0 ? `${formatNumber(Number(e.weight))} kg` : null, e.restTime]
    .filter(Boolean)
    .join(" · ");

interface WorkoutPlannerProps {
  /** Dia aberto ao entrar (0 = segunda). Padrão: hoje. */
  initialDay?: number;
  /** Abre a biblioteca já filtrada por este grupo muscular */
  initialLibraryMuscle?: string | null;
}

export default function WorkoutPlanner({ initialDay, initialLibraryMuscle }: WorkoutPlannerProps) {
  const bottomSpace = useBottomSpace();
  // O aviso fica acima do botão flutuante de adicionar
  const { toast, showToast } = useToast(72);
  const today = weekdayIndex();
  const listRef = useRef<ScrollViewInstance>(null);

  const [weekData, setWeekData] = useState<DayPlan[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedDay, setSelectedDay] = useState(initialDay ?? today);

  // Painel de baixo: biblioteca -> configuração
  const [sheet, setSheet] = useState<"library" | "config" | null>(null);
  const [cameFromLibrary, setCameFromLibrary] = useState(false);

  // Biblioteca (carregada inteira; os filtros rodam no aparelho)
  const [library, setLibrary] = useState<LibraryExercise[]>([]);
  const [isLibraryLoading, setIsLibraryLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterMuscle, setFilterMuscle] = useState("");
  const [filterEquipment, setFilterEquipment] = useState("");

  // Configuração
  const [selectedExercise, setSelectedExercise] = useState<SelectedExercise | null>(null);
  const [config, setConfig] = useState<ConfigForm>(DEFAULT_CONFIG);
  const [targetDay, setTargetDay] = useState(selectedDay);
  const [editing, setEditing] = useState<Exercise | null>(null);
  const [showSteps, setShowSteps] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    apiService
      .getWeeklyPlanning()
      .then(setWeekData)
      .catch(() => showAlert("Erro", "Não foi possível carregar seu planejamento."))
      .finally(() => setIsLoading(false));
  }, []);

  // Atalho da tela inicial: "Exercícios para Peito"
  useEffect(() => {
    if (initialLibraryMuscle) openLibrary(initialLibraryMuscle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialLibraryMuscle]);

  // Trocar de dia volta a lista para o topo
  useEffect(() => {
    listRef.current?.scrollTo({ y: 0, animated: false });
  }, [selectedDay]);

  const day = weekData[selectedDay];
  const dayExercises = day?.exercises ?? [];
  const dayMinutes = estimateWorkoutMinutes(dayExercises);

  // --- BIBLIOTECA ---
  const fetchLibrary = async () => {
    setIsLibraryLoading(true);
    try {
      setLibrary(await apiService.getExerciseLibrary());
    } catch {
      showAlert("Erro", "Falha ao carregar a biblioteca de exercícios.");
    } finally {
      setIsLibraryLoading(false);
    }
  };

  const filteredLibrary = useMemo(() => {
    const words = normalize(searchQuery).split(/\s+/).filter(Boolean);
    return library.filter((e) => {
      if (filterMuscle && e.primary_muscle !== filterMuscle) return false;
      if (filterEquipment && e.equipment !== filterEquipment) return false;
      const text = normalize(`${e.name} ${e.primary_muscle} ${e.equipment}`);
      return words.every((w) => text.includes(w));
    });
  }, [library, searchQuery, filterMuscle, filterEquipment]);

  const openLibrary = (muscle?: string) => {
    if (muscle !== undefined) setFilterMuscle(muscle);
    setEditing(null);
    setSheet("library");
    if (library.length === 0) fetchLibrary();
  };

  const pickFromLibrary = (exercise: LibraryExercise) => {
    setSelectedExercise(exercise);
    setConfig(DEFAULT_CONFIG);
    setTargetDay(selectedDay);
    setShowSteps(true);
    setCameFromLibrary(true);
    setSheet("config");
  };

  const openPlanned = (planned: Exercise) => {
    setSelectedExercise({
      id: planned.exercise,
      name: planned.name,
      primary_muscle: planned.muscleGroup,
      secondary_muscles: planned.secondary_muscles || [],
      equipment: planned.equipment,
      category: planned.category || "",
      description: planned.description || "",
      demonstration_url: planned.demonstration_url,
    });
    setConfig({
      sets: String(planned.sets),
      reps: planned.reps,
      weight: formatNumber(Number(planned.weight) || 0),
      restTime: planned.restTime || "",
      notes: planned.notes || "",
    });
    setTargetDay(selectedDay);
    setEditing(planned);
    setShowSteps(false);
    setCameFromLibrary(false);
    setSheet("config");
  };

  const closeSheet = () => setSheet(null);

  const reloadWeek = async () => setWeekData(await apiService.getWeeklyPlanning());

  // --- SALVAR / REMOVER / ORDENAR ---
  const save = async () => {
    if (!selectedExercise) return;
    const sets = Number(config.sets);
    const weight = Number(config.weight.replace(",", ".") || 0);
    if (!Number.isInteger(sets) || sets <= 0 || sets > 50) {
      return showAlert("Atenção", "Séries deve ser um número inteiro entre 1 e 50.");
    }
    if (!config.reps.trim()) {
      return showAlert("Atenção", "Informe as repetições (ex: 10 ou 8-12).");
    }
    if (Number.isNaN(weight) || weight < 0 || weight > 999) {
      return showAlert("Atenção", "A carga deve ser um número entre 0 e 999.");
    }

    const payload = {
      exercise: selectedExercise.id,
      sets,
      reps: config.reps.trim(),
      weight,
      restTime: config.restTime,
      notes: config.notes,
    };

    setIsSaving(true);
    try {
      if (editing) {
        await apiService.updatePlannedExercise(editing.id, payload);
        if (targetDay !== selectedDay) await apiService.moveExercise(editing.id, String(targetDay));
        await reloadWeek();
        showToast(targetDay !== selectedDay ? `Movido para ${DAY_FULL[targetDay]}` : "Alterações salvas");
      } else {
        const saved = await apiService.saveExercise(String(targetDay), { ...payload, day_of_week: targetDay });
        setWeekData((week) =>
          week.map((d) => (d.id === String(targetDay) ? { ...d, exercises: [...d.exercises, saved] } : d)),
        );
        showToast(`Adicionado a ${DAY_FULL[targetDay]}`);
      }
      setSelectedDay(targetDay);
      closeSheet();
    } catch (error) {
      showAlert("Erro", getErrorMessage(error, "Falha ao salvar o exercício."));
    } finally {
      setIsSaving(false);
    }
  };

  const remove = async () => {
    if (!editing) return;
    const ok = await confirmAction("Remover exercício", `Tirar "${editing.name}" do treino?`, "Remover");
    if (!ok) return;
    try {
      await apiService.deleteExercise(editing.id);
      setWeekData((week) =>
        week.map((d) => ({ ...d, exercises: d.exercises.filter((e) => e.id !== editing.id) })),
      );
      closeSheet();
      showToast("Exercício removido");
    } catch (error) {
      showAlert("Erro", getErrorMessage(error, "Falha ao remover o exercício."));
    }
  };

  const editingIndex = editing ? dayExercises.findIndex((e) => e.id === editing.id) : -1;

  const reorder = async (direction: -1 | 1) => {
    if (!editing || editingIndex < 0) return;
    const position = editingIndex + direction;
    if (position < 0 || position >= dayExercises.length) return;
    const previous = weekData;
    const items = [...dayExercises];
    const [moved] = items.splice(editingIndex, 1);
    items.splice(position, 0, moved);
    setWeekData((week) => week.map((d, i) => (i === selectedDay ? { ...d, exercises: items } : d)));
    try {
      await apiService.reorderExercise(editing.id, position);
    } catch (error) {
      setWeekData(previous);
      showAlert("Erro", getErrorMessage(error, "Não foi possível mudar a ordem."));
    }
  };

  if (isLoading) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    );
  }

  // --- TELA ---
  return (
    <View style={styles.container}>
      <ScreenHeader title="Treinos" subtitle="Sua semana de treino" />

      {/* Dias da semana */}
      <View style={styles.dayStrip} accessibilityRole="tablist">
        {weekData.map((d, i) => {
          const active = i === selectedDay;
          const count = d.exercises.length;
          return (
            <TouchableOpacity
              key={d.id}
              style={[styles.dayPill, active && styles.dayPillActive, i === today && !active && styles.dayPillToday]}
              onPress={() => setSelectedDay(i)}
              activeOpacity={0.7}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`${DAY_FULL[i]}${i === today ? ", hoje" : ""}, ${count} exercícios`}
            >
              <Text style={[styles.dayPillName, active && styles.dayPillNameActive]}>{DAY_SHORT[i]}</Text>
              {count > 0 ? (
                <Text style={[styles.dayPillCount, active && styles.dayPillNameActive]}>{count}</Text>
              ) : (
                <View style={[styles.restDot, active && { backgroundColor: colors.onAccent }]} />
              )}
            </TouchableOpacity>
          );
        })}
      </View>

      <ScrollView
        ref={listRef}
        contentContainerStyle={[styles.content, { paddingBottom: bottomSpace + 96 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Resumo do dia */}
        <View style={styles.dayHeader}>
          <View style={{ flex: 1 }}>
            <View style={styles.dayTitleRow}>
              <Text style={styles.dayTitle}>{DAY_FULL[selectedDay]}</Text>
              {selectedDay === today && (
                <View style={styles.todayBadge}>
                  <Text style={styles.todayBadgeText}>HOJE</Text>
                </View>
              )}
            </View>
            <Text style={styles.daySubtitle}>
              {dayExercises.length > 0
                ? `${dayExercises.length} ${dayExercises.length === 1 ? "exercício" : "exercícios"} · ~${dayMinutes} min`
                : "Dia de descanso"}
            </Text>
            {dayExercises.length > 0 && <Text style={styles.dayMuscles}>{muscleSummary(dayExercises)}</Text>}
          </View>
        </View>

        {dayExercises.length === 0 ? (
          <EmptyState
            icon="bed-outline"
            title="Nada planejado"
            message={`Descanse ou monte o treino de ${DAY_FULL[selectedDay].toLowerCase()}.`}
            action={<Button label="Adicionar exercício" icon="add" onPress={() => openLibrary()} />}
          />
        ) : (
          dayExercises.map((item, index) => (
            <TouchableOpacity
              key={item.id}
              style={styles.row}
              activeOpacity={0.75}
              onPress={() => openPlanned(item)}
              accessibilityRole="button"
              accessibilityLabel={`${index + 1}. ${item.name}, ${exerciseMeta(item)}. Toque para editar`}
            >
              <Text style={styles.rowIndex}>{index + 1}</Text>
              <ExerciseMedia url={item.demonstration_url} style={styles.rowThumb} animate={false} iconSize={22} />
              <View style={styles.rowInfo}>
                <Text style={styles.rowName} numberOfLines={2}>
                  {item.name}
                </Text>
                <Text style={styles.rowMeta} numberOfLines={1}>
                  {exerciseMeta(item)}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={colors.textFaint} />
            </TouchableOpacity>
          ))
        )}
      </ScrollView>

      {/* Botão flutuante de adicionar */}
      {dayExercises.length > 0 && (
        <TouchableOpacity
          style={[styles.fab, { bottom: bottomSpace + 16 }]}
          onPress={() => openLibrary()}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel={`Adicionar exercício em ${DAY_FULL[selectedDay]}`}
        >
          <Ionicons name="add" size={24} color={colors.onAccent} />
          <Text style={styles.fabText}>Adicionar</Text>
        </TouchableOpacity>
      )}

      {toast}

      <BottomSheet
        visible={sheet !== null}
        onClose={closeSheet}
        tall
        title={sheet === "library" ? "Biblioteca de exercícios" : editing ? "Editar exercício" : "Configurar exercício"}
        subtitle={
          sheet === "library" && library.length > 0
            ? filteredLibrary.length === library.length
              ? `${library.length} exercícios`
              : `${filteredLibrary.length} de ${library.length} exercícios`
            : undefined
        }
        onBack={sheet === "config" && cameFromLibrary ? () => setSheet("library") : undefined}
        footer={
          sheet === "config" ? (
            <View style={styles.footerRow}>
              {editing && (
                <Button label="Remover" icon="trash-outline" variant="danger" onPress={remove} style={{ flex: 1 }} />
              )}
              <Button
                label={editing ? "Salvar" : `Adicionar em ${DAY_SHORT[targetDay]}`}
                icon="checkmark"
                onPress={save}
                loading={isSaving}
                style={{ flex: editing ? 1.6 : 1 }}
              />
            </View>
          ) : undefined
        }
      >
        {sheet === "library" ? (
          <View style={{ flex: 1 }}>
            <View style={styles.searchBar}>
              <Ionicons name="search" size={20} color={colors.textFaint} />
              <TextInput
                style={styles.searchInput}
                placeholder="Pesquisar exercício..."
                placeholderTextColor={colors.textFaint}
                value={searchQuery}
                onChangeText={setSearchQuery}
                returnKeyType="search"
                autoCorrect={false}
              />
              {!!searchQuery && (
                <TouchableOpacity onPress={() => setSearchQuery("")} hitSlop={10} accessibilityRole="button" accessibilityLabel="Limpar busca">
                  <Ionicons name="close-circle" size={20} color={colors.textFaint} />
                </TouchableOpacity>
              )}
            </View>

            <View>
              <ChipScroller>
                <Chip label="Todos" small active={!filterMuscle} onPress={() => setFilterMuscle("")} />
                {MUSCLE_GROUPS.map((m) => (
                  <Chip
                    key={m}
                    label={m}
                    small
                    active={filterMuscle === m}
                    onPress={() => setFilterMuscle(filterMuscle === m ? "" : m)}
                  />
                ))}
              </ChipScroller>
            </View>
            <View style={{ marginTop: 8, marginBottom: 4 }}>
              <ChipScroller>
                {EQUIPMENTS.map((eq) => (
                  <Chip
                    key={eq}
                    label={eq}
                    small
                    icon={filterEquipment === eq ? "checkmark" : undefined}
                    active={filterEquipment === eq}
                    onPress={() => setFilterEquipment(filterEquipment === eq ? "" : eq)}
                  />
                ))}
              </ChipScroller>
            </View>

            {isLibraryLoading ? (
              <ActivityIndicator size="large" color={colors.accent} style={{ marginTop: 40 }} />
            ) : (
              <FlatList
                style={{ flex: 1 }}
                data={filteredLibrary}
                keyExtractor={(item) => String(item.id)}
                contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                initialNumToRender={10}
                windowSize={7}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={styles.libraryRow}
                    onPress={() => pickFromLibrary(item)}
                    activeOpacity={0.75}
                    accessibilityRole="button"
                    accessibilityLabel={`${item.name}, ${item.primary_muscle}, ${item.equipment}`}
                  >
                    <ExerciseMedia url={item.demonstration_url} style={styles.libraryThumb} animate={false} />
                    <View style={styles.rowInfo}>
                      <Text style={styles.rowName} numberOfLines={2}>
                        {item.name}
                      </Text>
                      <Text style={styles.rowMeta} numberOfLines={1}>
                        {[item.primary_muscle, item.equipment || "Livre"].join(" · ")}
                      </Text>
                    </View>
                    <Ionicons name="add-circle" size={30} color={colors.accent} />
                  </TouchableOpacity>
                )}
                ListEmptyComponent={
                  <EmptyState
                    icon="search"
                    title="Nenhum exercício encontrado"
                    message="Tente outra palavra ou tire algum filtro."
                  />
                }
                ListFooterComponent={
                  library.length > 0 ? (
                    <TouchableOpacity onPress={() => Linking.openURL(CREDITS_URL)}>
                      <Text style={styles.credits}>
                        Ilustrações e instruções adaptadas do Everkinetic (Greg Priday) · licença CC BY-SA 4.0
                      </Text>
                    </TouchableOpacity>
                  ) : undefined
                }
              />
            )}
          </View>
        ) : sheet === "config" && selectedExercise ? (
          <ScrollView
            contentContainerStyle={styles.configContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <ExerciseMedia url={selectedExercise.demonstration_url} style={styles.configMedia} iconSize={40} />
            <Text style={styles.configName}>{selectedExercise.name}</Text>
            <Text style={styles.configMuscles}>
              {selectedExercise.primary_muscle}
              {selectedExercise.secondary_muscles.length
                ? ` · também trabalha ${selectedExercise.secondary_muscles.join(", ")}`
                : ""}
            </Text>
            <View style={styles.tagRow}>
              {[selectedExercise.equipment, selectedExercise.category].filter(Boolean).map((tag) => (
                <Text key={tag} style={styles.tag}>
                  {tag}
                </Text>
              ))}
            </View>

            {splitSteps(selectedExercise.description).length > 0 && (
              <View style={styles.stepsBox}>
                <TouchableOpacity
                  style={styles.stepsToggle}
                  onPress={() => setShowSteps(!showSteps)}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: showSteps }}
                >
                  <Ionicons name="book-outline" size={18} color={colors.accent} />
                  <Text style={styles.stepsTitle}>Como fazer</Text>
                  <Ionicons name={showSteps ? "chevron-up" : "chevron-down"} size={20} color={colors.accent} />
                </TouchableOpacity>
                {showSteps &&
                  splitSteps(selectedExercise.description).map((step, i) => (
                    <View key={i} style={styles.stepRow}>
                      <Text style={styles.stepNumber}>{i + 1}</Text>
                      <Text style={styles.stepText}>{step}</Text>
                    </View>
                  ))}
              </View>
            )}

            <Text style={[textStyles.section, styles.formSection]}>Seu treino</Text>
            <View style={styles.stepperRow}>
              <Stepper
                label="Séries"
                value={config.sets}
                onChange={(sets) => setConfig({ ...config, sets })}
                min={1}
                max={20}
              />
              <Stepper
                label="Carga"
                value={config.weight}
                onChange={(weight) => setConfig({ ...config, weight })}
                step={2.5}
                min={0}
                max={999}
                decimal
                unit="kg"
              />
            </View>

            <Text style={styles.fieldLabel}>Repetições</Text>
            <TextInput
              style={styles.input}
              value={config.reps}
              onChangeText={(reps) => setConfig({ ...config, reps })}
              placeholder="Ex: 10 ou 8-12"
              placeholderTextColor={colors.textFaint}
              maxLength={20}
            />
            <View style={styles.optionWrap}>
              {REPS_OPTIONS.map((r) => (
                <Chip key={r} label={r} small active={config.reps === r} onPress={() => setConfig({ ...config, reps: r })} />
              ))}
            </View>

            <Text style={styles.fieldLabel}>Descanso entre séries</Text>
            <View style={styles.optionWrap}>
              {REST_OPTIONS.map((r) => (
                <Chip
                  key={r}
                  label={r}
                  small
                  active={config.restTime === r}
                  onPress={() => setConfig({ ...config, restTime: r })}
                />
              ))}
              {!!config.restTime && !REST_OPTIONS.includes(config.restTime) && (
                <Chip label={config.restTime} small active />
              )}
            </View>

            <Text style={styles.fieldLabel}>{editing ? "Dia do treino" : "Adicionar em"}</Text>
            <View style={styles.dayChoice}>
              {DAY_SHORT.map((label, i) => (
                <TouchableOpacity
                  key={label}
                  style={[styles.dayChoiceItem, targetDay === i && styles.dayChoiceActive]}
                  onPress={() => setTargetDay(i)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: targetDay === i }}
                  accessibilityLabel={DAY_FULL[i]}
                >
                  <Text style={[styles.dayChoiceText, targetDay === i && styles.dayChoiceTextActive]}>{label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {editing && editingIndex >= 0 && dayExercises.length > 1 && targetDay === selectedDay && (
              <>
                <Text style={styles.fieldLabel}>Ordem no treino</Text>
                <View style={styles.orderRow}>
                  <TouchableOpacity
                    style={styles.orderButton}
                    onPress={() => reorder(-1)}
                    disabled={editingIndex === 0}
                    accessibilityRole="button" accessibilityLabel="Fazer antes"
                  >
                    <Ionicons name="arrow-up" size={20} color={editingIndex === 0 ? "#444" : colors.text} />
                  </TouchableOpacity>
                  <Text style={styles.orderText}>
                    {editingIndex + 1}º de {dayExercises.length}
                  </Text>
                  <TouchableOpacity
                    style={styles.orderButton}
                    onPress={() => reorder(1)}
                    disabled={editingIndex === dayExercises.length - 1}
                    accessibilityRole="button" accessibilityLabel="Fazer depois"
                  >
                    <Ionicons
                      name="arrow-down"
                      size={20}
                      color={editingIndex === dayExercises.length - 1 ? "#444" : colors.text}
                    />
                  </TouchableOpacity>
                </View>
              </>
            )}

            <Text style={styles.fieldLabel}>Observações</Text>
            <TextInput
              style={[styles.input, { minHeight: 80, textAlignVertical: "top" }]}
              multiline
              value={config.notes}
              onChangeText={(notes) => setConfig({ ...config, notes })}
              placeholder="Ex: aumentar a carga na próxima semana"
              placeholderTextColor={colors.textFaint}
            />
          </ScrollView>
        ) : null}
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  center: { justifyContent: "center", alignItems: "center" },

  dayStrip: {
    flexDirection: "row",
    gap: 6,
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  dayPill: {
    flex: 1,
    height: 58,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  dayPillActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  dayPillToday: { borderColor: colors.accentBorder },
  dayPillName: { color: colors.textMuted, fontSize: 12, fontWeight: "800" },
  dayPillNameActive: { color: colors.onAccent },
  dayPillCount: { color: colors.text, fontSize: 15, fontWeight: "800" },
  restDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#3A3A3A", marginVertical: 5 },

  content: { paddingHorizontal: 16, paddingTop: 16 },
  dayHeader: { flexDirection: "row", alignItems: "flex-start", marginBottom: 14 },
  dayTitleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  dayTitle: { color: colors.text, fontSize: 22, fontWeight: "800" },
  todayBadge: {
    backgroundColor: colors.accentSoft,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  todayBadgeText: { color: colors.accent, fontSize: 11, fontWeight: "800", letterSpacing: 0.5 },
  daySubtitle: { color: colors.textMuted, fontSize: 15, marginTop: 4 },
  dayMuscles: { color: colors.textFaint, fontSize: 14, marginTop: 2 },

  row: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 10,
    paddingRight: 12,
    marginBottom: 10,
    minHeight: 76,
    gap: 10,
  },
  rowIndex: { color: colors.textFaint, fontSize: 14, fontWeight: "800", width: 18, textAlign: "center" },
  rowThumb: { width: 72, height: 54, borderRadius: radius.sm },
  rowInfo: { flex: 1 },
  rowName: { color: colors.text, fontSize: 16, fontWeight: "700" },
  rowMeta: { color: colors.textMuted, fontSize: 14, marginTop: 3 },

  fab: {
    position: "absolute",
    right: 16,
    height: 56,
    paddingHorizontal: 20,
    borderRadius: 28,
    backgroundColor: colors.accent,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    shadowColor: "#000",
    shadowOpacity: 0.4,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  fabText: { color: colors.onAccent, fontSize: 16, fontWeight: "800" },

  // Biblioteca
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: colors.bg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
    height: 50,
    marginHorizontal: 16,
    marginBottom: 12,
  },
  // 16px: abaixo disso o Safari do iPhone dá zoom ao tocar no campo
  searchInput: { flex: 1, color: colors.text, fontSize: 16, height: "100%" },
  libraryRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    minHeight: 76,
  },
  libraryThumb: { width: 80, height: 60, borderRadius: radius.sm },
  credits: {
    color: colors.textFaint,
    fontSize: 12,
    textAlign: "center",
    marginTop: 16,
    textDecorationLine: "underline",
    lineHeight: 18,
  },

  // Configuração
  configContent: { paddingHorizontal: 16, paddingBottom: 24 },
  configMedia: { width: "100%", aspectRatio: 4 / 3, maxHeight: 260, borderRadius: radius.lg },
  configName: { color: colors.text, fontSize: 22, fontWeight: "800", marginTop: 14 },
  configMuscles: { color: colors.textMuted, fontSize: 14, marginTop: 4, lineHeight: 20 },
  tagRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10 },
  tag: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: "700",
    backgroundColor: colors.card,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    overflow: "hidden",
  },
  stepsBox: {
    marginTop: 16,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
    paddingBottom: 6,
  },
  stepsToggle: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: TOUCH + 4 },
  stepsTitle: { color: colors.accent, fontSize: 15, fontWeight: "800", flex: 1 },
  stepRow: { flexDirection: "row", gap: 10, marginBottom: 10 },
  stepNumber: {
    color: colors.onAccent,
    backgroundColor: colors.accent,
    width: 22,
    height: 22,
    borderRadius: 11,
    textAlign: "center",
    fontSize: 12,
    fontWeight: "800",
    lineHeight: 22,
    overflow: "hidden",
  },
  stepText: { color: "#D8D8D8", fontSize: 15, lineHeight: 21, flex: 1 },

  formSection: { marginTop: 24, marginBottom: 12 },
  stepperRow: { flexDirection: "row", gap: 12, marginBottom: 16 },
  fieldLabel: { color: colors.textFaint, fontSize: 13, fontWeight: "600", marginBottom: 6 },
  input: {
    backgroundColor: colors.bg,
    color: colors.text,
    fontSize: 16,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 50,
  },
  optionWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10, marginBottom: 18 },
  dayChoice: { flexDirection: "row", gap: 6, marginBottom: 18 },
  dayChoiceItem: {
    flex: 1,
    height: TOUCH,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    alignItems: "center",
    justifyContent: "center",
  },
  dayChoiceActive: { backgroundColor: colors.accentSoft, borderColor: colors.accent },
  dayChoiceText: { color: colors.textMuted, fontSize: 12, fontWeight: "800" },
  dayChoiceTextActive: { color: colors.accent },
  orderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.bg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    height: 50,
    marginBottom: 18,
  },
  orderButton: { width: 56, height: 50, alignItems: "center", justifyContent: "center" },
  orderText: { color: colors.text, fontSize: 16, fontWeight: "700" },
  footerRow: { flexDirection: "row", gap: 10 },
});
