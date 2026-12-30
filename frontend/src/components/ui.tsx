import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Platform,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  ViewStyle,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { network } from "../services/offline";
import { colors, radius, TAB_BAR_HEIGHT, TOUCH } from "../theme";

/** Está sem internet? Quantos registros esperam para ser enviados? */
export function useNetworkStatus() {
  const [, refresh] = useState(0);
  useEffect(() => network.subscribe(() => refresh((n) => n + 1)), []);
  return { offline: network.isOffline(), pending: network.pending().length };
}

/** Aviso discreto embaixo do título quando o app está sem internet ou com envios pendentes. */
export function OfflineNotice() {
  const { offline, pending } = useNetworkStatus();
  if (!offline && !pending) return null;
  const waiting = pending ? `${pending} ${pending === 1 ? "registro aguardando" : "registros aguardando"} envio` : "";
  return (
    <View style={styles.offline} accessibilityLiveRegion="polite">
      <Ionicons name={offline ? "cloud-offline-outline" : "cloud-upload-outline"} size={15} color="#FFC857" />
      <Text style={styles.offlineText}>
        {offline ? `Sem internet${waiting ? ` · ${waiting}` : " · mostrando o que está salvo"}` : `Enviando: ${waiting}`}
      </Text>
    </View>
  );
}

/** Abas dentro de uma tela (ex.: Calendário · Evolução · Corpo). */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  style,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.segmented, style]} accessibilityRole="tablist">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <TouchableOpacity
            key={o.value}
            style={[styles.segment, active && styles.segmentActive]}
            onPress={() => onChange(o.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
          >
            <Text style={[styles.segmentText, active && styles.segmentTextActive]}>{o.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

/** Espaço que a barra de abas ocupa embaixo (para o conteúdo não ficar escondido atrás dela). */
export function useBottomSpace() {
  const insets = useSafeAreaInsets();
  return TAB_BAR_HEIGHT + Math.max(insets.bottom, 8);
}

/** Aviso rápido que aparece acima da barra de abas e some sozinho. */
export function useToast(extraOffset = 0) {
  const bottom = useBottomSpace();
  const [message, setMessage] = useState<string | null>(null);
  const opacity = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const showToast = useCallback(
    (text: string) => {
      setMessage(text);
      Animated.timing(opacity, { toValue: 1, duration: 150, useNativeDriver: Platform.OS !== "web" }).start();
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        Animated.timing(opacity, { toValue: 0, duration: 220, useNativeDriver: Platform.OS !== "web" }).start(
          ({ finished }) => finished && setMessage(null),
        );
      }, 2200);
    },
    [opacity],
  );

  const toast = message ? (
    <Animated.View
      pointerEvents="none"
      style={[styles.toast, { opacity, bottom: bottom + 12 + extraOffset }]}
      accessibilityLiveRegion="polite"
    >
      <Ionicons name="checkmark-circle" size={18} color={colors.accent} />
      <Text style={styles.toastText}>{message}</Text>
    </Animated.View>
  ) : null;

  return { toast, showToast };
}

type IconName = React.ComponentProps<typeof Ionicons>["name"];

/** Título grande de cada aba, já respeitando o entalhe/status bar do aparelho. */
export function ScreenHeader({
  title,
  subtitle,
  right,
}: {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.screenHeader, { paddingTop: insets.top + 16 }]}>
      <View style={{ flex: 1 }}>
        <Text style={styles.screenTitle} accessibilityRole="header">
          {title}
        </Text>
        {!!subtitle && <Text style={styles.screenSubtitle}>{subtitle}</Text>}
        <OfflineNotice />
      </View>
      {right}
    </View>
  );
}

