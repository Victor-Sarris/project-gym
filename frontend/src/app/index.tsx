import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  BackHandler,
  Keyboard,
  Platform,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import WorkoutSession from "../components/WorkoutSession";
import { useToast } from "../components/ui";
import HistoryScreen from "../pages/HistoryScreen";
import HomeScreen from "../pages/HomeScreen";
import LoginScreen from "../pages/LoginScreen";
import ProfileScreen from "../pages/ProfileScreen";
import WorkoutPlanner from "../pages/WorkoutPlanner";
import { activeSession, buildSession } from "../services/activeSession";
import { useAppUpdate } from "../services/appUpdate";
import { showAlert } from "../services/alert";
import { apiService, getErrorMessage, session, setOnSessionExpired } from "../services/api";
import { flushOutbox } from "../services/offline";
import "../services/pwa";
import { syncReminders } from "../services/reminders";
import { WorkoutSession as Session } from "../services/types";
import { colors, DAY_FULL, TAB_BAR_HEIGHT } from "../theme";

type Tab = "home" | "workouts" | "history" | "profile";
type IconName = React.ComponentProps<typeof Ionicons>["name"];

const TABS: { id: Tab; label: string; icon: IconName; iconActive: IconName }[] = [
  { id: "home", label: "Início", icon: "home-outline", iconActive: "home" },
  { id: "workouts", label: "Treinos", icon: "barbell-outline", iconActive: "barbell" },
  { id: "history", label: "Histórico", icon: "calendar-outline", iconActive: "calendar" },
  { id: "profile", label: "Perfil", icon: "person-outline", iconActive: "person" },
];

export default function App() {
  const [authState, setAuthState] = useState<"checking" | "out" | "in">("checking");

  // Sessão expirada (refresh token vencido) -> volta para o login
  useEffect(() => {
    setOnSessionExpired(() => setAuthState("out"));
    session.hasToken().then((has) => setAuthState(has ? "in" : "out"));
    return () => setOnSessionExpired(null);
  }, []);

  const handleLogout = async () => {
    await apiService.logout();
    setAuthState("out");
  };

  return (
    <GestureHandlerRootView style={styles.container}>
      <StatusBar barStyle="light-content" />
      {authState === "checking" && (
        <View style={styles.loading}>
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      )}
      {authState === "out" && <LoginScreen onAuthenticated={() => setAuthState("in")} />}
      {authState === "in" && <MainApp onLogout={handleLogout} />}
    </GestureHandlerRootView>
  );
}

