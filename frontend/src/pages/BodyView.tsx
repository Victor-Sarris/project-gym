import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";

import BottomSheet from "../components/BottomSheet";
import LineChart from "../components/LineChart";
import { Button, EmptyState, formatNumber, Stepper, useBottomSpace, useToast } from "../components/ui";
import { confirmAction, showAlert } from "../services/alert";
import { apiService, getErrorMessage } from "../services/api";
import { QUEUED_MESSAGE } from "../services/offline";
import { BodyMeasurement, MeasurementField } from "../services/types";
import { colors, dateKey, radius } from "../theme";

const LABELS: Record<MeasurementField, { label: string; unit: string }> = {
  weight: { label: "Peso", unit: "kg" },
  body_fat: { label: "Gordura", unit: "%" },
  waist: { label: "Cintura", unit: "cm" },
  chest: { label: "Peito", unit: "cm" },
  hip: { label: "Quadril", unit: "cm" },
  arm: { label: "Braço", unit: "cm" },
  thigh: { label: "Coxa", unit: "cm" },
};
const EXTRA_FIELDS: MeasurementField[] = ["body_fat", "waist", "chest", "hip", "arm", "thigh"];

const longDate = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString("pt-BR", { day: "numeric", month: "short", year: "numeric" }).replace(".", "");

const toNumber = (text: string) => {
  const n = parseFloat(text.replace(",", "."));
  return isNaN(n) ? null : n;
};

/** Corpo e medidas: tudo opcional. Basta o peso; o resto aparece em "Mais medidas". */
export default function BodyView() {
  const bottomSpace = useBottomSpace();
  const { toast, showToast } = useToast();
  const [items, setItems] = useState<BodyMeasurement[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [editing, setEditing] = useState<BodyMeasurement | "new" | null>(null);
  const [profileWeight, setProfileWeight] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      setItems(await apiService.getMeasurements());
    } catch {
      setItems((prev) => prev ?? []);
    }
  }, []);

  useEffect(() => {
    load();
    apiService
      .getProfile()
      .then((p) => setProfileWeight(p.weight ?? null))
      .catch(() => {});
  }, [load]);

  const weightPoints = useMemo(
    () =>
      (items ?? [])
        .filter((m) => m.weight != null)
        .slice(0, 30)
        .reverse()
        .map((m) => ({ label: m.date.slice(8, 10) + "/" + m.date.slice(5, 7), value: m.weight as number })),
    [items],
  );

  if (items === null) return <ActivityIndicator color={colors.accent} style={{ marginTop: 40 }} />;

  const latest = items[0];
  const first = [...items].reverse().find((m) => m.weight != null);
  const lastWeight = items.find((m) => m.weight != null);
  const diff = first && lastWeight && first !== lastWeight ? (lastWeight.weight as number) - (first.weight as number) : null;

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 4, paddingBottom: bottomSpace + 90 }}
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
      >
        {items.length === 0 ? (
          <EmptyState
            icon="body-outline"
            title="Acompanhe seu corpo"
            message="Registre o peso de vez em quando. Se quiser, adicione medidas e uma foto para comparar depois."
            action={<Button label="Registrar agora" icon="add" onPress={() => setEditing("new")} compact />}
          />
        ) : (
          <>
            {lastWeight && (
              <View style={styles.card}>
                <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 10 }}>
                  <Text style={styles.big}>{formatNumber(lastWeight.weight as number)} kg</Text>
                  {diff != null && (
                    <Text style={[styles.diff, { color: diff <= 0 ? colors.accent : colors.textMuted }]}>
                      {diff > 0 ? "+" : ""}
                      {formatNumber(Math.round(diff * 10) / 10)} kg desde {longDate(first!.date)}
                    </Text>
                  )}
                </View>
                {weightPoints.length > 1 && (
                  <View style={{ marginTop: 12 }}>
                    <LineChart points={weightPoints} unit=" kg" />
                  </View>
                )}
              </View>
            )}

            {latest && EXTRA_FIELDS.some((f) => latest[f] != null) && (
              <View style={styles.grid}>
                {EXTRA_FIELDS.filter((f) => latest[f] != null).map((f) => (
                  <View key={f} style={styles.gridItem}>
                    <Text style={styles.gridValue}>
                      {formatNumber(latest[f] as number)}
                      <Text style={styles.gridUnit}> {LABELS[f].unit}</Text>
                    </Text>
                    <Text style={styles.gridLabel}>{LABELS[f].label}</Text>
                  </View>
                ))}
              </View>
            )}

            <Text style={styles.sectionTitle}>Registros</Text>
            {items.map((m) => (
              <TouchableOpacity
                key={m.date}
                style={styles.row}
                onPress={() => setEditing(m)}
                accessibilityRole="button"
                accessibilityLabel={`Registro de ${longDate(m.date)}`}
              >
                {m.photo ? (
                  <Image source={{ uri: m.photo }} style={styles.rowPhoto} contentFit="cover" />
                ) : (
                  <View style={[styles.rowPhoto, styles.rowPhotoEmpty]}>
                    <Ionicons name="body-outline" size={18} color={colors.textFaint} />
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowDate}>{longDate(m.date)}</Text>
                  <Text style={styles.rowMeta} numberOfLines={1}>
                    {(["weight", ...EXTRA_FIELDS] as MeasurementField[])
                      .filter((f) => m[f] != null)
                      .map((f) => `${LABELS[f].label} ${formatNumber(m[f] as number)}${LABELS[f].unit === "%" ? "%" : ""}`)
                      .join(" · ") || "Só foto"}
                  </Text>
                </View>
                {m.id === -1 && <Ionicons name="cloud-upload-outline" size={18} color="#FFC857" />}
                <Ionicons name="chevron-forward" size={18} color={colors.textFaint} />
              </TouchableOpacity>
            ))}
          </>
        )}
      </ScrollView>

      {items.length > 0 && (
        <TouchableOpacity
          style={[styles.fab, { bottom: bottomSpace + 16 }]}
          onPress={() => setEditing("new")}
          accessibilityRole="button"
          accessibilityLabel="Novo registro de peso e medidas"
        >
          <Ionicons name="add" size={28} color={colors.onAccent} />
        </TouchableOpacity>
      )}

      <MeasurementSheet
        target={editing}
        lastWeight={lastWeight?.weight ?? profileWeight}
        onClose={() => setEditing(null)}
        onSaved={(message) => {
          setEditing(null);
          showToast(message);
          load();
        }}
      />
      {toast}
    </View>
  );
}