/** Botão principal (cor do app), secundário (contorno) ou de perigo (vermelho). */
export function Button({
  label,
  onPress,
  icon,
  variant = "primary",
  disabled,
  loading,
  style,
  compact,
}: {
  label: string;
  onPress: () => void;
  icon?: IconName;
  variant?: "primary" | "secondary" | "danger" | "ghost";
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  compact?: boolean;
}) {
  const v = BUTTON_VARIANTS[variant];
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!(disabled || loading) }}
      style={[
        styles.button,
        compact && styles.buttonCompact,
        { backgroundColor: v.bg, borderColor: v.border },
        (disabled || loading) && { opacity: 0.45 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={v.fg} />
      ) : (
        <>
          {icon && <Ionicons name={icon} size={compact ? 18 : 20} color={v.fg} />}
          <Text style={[styles.buttonText, compact && { fontSize: 14 }, { color: v.fg }]}>
            {label}
          </Text>
        </>
      )}
    </TouchableOpacity>
  );
}

const BUTTON_VARIANTS = {
  primary: { bg: colors.accent, border: colors.accent, fg: colors.onAccent },
  secondary: { bg: "transparent", border: colors.border, fg: colors.text },
  danger: { bg: "transparent", border: "rgba(255, 90, 90, 0.5)", fg: colors.danger },
  ghost: { bg: "transparent", border: "transparent", fg: colors.textMuted },
};

