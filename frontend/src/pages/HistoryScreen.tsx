import React, { useState } from "react";
import { StyleSheet, View } from "react-native";

import { ScreenHeader, SegmentedControl } from "../components/ui";
import { colors } from "../theme";
import BodyView from "./BodyView";
import ProgressView from "./ProgressView";
import WorkoutCalendar from "./WorkoutCalendar";

type Section = "calendar" | "progress" | "body";

const SUBTITLES: Record<Section, string> = {
  calendar: "Toque num dia para registrar o treino",
  progress: "Sua evolução em cada exercício",
  body: "Peso e medidas (opcional)",
};

/** Aba Histórico: calendário, evolução por exercício e corpo, sem criar abas novas. */
export default function HistoryScreen() {
  const [section, setSection] = useState<Section>("calendar");
  return (
    <View style={styles.container}>
      <ScreenHeader title="Histórico" subtitle={SUBTITLES[section]} />
      <View style={styles.segments}>
        <SegmentedControl
          value={section}
          onChange={setSection}
          options={[
            { value: "calendar", label: "Calendário" },
            { value: "progress", label: "Evolução" },
            { value: "body", label: "Corpo" },
          ]}
        />
      </View>
      {section === "calendar" && <WorkoutCalendar />}
      {section === "progress" && <ProgressView />}
      {section === "body" && <BodyView />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  segments: { paddingHorizontal: 20, paddingBottom: 8 },
});
