import React, { useState } from "react";
import { LayoutChangeEvent, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Line, Path } from "react-native-svg";

import { colors } from "../theme";

interface LineChartProps {
  points: { label: string; value: number }[];
  height?: number;
  unit?: string;
  /** Texto de cada valor (padrão: número + unit) */
  format?: (value: number) => string;
  /** Ritmo (min/km): menor é melhor, então o destaque é o mínimo */
  lowerIsBetter?: boolean;
}

/** Gráfico de linha simples (sem biblioteca extra): evolução de carga e de peso. */
export default function LineChart({ points, height = 150, unit = "", format, lowerIsBetter }: LineChartProps) {
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  const values = points.map((p) => p.value);
  const max = Math.max(...values);
  const min = Math.min(...values);
  const pad = max === min ? Math.max(1, max * 0.1) : (max - min) * 0.15;
  const top = max + pad;
  const bottom = Math.max(0, min - pad);
  const left = 4;
  const right = 4;
  const chartH = height - 26;
  const x = (i: number) =>
    points.length === 1 ? width / 2 : left + (i * (width - left - right)) / (points.length - 1);
  const y = (v: number) => 8 + (chartH - 16) * (1 - (v - bottom) / (top - bottom || 1));
  const path = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ");
  const fmt = format ?? ((v: number) => `${String(Math.round(v * 10) / 10).replace(".", ",")}${unit}`);

  return (
    <View onLayout={onLayout} style={{ height }} accessibilityLabel={`Gráfico de ${fmt(values[0])} até ${fmt(values[values.length - 1])}`}>
      {width > 0 && points.length > 0 && (
        <>
          <Svg width={width} height={chartH}>
            {[0, 0.5, 1].map((t) => (
              <Line
                key={t}
                x1={0}
                x2={width}
                y1={8 + (chartH - 16) * t}
                y2={8 + (chartH - 16) * t}
                stroke={colors.border}
                strokeWidth={1}
              />
            ))}
            <Path d={path} stroke={colors.accent} strokeWidth={2.5} fill="none" strokeLinejoin="round" />
            {points.map((p, i) => (
              <Circle key={i} cx={x(i)} cy={y(p.value)} r={i === points.length - 1 ? 5 : 3} fill={colors.accent} />
            ))}
          </Svg>
          <View style={styles.labels}>
            <Text style={styles.label}>{points[0].label}</Text>
            <Text style={[styles.label, styles.max]}>
              {lowerIsBetter ? `melhor ${fmt(min)}` : `máx. ${fmt(max)}`}
            </Text>
            <Text style={styles.label}>{points[points.length - 1].label}</Text>
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  labels: { flexDirection: "row", justifyContent: "space-between", marginTop: 6 },
  label: { color: colors.textFaint, fontSize: 12 },
  max: { color: colors.textMuted, fontWeight: "700" },
});