/** Opção que liga/desliga (filtros, dias, tempos de descanso). */
export function Chip({
  label,
  active,
  onPress,
  icon,
  small,
  style,
}: {
  label: string;
  active?: boolean;
  onPress?: () => void;
  icon?: IconName;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={!onPress}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      style={[styles.chip, small && styles.chipSmall, active && styles.chipActive, style]}
    >
      {icon && <Ionicons name={icon} size={15} color={active ? colors.accent : colors.textFaint} />}
      <Text style={[styles.chipText, small && { fontSize: 13 }, active && styles.chipTextActive]}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

/** Linha de chips com rolagem lateral. */
export function ChipScroller({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={[styles.chipScroller, style]}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );
}

/** Campo numérico com botões − e + grandes (bom para usar com uma mão só). */
export function Stepper({
  label,
  value,
  onChange,
  step = 1,
  min = 0,
  max = 999,
  decimal,
  unit,
  placeholder,
  style,
}: {
  label: string;
  value: string;
  onChange: (text: string) => void;
  step?: number;
  min?: number;
  max?: number;
  decimal?: boolean;
  unit?: string;
  placeholder?: string;
  /** Lado a lado numa linha: passe { flex: 1 }. Em coluna, não passe nada. */
  style?: StyleProp<ViewStyle>;
}) {
  const current = parseFloat(value.replace(",", ".")) || 0;
  const bump = (direction: 1 | -1) => {
    const next = Math.min(max, Math.max(min, Math.round((current + direction * step) * 100) / 100));
    onChange(formatNumber(next));
  };

  // Sem "flex: 1" fixo: no celular, dentro de uma coluna, ele encolhia até altura zero
  // e o que vinha depois ficava por cima (na web não acontecia)
  return (
    <View style={style}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.stepper}>
        <TouchableOpacity
          style={styles.stepperButton}
          onPress={() => bump(-1)}
          disabled={current <= min}
          accessibilityRole="button" accessibilityLabel={`Diminuir ${label}`}
        >
          <Ionicons name="remove" size={22} color={current <= min ? "#444" : colors.text} />
        </TouchableOpacity>
        <View style={styles.stepperValue}>
          <TextInput
            style={styles.stepperInput}
            value={value}
            onChangeText={(t) => onChange(t.replace(decimal ? /[^0-9.,]/g : /[^0-9]/g, ""))}
            keyboardType={decimal ? "decimal-pad" : "number-pad"}
            selectTextOnFocus
            autoCorrect={false}
            autoCapitalize="none"
            maxLength={decimal ? 6 : 3}
            placeholder={placeholder}
            placeholderTextColor={colors.textFaint}
            accessibilityLabel={label}
          />
          {!!unit && <Text style={styles.stepperUnit}>{unit}</Text>}
        </View>
        <TouchableOpacity
          style={styles.stepperButton}
          onPress={() => bump(1)}
          disabled={current >= max}
          accessibilityRole="button" accessibilityLabel={`Aumentar ${label}`}
        >
          <Ionicons name="add" size={22} color={current >= max ? "#444" : colors.text} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

/** 2.5 -> "2,5"; 20 -> "20" */
export const formatNumber = (n: number) =>
  Number.isInteger(n) ? String(n) : String(n).replace(".", ",");

/** Caixa para quando uma lista está vazia. */
export function EmptyState({
  icon,
  title,
  message,
  action,
}: {
  icon: IconName;
  title: string;
  message?: string;
  action?: React.ReactNode;
}) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Ionicons name={icon} size={28} color={colors.textFaint} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      {!!message && <Text style={styles.emptyMessage}>{message}</Text>}
      {action}
    </View>
  );
}

export const textStyles = StyleSheet.create({
  section: {
    color: colors.text,
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  label: { color: colors.textFaint, fontSize: 13, fontWeight: "600" },
});

const styles = StyleSheet.create({
  screenHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingBottom: 12,
    backgroundColor: colors.bg,
  },
  screenTitle: { color: colors.text, fontSize: 28, fontWeight: "800" },
  screenSubtitle: { color: colors.textFaint, fontSize: 14, marginTop: 2 },

  button: {
    minHeight: 52,
    borderRadius: radius.md,
    borderWidth: 1.5,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 18,
  },
  buttonCompact: { minHeight: TOUCH, paddingHorizontal: 14, borderRadius: radius.sm },
  buttonText: { fontSize: 16, fontWeight: "800" },

  chip: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  chipSmall: { minHeight: 36, paddingHorizontal: 12 },
  chipActive: { backgroundColor: colors.accentSoft, borderColor: colors.accent },
  chipText: { color: colors.textMuted, fontSize: 14, fontWeight: "600" },
  chipTextActive: { color: colors.accent },
  chipScroller: { flexDirection: "row", gap: 8, paddingHorizontal: 16 },

  fieldLabel: { color: colors.textFaint, fontSize: 13, fontWeight: "600", marginBottom: 6 },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.bg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    height: 52,
  },
  stepperButton: { width: TOUCH, height: 52, alignItems: "center", justifyContent: "center" },
  stepperValue: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center" },
  stepperInput: {
    color: colors.text,
    fontSize: 18,
    fontWeight: "800",
    textAlign: "center",
    minWidth: 28,
    maxWidth: 70,
    paddingVertical: 0,
  },
  stepperUnit: { color: colors.textFaint, fontSize: 13, marginLeft: 2 },

  offline: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 6 },
  offlineText: { color: "#FFC857", fontSize: 13, fontWeight: "600", flexShrink: 1 },
  segmented: {
    flexDirection: "row",
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 4,
    marginHorizontal: 16,
    marginBottom: 8,
  },
  segment: { flex: 1, height: 38, borderRadius: radius.sm, alignItems: "center", justifyContent: "center" },
  segmentActive: { backgroundColor: colors.accent },
  segmentText: { color: colors.textMuted, fontSize: 14, fontWeight: "700" },
  segmentTextActive: { color: colors.onAccent },

  toast: {
    position: "absolute",
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#262626",
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: 16,
    paddingVertical: 10,
    maxWidth: "90%",
  },
  toastText: { color: colors.text, fontSize: 14, fontWeight: "600" },

  empty: { alignItems: "center", paddingVertical: 36, paddingHorizontal: 24 },
  emptyIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.card,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  emptyTitle: { color: colors.text, fontSize: 17, fontWeight: "800", textAlign: "center" },
  emptyMessage: {
    color: colors.textFaint,
    fontSize: 14,
    textAlign: "center",
    marginTop: 6,
    marginBottom: 16,
    lineHeight: 20,
  },
});
