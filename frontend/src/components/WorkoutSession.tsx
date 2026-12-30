import React, { useEffect, useRef, useState } from "react";
import {
  Modal,
  Platform,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  Vibration,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import BottomSheet from "./BottomSheet";
import ExerciseMedia from "./ExerciseMedia";
import { Button, Stepper } from "./ui";
import { activeSession, sessionTotals, toNumber } from "../services/activeSession";
import { confirmAction, showAlert } from "../services/alert";
import { apiService, getErrorMessage } from "../services/api";
import { allowScreenOff, keepScreenOn } from "../services/keepAwake";
import { QUEUED_MESSAGE } from "../services/offline";
import { WorkoutSession as Session } from "../services/types";
import { exerciseTarget, parseRestSeconds } from "../services/workout";
import { colors, radius, TOUCH } from "../theme";

interface Props {
  session: Session;
  visible: boolean;
  onChange: (session: Session) => void;
  /** Fecha sem perder nada (continua pela tela inicial) */
  onMinimize: () => void;
  /** Terminou: salvo, enfileirado (sem internet) ou descartado */
  onDone: (message: string | null) => void;
}

const HOLD_PREP_MS = 5000;

const clock = (totalSeconds: number) => {
  const s = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
};

/** Modo treino: um exercício por vez, marcando as séries, com cronômetro de descanso. */
export default function WorkoutSession({ session, visible, onChange, onMinimize, onDone }: Props) {
  const insets = useSafeAreaInsets();
  const [now, setNow] = useState(Date.now());
  const [restEndsAt, setRestEndsAt] = useState<number | null>(null);
  const [restTotal, setRestTotal] = useState(0);
  const [restFinished, setRestFinished] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [duration, setDuration] = useState("45");
  const [saving, setSaving] = useState(false);
  // Isometria (prancha, L-sit...): cronômetro da série, com alguns segundos para se posicionar
  const [hold, setHold] = useState<{ exercise: number; set: number; startsAt: number; target: number; buzzed?: boolean } | null>(null);
  const scrollRef = useRef<ScrollViewInstance>(null);

  const index = Math.min(session.current, session.exercises.length - 1);
  const exercise = session.exercises[index];
  const isLast = index === session.exercises.length - 1;
  const restLeft = restEndsAt ? (restEndsAt - now) / 1000 : 0;

  // Relógio (tempo de treino e descanso)
  useEffect(() => {
    if (!visible) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [visible]);

  // Tela acesa enquanto o treino está aberto
  useEffect(() => {
    if (!visible) return;
    keepScreenOn();
    return () => allowScreenOff();
  }, [visible]);

  // Fim do descanso: vibra e avisa
  useEffect(() => {
    if (restEndsAt && now >= restEndsAt) {
      setRestEndsAt(null);
      setRestFinished(true);
      Vibration.vibrate(Platform.OS === "android" ? [0, 350, 150, 350] : 400);
      const id = setTimeout(() => setRestFinished(false), 2500);
      return () => clearTimeout(id);
    }
  }, [now, restEndsAt]);

  // Cronômetro da isometria: vibra quando começa a contar e marca a série sozinho no fim
  useEffect(() => {
    if (!hold) return;
    if (now >= hold.startsAt + hold.target * 1000) finishHold(hold.target);
    else if (!hold.buzzed && now >= hold.startsAt) {
      Vibration.vibrate(150);
      setHold({ ...hold, buzzed: true });
    }
  }, [now, hold]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [index]);

  const update = (next: Session) => {
    onChange(next);
    activeSession.save(next);
  };

  const updateSet = (setIndex: number, patch: Partial<Session["exercises"][number]["sets"][number]>) => {
    const exercises = session.exercises.map((ex, i) =>
      i !== index ? ex : { ...ex, sets: ex.sets.map((s, j) => (j === setIndex ? { ...s, ...patch } : s)) },
    );
    update({ ...session, exercises });
  };

  const toggleSet = (setIndex: number) => {
    const set = exercise.sets[setIndex];
    if (!set.done && toNumber(set.reps) <= 0) {
      return showAlert("Atenção", exercise.timed ? "Coloque quantos segundos você segurou." : "Coloque quantas repetições você fez.");
    }
    if (hold?.set === setIndex && hold.exercise === index) setHold(null);
    updateSet(setIndex, { done: !set.done });
    if (!set.done) {
      const allDone = exercise.sets.every((s, j) => j === setIndex || s.done);
      // Último set do último exercício: não precisa descansar
      if (!(allDone && isLast)) startRest(parseRestSeconds(exercise.restTime));
    }
  };

  const startHold = () => {
    const next = exercise.sets.findIndex((s) => !s.done);
    if (next < 0) return;
    const target = toNumber(exercise.sets[next].reps) || toNumber(exercise.targetReps.replace(/\D+/g, " ").trim().split(" ")[0]) || 30;
    setRestEndsAt(null);
    setRestFinished(false);
    setHold({ exercise: index, set: next, startsAt: Date.now() + HOLD_PREP_MS, target });
  };

  /** Fim da série cronometrada: guarda os segundos, marca como feita e começa o descanso. */
  const finishHold = (seconds: number) => {
    if (!hold) return;
    const h = hold;
    setHold(null);
    Vibration.vibrate(Platform.OS === "android" ? [0, 350, 150, 350] : 400);
    const ex = session.exercises[h.exercise];
    const exercises = session.exercises.map((e, i) =>
      i !== h.exercise ? e : { ...e, sets: e.sets.map((s, j) => (j === h.set ? { ...s, reps: String(seconds), done: true } : s)) },
    );
    update({ ...session, exercises });
    const allDone = ex.sets.every((s, j) => j === h.set || s.done);
    if (!(allDone && h.exercise === session.exercises.length - 1)) startRest(parseRestSeconds(ex.restTime));
  };

  const stopHold = () => {
    if (!hold) return;
    // Ainda se posicionando: só cancela. Já contando: guarda o tempo que segurou.
    if (now < hold.startsAt) setHold(null);
    else finishHold(Math.max(1, Math.round((Date.now() - hold.startsAt) / 1000)));
  };

  const startRest = (seconds: number) => {
    setRestFinished(false);
    setRestTotal(seconds);
    setRestEndsAt(Date.now() + seconds * 1000);
  };

  const addSet = () => {
    const lastSet = exercise.sets[exercise.sets.length - 1];
    const exercises = session.exercises.map((ex, i) =>
      i !== index ? ex : { ...ex, sets: [...ex.sets, { reps: lastSet?.reps ?? "10", weight: lastSet?.weight ?? "0", done: false }] },
    );
    update({ ...session, exercises });
  };

  const removeSet = () => {
    if (exercise.sets.length <= 1) return;
    const exercises = session.exercises.map((ex, i) => (i !== index ? ex : { ...ex, sets: ex.sets.slice(0, -1) }));
    update({ ...session, exercises });
  };

  // --- Cardio ---
  type Cardio = NonNullable<Session["exercises"][number]["cardio"]>;
  const updateCardio = (patch: Partial<Cardio>) => {
    const exercises = session.exercises.map((ex, i) =>
      i !== index || !ex.cardio ? ex : { ...ex, cardio: { ...ex.cardio, ...patch } },
    );
    update({ ...session, exercises });
  };
  const timerMs = (c: Cardio) => (c.timerMs || 0) + (c.timerStartedAt ? now - c.timerStartedAt : 0);
  const toggleTimer = () => {
    const c = exercise.cardio!;
    if (c.timerStartedAt) {
      // Parou: o tempo do cronômetro vai para o campo de minutos
      const total = timerMs(c);
      updateCardio({ timerMs: total, timerStartedAt: null, duration: String(Math.max(1, Math.round(total / 60000))) });
    } else {
      updateCardio({ timerStartedAt: Date.now() });
    }
  };
  const toggleCardioDone = () => {
    const c = exercise.cardio!;
    if (!c.done && toNumber(c.duration) <= 0) return showAlert("Atenção", "Coloque quantos minutos você fez.");
    if (!c.done && c.timerStartedAt) {
      const total = timerMs(c);
      updateCardio({ done: true, timerMs: total, timerStartedAt: null });
      return;
    }
    updateCardio({ done: !c.done });
  };

  const goTo = (next: number) => {
    setHold(null);
    update({ ...session, current: Math.max(0, Math.min(session.exercises.length - 1, next)) });
  };

  const openFinish = () => {
    // Duração sugerida: o tempo com o modo treino aberto, mas nunca menos que o cardio anotado
    const elapsedMin = Math.round((Date.now() - session.startedAt) / 60000);
    setDuration(String(Math.max(1, elapsedMin, sessionTotals(session).cardioMinutes)));
    setHold(null);
    setFinishing(true);
  };

  const save = async () => {
    const minutes = parseInt(duration, 10);
    if (isNaN(minutes) || minutes < 1 || minutes > 600) {
      return showAlert("Atenção", "A duração deve ficar entre 1 e 600 minutos.");
    }
    const exercises = session.exercises
      .map((ex) =>
        ex.cardio
          ? {
              exercise: ex.exercise,
              sets: [],
              duration_minutes: ex.cardio.done ? Math.round(toNumber(ex.cardio.duration)) : 0,
              distance_km: toNumber(ex.cardio.distance) || null,
            }
          : {
              exercise: ex.exercise,
              sets: ex.sets.filter((s) => s.done).map((s) => ({ reps: toNumber(s.reps), weight: toNumber(s.weight) })),
            },
      )
      .filter((ex) => ex.sets.length > 0 || (ex.duration_minutes ?? 0) > 0);
    setSaving(true);
    try {
      const { queued } = await apiService.saveSession({ date: session.date, duration_minutes: minutes, exercises });
      await activeSession.clear();
      setFinishing(false);
      setRestEndsAt(null);
      onDone(queued ? QUEUED_MESSAGE : "Treino salvo. Mandou bem!");
    } catch (error) {
      showAlert("Erro", getErrorMessage(error, "Não foi possível salvar o treino."));
    } finally {
      setSaving(false);
    }
  };

  const discard = async () => {
    const ok = await confirmAction("Descartar treino", "Apagar as séries marcadas e sair do modo treino?", "Descartar");
    if (!ok) return;
    await activeSession.clear();
    setFinishing(false);
    setRestEndsAt(null);
    onDone(null);
  };

  const totals = sessionTotals(session);
  const elapsed = (now - session.startedAt) / 1000;
  const cardio = exercise.cardio;
  const doneHere = cardio ? (cardio.done ? 1 : 0) : exercise.sets.filter((s) => s.done).length;
  const doneAll = cardio ? cardio.done : doneHere === exercise.sets.length;
  const nextSet = Math.max(0, exercise.sets.findIndex((s) => !s.done));
  const nothingDone = totals.sets === 0 && totals.cardioMinutes === 0;
  const finishSummary = [
    totals.sets || !totals.cardioMinutes
      ? `${totals.sets} ${totals.sets === 1 ? "série feita" : "séries feitas"}`
      : null,
    totals.volume ? `${totals.volume.toLocaleString("pt-BR")} kg levantados` : null,
    totals.cardioMinutes ? `${totals.cardioMinutes} min de cardio` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onMinimize} statusBarTranslucent>
      <View style={[styles.container, { paddingTop: insets.top + 6 }]}>
        {/* Topo */}
        <View style={styles.header}>
          <TouchableOpacity
            onPress={onMinimize}
            style={styles.iconButton}
            accessibilityRole="button"
            accessibilityLabel="Minimizar o treino (continua pela tela inicial)"
          >
            <Ionicons name="chevron-down" size={26} color={colors.text} />
          </TouchableOpacity>
          <View style={{ flex: 1, alignItems: "center" }}>
            <Text style={styles.headerTitle} numberOfLines={1}>
              {session.dayTitle}
            </Text>
            <Text style={styles.headerClock}>{clock(elapsed)}</Text>
          </View>
          <TouchableOpacity onPress={openFinish} style={styles.finishLink} accessibilityRole="button">
            <Text style={styles.finishLinkText}>Finalizar</Text>
          </TouchableOpacity>
        </View>

        {/* Progresso pelos exercícios */}
        <View style={styles.progress}>
          {session.exercises.map((ex, i) => {
            const complete = ex.cardio ? ex.cardio.done : ex.sets.every((s) => s.done);
            const started = ex.cardio ? !!ex.cardio.timerStartedAt || ex.cardio.done : ex.sets.some((s) => s.done);
            return (
              <TouchableOpacity
                key={i}
                onPress={() => goTo(i)}
                style={[
                  styles.progressBar,
                  started && styles.progressStarted,
                  complete && styles.progressDone,
                  i === index && styles.progressCurrent,
                ]}
                accessibilityRole="button"
                accessibilityLabel={`Exercício ${i + 1}: ${ex.name}${complete ? ", feito" : ""}`}
                hitSlop={{ top: 12, bottom: 12 }}
              />
            );
          })}
        </View>

        <ScrollView ref={scrollRef} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <ExerciseMedia url={exercise.demonstration_url} style={styles.media} iconSize={40} />
          <Text style={styles.counter}>
            Exercício {index + 1} de {session.exercises.length}
          </Text>
          <Text style={styles.name}>{exercise.name}</Text>
          <Text style={styles.target}>
            {cardio
              ? `Meta: ${exerciseTarget({
                  sets: 1,
                  reps: "",
                  is_cardio: true,
                  duration_minutes: cardio.targetDuration,
                  distance_km: cardio.targetDistance,
                })}`
              : `Meta: ${exercise.targetSets} × ${exercise.targetReps}${exercise.restTime ? ` · descanso ${exercise.restTime}` : ""}`}
          </Text>

          {cardio ? (
            <View style={{ marginTop: 18, gap: 12 }}>
              <View style={styles.cardioRow}>
                <View style={styles.cardioField}>
                  <Text style={styles.th}>TEMPO (MIN)</Text>
                  <TextInput
                    style={[styles.setInput, styles.cardioInput]}
                    value={cardio.duration}
                    onChangeText={(t) => updateCardio({ duration: t.replace(/[^0-9]/g, "") })}
                    keyboardType="number-pad"
                    inputMode="numeric"
                    selectTextOnFocus
                    maxLength={3}
                    accessibilityLabel="Tempo em minutos"
                  />
                </View>
                <View style={styles.cardioField}>
                  <Text style={styles.th}>DISTÂNCIA (KM)</Text>
                  <TextInput
                    style={[styles.setInput, styles.cardioInput]}
                    value={cardio.distance}
                    onChangeText={(t) => updateCardio({ distance: t.replace(/[^0-9.,]/g, "") })}
                    keyboardType="decimal-pad"
                    inputMode="decimal"
                    selectTextOnFocus
                    maxLength={6}
                    placeholder="—"
                    placeholderTextColor={colors.textFaint}
                    accessibilityLabel="Distância em quilômetros (opcional)"
                  />
                </View>
              </View>
              <TouchableOpacity
                style={[styles.timer, !!cardio.timerStartedAt && styles.timerOn]}
                onPress={toggleTimer}
                accessibilityRole="button"
                accessibilityLabel={cardio.timerStartedAt ? "Parar cronômetro" : "Ligar cronômetro"}
              >
                <Ionicons
                  name={cardio.timerStartedAt ? "pause" : "stopwatch-outline"}
                  size={20}
                  color={cardio.timerStartedAt ? colors.accent : colors.textMuted}
                />
                <Text style={[styles.timerText, !!cardio.timerStartedAt && { color: colors.text }]}>
                  {cardio.timerStartedAt || cardio.timerMs
                    ? clock(timerMs(cardio) / 1000)
                    : "Cronômetro (opcional)"}
                </Text>
                {!!cardio.timerStartedAt && <Text style={styles.timerHint}>tocar para parar</Text>}
              </TouchableOpacity>
              <Button
                label={cardio.done ? "Feito" : "Marcar como feito"}
                icon="checkmark"
                variant={cardio.done ? "primary" : "secondary"}
                onPress={toggleCardioDone}
              />
            </View>
          ) : (
            <>
          <View style={styles.tableHead}>
            <Text style={[styles.th, { width: 44 }]}>SÉRIE</Text>
            <Text style={[styles.th, { flex: 1 }]}>{exercise.timed ? "EXTRA (KG)" : "CARGA (KG)"}</Text>
            <Text style={[styles.th, { flex: 1 }]}>{exercise.timed ? "SEGUNDOS" : "REPETIÇÕES"}</Text>
            <View style={{ width: TOUCH + 4 }} />
          </View>
          {exercise.sets.map((s, i) => (
            <View key={i} style={[styles.setRow, s.done && styles.setRowDone]}>
              <Text style={[styles.setNumber, s.done && { color: colors.accent }]}>{i + 1}</Text>
              {/* A View segura a largura: na web o campo de texto tem largura mínima própria */}
              <View style={styles.setCell}>
                <TextInput
                  style={styles.setInput}
                  value={s.weight}
                  onChangeText={(t) => updateSet(i, { weight: t.replace(/[^0-9.,]/g, "") })}
                  keyboardType="decimal-pad"
                  inputMode="decimal"
                  selectTextOnFocus
                  maxLength={6}
                  accessibilityLabel={`Carga da série ${i + 1}`}
                />
              </View>
              <View style={styles.setCell}>
                <TextInput
                  style={styles.setInput}
                  value={s.reps}
                  onChangeText={(t) => updateSet(i, { reps: t.replace(/[^0-9]/g, "") })}
                  keyboardType="number-pad"
                  inputMode="numeric"
                  selectTextOnFocus
                  maxLength={exercise.timed ? 4 : 3}
                  accessibilityLabel={exercise.timed ? `Segundos da série ${i + 1}` : `Repetições da série ${i + 1}`}
                />
              </View>
              <TouchableOpacity
                style={[styles.check, s.done && styles.checkDone]}
                onPress={() => toggleSet(i)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: s.done }}
                accessibilityLabel={`Série ${i + 1} feita`}
              >
                <Ionicons name="checkmark" size={24} color={s.done ? colors.onAccent : colors.textFaint} />
              </TouchableOpacity>
            </View>
          ))}
          <View style={styles.setActions}>
            <TouchableOpacity onPress={addSet} style={styles.setAction} accessibilityRole="button">
              <Ionicons name="add" size={18} color={colors.accent} />
              <Text style={styles.setActionText}>Série</Text>
            </TouchableOpacity>
            {exercise.sets.length > 1 && (
              <TouchableOpacity onPress={removeSet} style={styles.setAction} accessibilityRole="button">
                <Ionicons name="remove" size={18} color={colors.textMuted} />
                <Text style={[styles.setActionText, { color: colors.textMuted }]}>Série</Text>
              </TouchableOpacity>
            )}
            <Text style={styles.setSummary}>
              {doneHere} de {exercise.sets.length} feitas
            </Text>
          </View>
          {exercise.timed && !doneAll && !hold && (
            <Button
              label={`Cronometrar série ${nextSet + 1} · ${toNumber(exercise.sets[nextSet]?.reps) || 30}s`}
              icon="stopwatch-outline"
              variant="secondary"
              onPress={startHold}
              style={{ marginTop: 12 }}
            />
          )}
            </>
          )}
        </ScrollView>

        {/* Série cronometrada (isometria) */}
        {hold && (
          <View style={styles.rest}>
            <View style={{ flex: 1 }}>
              <Text style={styles.restLabel}>
                {now < hold.startsAt ? "Prepare-se" : `Série ${hold.set + 1} · segure firme`}
              </Text>
              <Text style={styles.restClock}>
                {now < hold.startsAt
                  ? Math.ceil((hold.startsAt - now) / 1000)
                  : `${clock((now - hold.startsAt) / 1000)} / ${clock(hold.target)}`}
              </Text>
              <View style={styles.restTrack}>
                <View
                  style={[
                    styles.restFill,
                    { width: `${now < hold.startsAt ? 0 : Math.min(100, (100 * (now - hold.startsAt)) / (hold.target * 1000))}%` },
                  ]}
                />
              </View>
            </View>
            <TouchableOpacity
              style={[styles.restButton, styles.restSkip]}
              onPress={stopHold}
              accessibilityRole="button"
              accessibilityLabel={now < hold.startsAt ? "Cancelar o cronômetro" : "Parar e guardar o tempo"}
            >
              <Text style={[styles.restButtonText, { color: colors.onAccent }]}>
                {now < hold.startsAt ? "Cancelar" : "Parar"}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Descanso */}
        {!hold && (restEndsAt || restFinished) && (
          <View style={[styles.rest, restFinished && styles.restDone]}>
            {restFinished ? (
              <Text style={styles.restReady}>Descanso acabou. Próxima série!</Text>
            ) : (
              <>
                <View style={{ flex: 1 }}>
                  <Text style={styles.restLabel}>Descanso</Text>
                  <Text style={styles.restClock}>{clock(restLeft)}</Text>
                  <View style={styles.restTrack}>
                    <View style={[styles.restFill, { width: `${restTotal ? (100 * restLeft) / restTotal : 0}%` }]} />
                  </View>
                </View>
                <TouchableOpacity
                  style={styles.restButton}
                  onPress={() => restEndsAt && setRestEndsAt(Math.max(Date.now(), restEndsAt - 15000))}
                  accessibilityRole="button"
                  accessibilityLabel="Menos 15 segundos"
                >
                  <Text style={styles.restButtonText}>−15</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.restButton}
                  onPress={() => restEndsAt && setRestEndsAt(restEndsAt + 15000)}
                  accessibilityRole="button"
                  accessibilityLabel="Mais 15 segundos"
                >
                  <Text style={styles.restButtonText}>+15</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.restButton, styles.restSkip]}
                  onPress={() => setRestEndsAt(null)}
                  accessibilityRole="button"
                >
                  <Text style={[styles.restButtonText, { color: colors.onAccent }]}>Pular</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        )}

        {/* Navegação */}
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          <TouchableOpacity
            style={[styles.navButton, index === 0 && { opacity: 0.35 }]}
            onPress={() => goTo(index - 1)}
            disabled={index === 0}
            accessibilityRole="button"
            accessibilityLabel="Exercício anterior"
          >
            <Ionicons name="chevron-back" size={24} color={colors.text} />
          </TouchableOpacity>
          {isLast ? (
            <Button label="Finalizar treino" icon="flag" onPress={openFinish} style={{ flex: 1 }} />
          ) : (
            <Button
              label="Próximo exercício"
              onPress={() => goTo(index + 1)}
              variant={doneAll ? "primary" : "secondary"}
              style={{ flex: 1 }}
            />
          )}
        </View>

        <BottomSheet
          visible={finishing}
          onClose={() => setFinishing(false)}
          title="Finalizar treino"
          subtitle={finishSummary}
          footer={
            <View style={{ gap: 10 }}>
              <Button
                label="Salvar treino"
                icon="checkmark"
                onPress={save}
                loading={saving}
                disabled={nothingDone}
              />
              <Button label="Descartar" variant="ghost" onPress={discard} />
            </View>
          }
        >
          <View style={{ paddingHorizontal: 16, paddingBottom: 8 }}>
            <Stepper label="Duração" value={duration} onChange={setDuration} step={5} min={1} max={600} unit="min" />
            <Text style={styles.finishHint}>
              {nothingDone
                ? "Marque pelo menos uma série ou um cardio como feito para salvar."
                : "O treino entra no histórico, na sua evolução e no mapa muscular. Séries não marcadas ficam de fora."}
            </Text>
          </View>
        </BottomSheet>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 8, minHeight: 52 },
  iconButton: { width: TOUCH + 4, height: TOUCH + 4, alignItems: "center", justifyContent: "center" },
  headerTitle: { color: colors.textMuted, fontSize: 14, fontWeight: "700" },
  headerClock: { color: colors.text, fontSize: 20, fontWeight: "800", fontVariant: ["tabular-nums"] },
  finishLink: { height: TOUCH, paddingHorizontal: 12, justifyContent: "center" },
  finishLinkText: { color: colors.accent, fontSize: 15, fontWeight: "800" },

  progress: { flexDirection: "row", gap: 4, paddingHorizontal: 16, paddingVertical: 10 },
  progressBar: { flex: 1, height: 6, borderRadius: 3, backgroundColor: "#2A2A2A" },
  progressStarted: { backgroundColor: colors.accentMid },
  progressDone: { backgroundColor: colors.accent },
  progressCurrent: { borderWidth: 1.5, borderColor: colors.text, height: 8, marginTop: -1 },

  content: { paddingHorizontal: 16, paddingBottom: 24 },
  media: { width: "100%", height: 190, borderRadius: radius.lg },
  counter: { color: colors.textFaint, fontSize: 13, fontWeight: "700", marginTop: 14 },
  name: { color: colors.text, fontSize: 22, fontWeight: "800", marginTop: 2 },
  target: { color: colors.textMuted, fontSize: 15, marginTop: 4 },

  tableHead: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 18, marginBottom: 6 },
  th: { color: colors.textFaint, fontSize: 11, fontWeight: "800", letterSpacing: 0.5, textAlign: "center" },
  setRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 6,
    marginBottom: 8,
  },
  setRowDone: { borderColor: colors.accentBorder, backgroundColor: colors.accentTint },
  setNumber: { width: 38, textAlign: "center", color: colors.textMuted, fontSize: 16, fontWeight: "800" },
  setCell: { flex: 1, minWidth: 0 },
  setInput: {
    width: "100%",
    minWidth: 0,
    height: 48,
    borderRadius: radius.sm,
    backgroundColor: colors.bg,
    color: colors.text,
    fontSize: 18,
    fontWeight: "800",
    textAlign: "center",
    outlineWidth: 0,
  },
  check: {
    width: TOUCH + 4,
    height: 48,
    borderRadius: radius.sm,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  checkDone: { backgroundColor: colors.accent, borderColor: colors.accent },
  setActions: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 },
  setAction: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    height: 40,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
  },
  setActionText: { color: colors.accent, fontSize: 14, fontWeight: "700" },
  setSummary: { color: colors.textFaint, fontSize: 13, marginLeft: "auto" },

  rest: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginHorizontal: 12,
    marginBottom: 8,
    padding: 12,
    borderRadius: radius.lg,
    backgroundColor: "#202020",
    borderWidth: 1,
    borderColor: colors.border,
  },
  restDone: { backgroundColor: colors.accent, borderColor: colors.accent, justifyContent: "center" },
  restReady: { color: colors.onAccent, fontSize: 16, fontWeight: "800", paddingVertical: 10 },
  restLabel: { color: colors.textFaint, fontSize: 12, fontWeight: "700" },
  restClock: { color: colors.text, fontSize: 26, fontWeight: "800", fontVariant: ["tabular-nums"] },
  restTrack: { height: 4, borderRadius: 2, backgroundColor: "#333", marginTop: 6, overflow: "hidden" },
  restFill: { height: 4, backgroundColor: colors.accent },
  restButton: {
    minWidth: 52,
    height: TOUCH,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  restSkip: { backgroundColor: colors.accent, borderColor: colors.accent },
  restButtonText: { color: colors.text, fontSize: 15, fontWeight: "800" },

  footer: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  navButton: {
    width: 56,
    height: 52,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  cardioRow: { flexDirection: "row", gap: 10 },
  cardioField: { flex: 1, minWidth: 0, gap: 6 },
  cardioInput: { height: 60, fontSize: 24, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  timer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 52,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  timerOn: { borderColor: colors.accentBorder, backgroundColor: colors.accentTint },
  timerText: { color: colors.textMuted, fontSize: 16, fontWeight: "800", fontVariant: ["tabular-nums"] },
  timerHint: { color: colors.textFaint, fontSize: 12, marginLeft: "auto" },
  finishHint: { color: colors.textFaint, fontSize: 14, lineHeight: 20, marginTop: 12 },
});