function MainApp({ onLogout }: { onLogout: () => void }) {
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>("home");
  // Atalhos da tela inicial para a aba Treinos (dia de hoje, exercícios de um músculo)
  const [plannerIntent, setPlannerIntent] = useState<{ day?: number; muscle?: string } | null>(null);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const pushedHistory = useRef(false);
  // Modo treino (opcional): fica salvo no aparelho até salvar ou descartar
  const [workout, setWorkout] = useState<Session | null>(null);
  const [workoutOpen, setWorkoutOpen] = useState(false);
  // Muda quando um treino é salvo, para a tela atual recarregar os dados
  const [dataVersion, setDataVersion] = useState(0);
  const { toast, showToast } = useToast();
  // Versão nova publicada (EAS Update no celular, deploy da Vercel na web)
  const appUpdate = useAppUpdate();

  useEffect(() => {
    activeSession.load().then(setWorkout);
    flushOutbox();
    // Lembretes do celular seguem o plano atual
    apiService.getWeeklyPlanning().then(syncReminders).catch(() => {});
  }, []);

  const startWorkout = async (day: number) => {
    if (workout) {
      setWorkoutOpen(true); // já tem um em andamento: continua nele
      return;
    }
    try {
      const [week, progress] = await Promise.all([
        apiService.getWeeklyPlanning(),
        apiService.getProgressList().catch(() => []),
      ]);
      const plan = week[day];
      if (!plan?.exercises.length) return showAlert("Treino vazio", "Esse dia não tem exercícios planejados.");
      const muscles = Array.from(new Set(plan.exercises.map((e) => e.muscleGroup))).join(", ");
      const next = buildSession(plan, `${DAY_FULL[day]} · ${muscles}`, progress);
      await activeSession.save(next);
      setWorkout(next);
      setWorkoutOpen(true);
    } catch (error) {
      showAlert("Erro", getErrorMessage(error, "Não foi possível abrir o treino."));
    }
  };

  const goTo = (next: Tab) => {
    if (next !== "workouts") setPlannerIntent(null);
    setTab(next);
  };

  // Botão/gesto de voltar: das outras abas volta para o Início em vez de fechar o app
  useEffect(() => {
    if (Platform.OS === "web") {
      const onPop = () => {
        pushedHistory.current = false;
        setTab("home");
      };
      window.addEventListener("popstate", onPop);
      return () => window.removeEventListener("popstate", onPop);
    }
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (tab === "home") return false;
      setTab("home");
      return true;
    });
    return () => sub.remove();
  }, [tab]);

  // Na web, cada aba fora do Início ganha uma entrada no histórico do navegador
  useEffect(() => {
    if (Platform.OS !== "web") return;
    if (tab !== "home" && !pushedHistory.current) {
      window.history.pushState({ projectGymTab: tab }, "");
      pushedHistory.current = true;
    } else if (tab === "home" && pushedHistory.current) {
      pushedHistory.current = false;
      window.history.back();
    }
  }, [tab]);

  // No Android a barra de abas subiria junto com o teclado e cobriria o campo
  useEffect(() => {
    if (Platform.OS === "web") return;
    const show = Keyboard.addListener("keyboardDidShow", () => setKeyboardOpen(true));
    const hide = Keyboard.addListener("keyboardDidHide", () => setKeyboardOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  return (
    <View style={[styles.container, Platform.OS === "web" && styles.webFrame]}>
      {tab === "home" && (
        <HomeScreen
          key={dataVersion}
          appUpdate={appUpdate}
          activeWorkout={workout}
          onStartWorkout={startWorkout}
          onResumeWorkout={() => setWorkoutOpen(true)}
          onOpenProfile={() => goTo("profile")}
          onOpenHistory={() => goTo("history")}
          onOpenPlanner={(intent) => {
            setPlannerIntent(intent);
            setTab("workouts");
          }}
        />
      )}
      {tab === "workouts" && (
        <WorkoutPlanner
          initialDay={plannerIntent?.day}
          initialLibraryMuscle={plannerIntent?.muscle ?? null}
          onStartWorkout={startWorkout}
        />
      )}
      {tab === "history" && <HistoryScreen key={dataVersion} />}
      {tab === "profile" && <ProfileScreen onLogout={onLogout} />}

      {workout && (
        <WorkoutSession
          session={workout}
          visible={workoutOpen}
          onChange={setWorkout}
          onMinimize={() => {
            setWorkoutOpen(false);
            showToast("Treino pausado. Continue pela tela inicial.");
          }}
          onDone={(message) => {
            setWorkoutOpen(false);
            setWorkout(null);
            setDataVersion((v) => v + 1);
            if (message) showToast(message);
          }}
        />
      )}
      {toast}

      {!keyboardOpen && (
        <View
          style={[styles.tabBar, { height: TAB_BAR_HEIGHT + Math.max(insets.bottom, 8), paddingBottom: Math.max(insets.bottom, 8) }]}
          accessibilityRole="tablist"
        >
          {TABS.map((t) => {
            const active = tab === t.id;
            return (
              <TouchableOpacity
                key={t.id}
                style={styles.tabItem}
                onPress={() => goTo(t.id)}
                activeOpacity={0.6}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                accessibilityLabel={t.label}
              >
                <View style={[styles.tabIcon, active && styles.tabIconActive]}>
                  <Ionicons name={active ? t.iconActive : t.icon} size={22} color={active ? colors.accent : colors.textFaint} />
                </View>
                <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>{t.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  loading: { flex: 1, backgroundColor: colors.bg, justifyContent: "center", alignItems: "center" },
  // No computador o app fica numa coluna do tamanho de um celular grande, em vez de esticar
  webFrame: {
    width: "100%",
    maxWidth: 600,
    alignSelf: "center",
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: "#1A1A1A",
  },
  tabBar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: "row",
    backgroundColor: "rgba(16, 16, 16, 0.97)",
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 6,
  },
  tabItem: { flex: 1, alignItems: "center", justifyContent: "center", gap: 3 },
  tabIcon: { width: 56, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  tabIconActive: { backgroundColor: colors.accentSoft },
  tabLabel: { color: colors.textFaint, fontSize: 12, fontWeight: "600" },
  tabLabelActive: { color: colors.accent, fontWeight: "800" },
});
