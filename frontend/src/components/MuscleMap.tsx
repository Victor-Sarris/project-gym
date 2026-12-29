import { useMemo } from "react";
import { StyleSheet, Text, View, type ViewStyle } from "react-native";
import Svg, { G, Path } from "react-native-svg";
import { BODY_COLORS, FIGURES, type BodySex, type BodySide } from "./muscleMap.data";
import { renderParts, type MuscleValue } from "./muscleMap.shared";

export interface MuscleMapProps {
  /** Dados de /muscle-map/ (chave = grupo muscular, ex.: "peitoral") */
  muscleData?: Record<string, MuscleValue>;
  onMusclePress?: (group: string) => void;
  selectedMuscleId?: string;
  sex?: BodySex;
  style?: ViewStyle;
}

const SIDES: { side: BodySide; label: string }[] = [
  { side: "front", label: "FRENTE" },
  { side: "back", label: "COSTAS" },
];

export default function MuscleMap({
  muscleData = {},
  onMusclePress,
  selectedMuscleId,
  sex = "M",
  style,
}: MuscleMapProps) {
  const figures = useMemo(
    () =>
      SIDES.map(({ side, label }) => {
        const figure = FIGURES[sex][side];
        return { side, label, figure, parts: renderParts(figure, muscleData, selectedMuscleId) };
      }),
    [sex, muscleData, selectedMuscleId],
  );

  return (
    <View style={[styles.row, style]}>
      {figures.map(({ side, label, figure, parts }) => (
        <View key={side} style={styles.figure}>
          <View style={{ width: "100%", aspectRatio: aspectOf(figure.viewBox) }}>
          <Svg width="100%" height="100%" viewBox={figure.viewBox}>
            <Path
              d={figure.outline}
              fill={BODY_COLORS.skin}
              stroke={BODY_COLORS.outline}
              strokeWidth={9}
              strokeLinejoin="round"
            />
            <G>
              {parts.map((part) => (
                <Path
                  key={part.key}
                  d={part.d}
                  fill={part.fill}
                  stroke={part.stroke}
                  strokeWidth={part.strokeWidth}
                  strokeLinejoin="round"
                  onPress={part.group ? () => onMusclePress?.(part.group!) : undefined}
                />
              ))}
            </G>
          </Svg>
          </View>
          <Text style={styles.label}>{label}</Text>
        </View>
      ))}
    </View>
  );
}

// "x y largura altura" -> largura / altura
const aspectOf = (viewBox: string) => {
  const [, , w, h] = viewBox.split(" ").map(Number);
  return w / h;
};

const styles = StyleSheet.create({
  row: { flexDirection: "row", width: "100%", justifyContent: "center" },
  figure: { flex: 1, alignItems: "center", maxWidth: 230, paddingHorizontal: 4 },
  label: {
    color: "#555",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 2,
    marginTop: 6,
  },
});
