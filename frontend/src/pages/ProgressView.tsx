import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

import BottomSheet from "../components/BottomSheet";
import ExerciseMedia from "../components/ExerciseMedia";
import LineChart from "../components/LineChart";
import { EmptyState, formatNumber, SegmentedControl, useBottomSpace } from "../components/ui";
import { apiService } from "../services/api";
import { CardioProgressDetail, ProgressDetail, ProgressItem, TimedProgressDetail } from "../services/types";
import { formatPace } from "../services/workout";
import { colors, radius } from "../theme";

const shortDate = (iso: string) => {
  const [, m, d] = iso.split("-");
  return `${d}/${m}`;
};

/** 45 -> "45s", 90 -> "1:30" */
const seconds = (s: number) => (s < 60 ? `${s}s` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`);

const longDate = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString("pt-BR", { day: "numeric", month: "short" }).replace(".", "");

type Metric = "weight" | "est" | "volume";

/** Evolução por exercício: o que você fez no modo treino vira gráfico de carga. */
export default function ProgressView() {
  const bottomSpace = useBottomSpace();
  const [items, setItems] = useState<ProgressItem[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [openId, setOpenId] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      setItems(await apiService.getProgressList());
    } catch {
      setItems((prev) => prev ?? []);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (items === null) {
    return <ActivityIndicator color={colors.accent} style={{ marginTop: 40 }} />;
  }

  return (
    <>
      <FlatList
        data={items}
        keyExtractor={(i) => String(i.exercise)}
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 4, paddingBottom: bottomSpace + 24, flexGrow: 1 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={colors.accent}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
          />
        }
        ListEmptyComponent={
          <EmptyState
            icon="trending-up"
            title="Nada para mostrar ainda"
            message="Use “Começar treino” na tela inicial e marque as séries com a carga. Cada exercício ganha um gráfico aqui."
          />
        }
        renderItem={({ item }) => {
          const gain = item.last_weight - item.best_weight;
          const main = item.is_cardio
            ? item.last_distance
              ? `${formatNumber(item.last_distance)} km`
              : `${item.last_duration} min`
            : item.is_timed
              ? seconds(item.last_time || 0)
              : `${formatNumber(item.last_weight)} kg`;
          const sub = item.is_timed
            ? item.last_time === item.best_time
              ? "recorde"
              : `recorde ${seconds(item.best_time || 0)}`
            : item.is_cardio
            ? item.last_distance
              ? `${item.last_duration} min`
              : item.last_duration === item.best_duration
                ? "recorde"
                : `recorde ${item.best_duration} min`
            : gain === 0
              ? "recorde"
              : `recorde ${formatNumber(item.best_weight)}`;
          return (
            <TouchableOpacity
              style={styles.row}
              onPress={() => setOpenId(item.exercise)}
              accessibilityRole="button"
              accessibilityLabel={`${item.name}, última vez ${main}`}
            >
              <ExerciseMedia url={item.demonstration_url} style={styles.thumb} animate={false} iconSize={20} />
              <View style={{ flex: 1 }}>
                <Text style={styles.name} numberOfLines={1}>
                  {item.name}
                </Text>
                <Text style={styles.meta}>
                  {item.primary_muscle} · {item.sessions}{" "}
                  {item.sessions === 1 ? "treino" : "treinos"}
                </Text>
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <Text style={styles.weight}>{main}</Text>
                <Text style={styles.best}>{sub}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textFaint} />
            </TouchableOpacity>
          );
        }}
      />
      <ProgressSheet exerciseId={openId} onClose={() => setOpenId(null)} />
    </>
  );
}

function ProgressSheet({ exerciseId, onClose }: { exerciseId: number | null; onClose: () => void }) {
  const [detail, setDetail] = useState<ProgressDetail | CardioProgressDetail | TimedProgressDetail | null>(null);

  useEffect(() => {
    setDetail(null);
    if (exerciseId == null) return;
    apiService
      .getProgress(exerciseId)
      .then(setDetail)
      .catch(() => onClose());
  }, [exerciseId]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <BottomSheet visible={exerciseId != null} onClose={onClose} title={detail?.exercise.name ?? "Evolução"} tall>
      {!detail ? (
        <ActivityIndicator color={colors.accent} style={{ marginVertical: 40 }} />
      ) : (
        <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24, gap: 14 }}>
          {detail.exercise.is_cardio ? (
            <CardioDetail detail={detail as CardioProgressDetail} />
          ) : detail.exercise.is_timed ? (
            <TimedDetail detail={detail as TimedProgressDetail} />
          ) : (
            <StrengthDetail detail={detail as ProgressDetail} />
          )}
        </ScrollView>
      )}
    </BottomSheet>
  );
}

function StrengthDetail({ detail }: { detail: ProgressDetail }) {
  const [metric, setMetric] = useState<Metric>("weight");
  const points = useMemo(
    () =>
      detail.points.map((p) => ({
        label: shortDate(p.date),
        value: metric === "weight" ? p.best_weight : metric === "est" ? p.est_1rm : p.volume,
      })),
    [detail, metric],
  );

  return (
    <>
      {!!detail.suggestion && (
        <View style={styles.suggestion}>
          <Ionicons name="arrow-up-circle" size={22} color={colors.accent} />
          <Text style={styles.suggestionText}>{detail.suggestion}</Text>
        </View>
      )}

      <View style={styles.stats}>
        <Stat label="Recorde" value={detail.record ? `${formatNumber(detail.record.weight)} kg` : "—"} />
        <Stat label="Repetições" value={detail.record ? `${detail.record.reps}` : "—"} />
        <Stat label="Treinos" value={String(detail.points.length)} />
      </View>

      <SegmentedControl
        value={metric}
        onChange={setMetric}
        style={{ marginHorizontal: 0, marginBottom: 0 }}
        options={[
          { value: "weight", label: "Carga" },
          { value: "est", label: "Força est." },
          { value: "volume", label: "Volume" },
        ]}
      />
      {points.length > 1 ? (
        <LineChart points={points} unit=" kg" />
      ) : (
        <Text style={styles.hint}>Faça mais um treino com esse exercício para ver a linha de evolução.</Text>
      )}
      {metric === "est" && (
        <Text style={styles.hint}>Força estimada: quanto você levantaria em 1 repetição, calculado pela sua melhor série.</Text>
      )}

      <Text style={styles.sectionTitle}>Treinos</Text>
      {[...detail.points].reverse().map((p) => (
        <View key={p.date} style={styles.session}>
          <Text style={styles.sessionDate}>{longDate(p.date)}</Text>
          <Text style={styles.sessionSets}>
            {p.sets.map((s) => `${formatNumber(s.weight)}×${s.reps}`).join("  ·  ")}
          </Text>
        </View>
      ))}
    </>
  );
}

/** Isometria (prancha, L-sit...): melhor tempo segurando em cada treino. */
function TimedDetail({ detail }: { detail: TimedProgressDetail }) {
  const [metric, setMetric] = useState<"best" | "total">("best");
  const points = useMemo(
    () => detail.points.map((p) => ({ label: shortDate(p.date), value: metric === "best" ? p.best_time : p.total_time })),
    [detail, metric],
  );
  const record = detail.record;

  return (
    <>
      {!!detail.suggestion && (
        <View style={styles.suggestion}>
          <Ionicons name="arrow-up-circle" size={22} color={colors.accent} />
          <Text style={styles.suggestionText}>{detail.suggestion}</Text>
        </View>
      )}

      <View style={styles.stats}>
        <Stat label="Recorde" value={record ? seconds(record.seconds) : "—"} />
        <Stat label="Carga extra" value={record?.weight ? `${formatNumber(record.weight)} kg` : "—"} />
        <Stat label="Treinos" value={String(detail.points.length)} />
      </View>

      <SegmentedControl
        value={metric}
        onChange={setMetric}
        style={{ marginHorizontal: 0, marginBottom: 0 }}
        options={[
          { value: "best", label: "Melhor série" },
          { value: "total", label: "Tempo total" },
        ]}
      />
      {points.length > 1 ? (
        <LineChart points={points} format={seconds} />
      ) : (
        <Text style={styles.hint}>Faça mais um treino com esse exercício para ver a linha de evolução.</Text>
      )}

      <Text style={styles.sectionTitle}>Treinos</Text>
      {[...detail.points].reverse().map((p) => (
        <View key={p.date} style={styles.session}>
          <Text style={styles.sessionDate}>{longDate(p.date)}</Text>
          <Text style={styles.sessionSets}>
            {p.sets.map((s) => (s.weight ? `${seconds(s.seconds)} +${formatNumber(s.weight)}kg` : seconds(s.seconds))).join("  ·  ")}
          </Text>
        </View>
      ))}
    </>
  );
}

type CardioMetric = "distance" | "duration" | "pace";

function CardioDetail({ detail }: { detail: CardioProgressDetail }) {
  const hasDistance = detail.points.some((p) => p.distance);
  const [metric, setMetric] = useState<CardioMetric>(hasDistance ? "distance" : "duration");
  const chartPoints = useMemo(
    () =>
      detail.points
        .filter((p) => metric === "duration" || p.distance)
        .map((p) => ({
          label: shortDate(p.date),
          value: metric === "distance" ? (p.distance as number) : metric === "pace" ? (p.pace as number) : p.duration,
        })),
    [detail, metric],
  );
  const record = detail.record;
  const bestPace = Math.min(...detail.points.filter((p) => p.pace).map((p) => p.pace as number));

  return (
    <>
      <View style={styles.stats}>
        {record?.distance ? (
          <Stat label="Maior distância" value={`${formatNumber(record.distance)} km`} />
        ) : (
          <Stat label="Mais longo" value={record ? `${record.duration} min` : "—"} />
        )}
        <Stat label="Melhor ritmo" value={Number.isFinite(bestPace) ? formatPace(bestPace) : "—"} />
        <Stat label="Treinos" value={String(detail.points.length)} />
      </View>

      {hasDistance && (
        <SegmentedControl
          value={metric}
          onChange={setMetric}
          style={{ marginHorizontal: 0, marginBottom: 0 }}
          options={[
            { value: "distance", label: "Distância" },
            { value: "duration", label: "Tempo" },
            { value: "pace", label: "Ritmo" },
          ]}
        />
      )}
      {chartPoints.length > 1 ? (
        <LineChart
          points={chartPoints}
          unit={metric === "distance" ? " km" : " min"}
          format={metric === "pace" ? formatPace : undefined}
          lowerIsBetter={metric === "pace"}
        />
      ) : (
        <Text style={styles.hint}>Faça mais um treino desse para ver a linha de evolução.</Text>
      )}
      {metric === "pace" && <Text style={styles.hint}>Ritmo: quantos minutos você leva para fazer 1 km. Quanto menor, melhor.</Text>}
      {!hasDistance && (
        <Text style={styles.hint}>Anote a distância no modo treino para ver também a distância e o ritmo.</Text>
      )}

      <Text style={styles.sectionTitle}>Treinos</Text>
      {[...detail.points].reverse().map((p) => (
        <View key={p.date} style={styles.session}>
          <Text style={styles.sessionDate}>{longDate(p.date)}</Text>
          <Text style={styles.sessionSets}>
            {[`${p.duration} min`, p.distance ? `${formatNumber(p.distance)} km` : null, p.pace ? formatPace(p.pace) : null]
              .filter(Boolean)
              .join("  ·  ")}
          </Text>
        </View>
      ))}
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 10,
    marginBottom: 8,
    minHeight: 64,
  },
  thumb: { width: 48, height: 48, borderRadius: radius.sm },
  name: { color: colors.text, fontSize: 16, fontWeight: "700" },
  meta: { color: colors.textFaint, fontSize: 13, marginTop: 2 },
  weight: { color: colors.text, fontSize: 16, fontWeight: "800" },
  best: { color: colors.textFaint, fontSize: 12, marginTop: 2 },
  suggestion: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    borderRadius: radius.md,
    padding: 12,
  },
  suggestionText: { color: colors.text, fontSize: 15, fontWeight: "700", flex: 1 },
  stats: { flexDirection: "row", gap: 8 },
  stat: { flex: 1, backgroundColor: colors.card, borderRadius: radius.md, padding: 12, alignItems: "center" },
  statValue: { color: colors.text, fontSize: 18, fontWeight: "800" },
  statLabel: { color: colors.textFaint, fontSize: 12, marginTop: 2 },
  hint: { color: colors.textFaint, fontSize: 13, lineHeight: 19 },
  sectionTitle: { color: colors.text, fontSize: 13, fontWeight: "800", letterSpacing: 1, textTransform: "uppercase", marginTop: 4 },
  session: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 10 },
  sessionDate: { color: colors.textMuted, fontSize: 13, fontWeight: "700" },
  sessionSets: { color: colors.text, fontSize: 15, marginTop: 2 },
});