function MeasurementSheet({
  target,
  lastWeight,
  onClose,
  onSaved,
}: {
  target: BodyMeasurement | "new" | null;
  lastWeight: number | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const existing = target && target !== "new" ? target : null;
  const [values, setValues] = useState<Record<MeasurementField, string>>({} as Record<MeasurementField, string>);
  const [showMore, setShowMore] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!target) return;
    const next = {} as Record<MeasurementField, string>;
    for (const f of ["weight", ...EXTRA_FIELDS] as MeasurementField[]) {
      const v = existing?.[f];
      next[f] = v != null ? formatNumber(v) : "";
    }
    if (!existing && lastWeight != null) next.weight = formatNumber(lastWeight);
    setValues(next);
    setShowMore(!!existing && EXTRA_FIELDS.some((f) => existing[f] != null));
    setPhoto(null);
  }, [target]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (f: MeasurementField, text: string) => setValues((v) => ({ ...v, [f]: text.replace(/[^0-9.,]/g, "") }));

  const pickPhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.7, base64: true });
    if (result.canceled || !result.assets?.length) return;
    const asset = result.assets[0];
    setPhoto(asset.base64 ? `data:${asset.mimeType || "image/jpeg"};base64,${asset.base64}` : asset.uri);
  };

  const save = async () => {
    const payload: Partial<BodyMeasurement> & { date: string } = { date: existing?.date ?? dateKey(new Date()) };
    let any = false;
    for (const f of ["weight", ...EXTRA_FIELDS] as MeasurementField[]) {
      const n = toNumber(values[f] ?? "");
      payload[f] = n;
      if (n != null) any = true;
    }
    if (!any && !photo && !existing?.photo) return showAlert("Atenção", "Preencha pelo menos o peso ou uma medida.");
    setSaving(true);
    try {
      const { result, queued } = await apiService.saveMeasurement(payload);
      if (photo) {
        if (queued || result.id < 0) {
          showAlert("Sem internet", "As medidas foram guardadas no aparelho. A foto precisa de internet: adicione depois.");
        } else {
          await apiService.uploadMeasurementPhoto(result.id, photo);
        }
      }
      onSaved(queued ? QUEUED_MESSAGE : "Registro salvo.");
    } catch (error) {
      showAlert("Erro", getErrorMessage(error, "Não foi possível salvar."));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!existing || existing.id < 0) return;
    const ok = await confirmAction("Apagar registro", `Apagar o registro de ${longDate(existing.date)}?`, "Apagar");
    if (!ok) return;
    try {
      await apiService.deleteMeasurement(existing.id);
      onSaved("Registro apagado.");
    } catch (error) {
      showAlert("Erro", getErrorMessage(error, "Não foi possível apagar."));
    }
  };

  const photoUri = photo ?? existing?.photo ?? null;

  return (
    <BottomSheet
      visible={!!target}
      onClose={onClose}
      title={existing ? longDate(existing.date) : "Registro de hoje"}
      subtitle="Preencha só o que quiser"
      tall={showMore}
      footer={
        <View style={{ gap: 8 }}>
          <Button label="Salvar" icon="checkmark" onPress={save} loading={saving} />
          {existing && existing.id > 0 && <Button label="Apagar registro" variant="ghost" onPress={remove} />}
        </View>
      }
    >
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 16, gap: 14, paddingBottom: 8 }}
        keyboardShouldPersistTaps="handled"
      >
        <Stepper label="Peso" value={values.weight ?? ""} onChange={(t) => set("weight", t)} step={0.5} min={1} max={400} decimal unit="kg" />

        {showMore ? (
          <View style={styles.fields}>
            {EXTRA_FIELDS.map((f) => (
              <View key={f} style={styles.field}>
                <Text style={styles.fieldLabel}>
                  {LABELS[f].label} ({LABELS[f].unit})
                </Text>
                <TextInput
                  style={styles.input}
                  value={values[f] ?? ""}
                  onChangeText={(t) => set(f, t)}
                  keyboardType="decimal-pad"
                  placeholder="—"
                  placeholderTextColor={colors.textFaint}
                  maxLength={5}
                  accessibilityLabel={`${LABELS[f].label} em ${LABELS[f].unit}`}
                />
              </View>
            ))}
          </View>
        ) : (
          <TouchableOpacity style={styles.more} onPress={() => setShowMore(true)} accessibilityRole="button">
            <Ionicons name="add-circle-outline" size={20} color={colors.accent} />
            <Text style={styles.moreText}>Mais medidas (cintura, braço, gordura...)</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity style={styles.photoBox} onPress={pickPhoto} accessibilityRole="button" accessibilityLabel="Escolher foto">
          {photoUri ? (
            <Image source={{ uri: photoUri }} style={styles.photo} contentFit="cover" />
          ) : (
            <>
              <Ionicons name="camera-outline" size={22} color={colors.textMuted} />
              <Text style={styles.photoText}>Foto de progresso (opcional)</Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: 16 },
  big: { color: colors.text, fontSize: 32, fontWeight: "800" },
  diff: { fontSize: 14, fontWeight: "700", marginBottom: 6, flexShrink: 1 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 },
  gridItem: { width: "31.5%", backgroundColor: colors.card, borderRadius: radius.md, padding: 12 },
  gridValue: { color: colors.text, fontSize: 18, fontWeight: "800" },
  gridUnit: { color: colors.textFaint, fontSize: 12, fontWeight: "600" },
  gridLabel: { color: colors.textFaint, fontSize: 12, marginTop: 2 },
  sectionTitle: { color: colors.text, fontSize: 13, fontWeight: "800", letterSpacing: 1, textTransform: "uppercase", marginTop: 22, marginBottom: 10 },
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
    minHeight: 60,
  },
  rowPhoto: { width: 40, height: 40, borderRadius: radius.sm },
  rowPhotoEmpty: { backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  rowDate: { color: colors.text, fontSize: 15, fontWeight: "700" },
  rowMeta: { color: colors.textFaint, fontSize: 13, marginTop: 2 },
  fab: {
    position: "absolute",
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
    elevation: 6,
    shadowColor: "#000",
    shadowOpacity: 0.4,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  more: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44 },
  moreText: { color: colors.accent, fontSize: 15, fontWeight: "700" },
  fields: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  field: { width: "47%" },
  fieldLabel: { color: colors.textFaint, fontSize: 13, fontWeight: "600", marginBottom: 6 },
  input: {
    height: 48,
    borderRadius: radius.sm,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.text,
    fontSize: 17,
    fontWeight: "700",
    textAlign: "center",
  },
  photoBox: {
    height: 120,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    overflow: "hidden",
  },
  photo: { width: "100%", height: "100%" },
  photoText: { color: colors.textMuted, fontSize: 14 },
});
