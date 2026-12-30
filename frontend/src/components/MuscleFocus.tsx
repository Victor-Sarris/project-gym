import { useEffect, useMemo, useRef } from "react";
import { Animated, StyleSheet, type ViewStyle } from "react-native";
import Svg, { Path } from "react-native-svg";

import { BODY_COLORS, FIGURES, FOCUS_COLOR, SLUG_TO_GROUP, STATUS_COLORS, type BodySex, type MuscleGroup } from "./muscleMap.data";
import { FOCUS_ASPECT, focusFrame } from "./muscleMap.shared";

/**
 * Vista de perto do músculo tocado no mapa: o desenho "dá zoom" na região e só o músculo
 * escolhido fica na cor do app, com o resto do corpo apagado.
 */
export default function MuscleFocus({ group, sex = "M", style }: { group: string; sex?: BodySex; style?: ViewStyle }) {
  const fade = useRef(new Animated.Value(0)).current;

  const frame = useMemo(() => {
    const figures = FIGURES[sex];
    const known = Object.values(SLUG_TO_GROUP).includes(group as MuscleGroup);
    if (!known) return null;
    const { figure, viewBox } = focusFrame(figures, group as MuscleGroup);
    // Músculo escolhido por último, para o contorno dele ficar por cima dos vizinhos
    const parts = figure.parts
      .map(([slug, side, d], index) => ({ key: `${slug}-${side}-${index}`, d, selected: SLUG_TO_GROUP[slug] === group, muscle: !!SLUG_TO_GROUP[slug] }))
      .sort((a, b) => Number(a.selected) - Number(b.selected));
    return { figure, viewBox, parts };
  }, [group, sex]);

  // Troca de músculo: aparece suavemente, como uma câmera chegando perto
  useEffect(() => {
    fade.setValue(0);
    Animated.timing(fade, { toValue: 1, duration: 220, useNativeDriver: true }).start();
  }, [group, sex, fade]);

  if (!frame) return null;

  return (
    <Animated.View
      style={[
        styles.box,
        style,
        { opacity: fade, transform: [{ scale: fade.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) }] },
      ]}
      accessible
      accessibilityRole="image"
      accessibilityLabel="Músculo em destaque no corpo"
    >
      <Svg width="100%" height="100%" viewBox={frame.viewBox} preserveAspectRatio="xMidYMid slice">
        <Path d={frame.figure.outline} fill={BODY_COLORS.skin} stroke={BODY_COLORS.outline} strokeWidth={9} strokeLinejoin="round" />
        {frame.parts.map((p) => (
          <Path
            key={p.key}
            d={p.d}
            fill={p.selected ? FOCUS_COLOR : p.muscle ? STATUS_COLORS.untrained : BODY_COLORS.part}
            stroke={p.selected ? BODY_COLORS.outline : BODY_COLORS.muscleLine}
            strokeWidth={p.selected ? 6 : 3}
            strokeLinejoin="round"
          />
        ))}
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  box: {
    width: "100%",
    aspectRatio: FOCUS_ASPECT,
    borderRadius: 14,
    overflow: "hidden",
    backgroundColor: "#141414",
  },
});
