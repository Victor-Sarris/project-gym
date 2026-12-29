import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import BottomSheet from "../components/BottomSheet";
import ExerciseMedia from "../components/ExerciseMedia";
import LineChart from "../components/LineChart";
import { EmptyState, formatNumber, SegmentedControl, useBottomSpace } from "../components/ui";
import { apiService } from "../services/api";
import { ProgressDetail, ProgressItem } from "../services/types";
import { colors, radius } from "../theme";

const shortDate = (iso: string) => {
  const [, m, d] = iso.split("-");
  return `${d}/${m}`;
};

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
          return (
            <TouchableOpacity
              style={styles.row}
              onPress={() => setOpenId(item.exercise)}
              accessibilityRole="button"
              accessibilityLabel={`${item.name}, última carga ${formatNumber(item.last_weight)} quilos`}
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
                <Text style={styles.weight}>{formatNumber(item.last_weight)} kg</Text>
                <Text style={styles.best}>
                  {gain === 0 ? "recorde" : `recorde ${formatNumber(item.best_weight)}`}
                </Text>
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
  const [detail, setDetail] = useState<ProgressDetail | null>(null);
  const [metric, setMetric] = useState<Metric>("weight");

  useEffect(() => {
    setDetail(null);
    setMetric("weight");
    if (exerciseId == null) return;
    apiService
      .getProgress(exerciseId)
      .then(setDetail)
      .catch(() => onClose());
  }, [exerciseId]); // eslint-disable-line react-hooks/exhaustive-deps

  const points = useMemo(
    () =>
      (detail?.points ?? []).map((p) => ({
        label: shortDate(p.date),
        value: metric === "weight" ? p.best_weight : metric === "est" ? p.est_1rm : p.volume,
      })),
    [detail, metric],
  );

  return (
    <BottomSheet visible={exerciseId != null} onClose={onClose} title={detail?.exercise.name ?? "Evolução"} tall>
      {!detail ? (
        <ActivityIndicator color={colors.accent} style={{ marginVertical: 40 }} />
      ) : (
        <View style={{ paddingHorizontal: 16, paddingBottom: 16, gap: 14 }}>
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
        </View>
      )}
    </BottomSheet>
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
