import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Switch,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";

import Avatar from "../components/Avatar";
import InstallCard from "../components/InstallCard";
import { Button, ScreenHeader, useBottomSpace, useToast } from "../components/ui";
import { apiService, getErrorMessage } from "../services/api";
import { confirmAction, showAlert } from "../services/alert";
import { network } from "../services/offline";
import {
  getReminderSettings,
  ReminderSettings,
  remindersSupported,
  saveReminderSettings,
} from "../services/reminders";
import { Sex, UserProfile } from "../services/types";
import { restartApp } from "../services/restart";
import { colors, getTheme, radius, saveTheme, ThemeId, THEMES, TOUCH } from "../theme";

const REMINDER_HOURS = [6, 7, 12, 17, 18, 19, 20];

interface ProfileScreenProps {
  onLogout: () => void;
  /** Avisa a tela inicial (nome, foto e corpo do mapa mudam lá também) */
  onProfileChange?: (profile: UserProfile) => void;
}

// Campos do formulário (sempre texto, por causa dos TextInput)
interface ProfileForm {
  name: string;
  age: string;
  weight: string;
  height: string;
  sex: Sex;
}

const toForm = (data: UserProfile): ProfileForm => ({
  name: data.first_name || "",
  age: data.age ? String(data.age) : "",
  weight: data.weight ? String(data.weight) : "",
  height: data.height ? String(data.height) : "",
  sex: data.sex || "M",
});

const parseDecimal = (text: string) => parseFloat(text.replace(",", "."));

function bmiInfo(weight: number | null, heightCm: number | null) {
  if (!weight || !heightCm) return null;
  const bmi = weight / (heightCm / 100) ** 2;
  let label = "Obesidade";
  if (bmi < 18.5) label = "Abaixo do peso";
  else if (bmi < 25) label = "Peso normal";
  else if (bmi < 30) label = "Sobrepeso";
  return { value: bmi.toFixed(1).replace(".", ","), label };
}

export default function ProfileScreen({ onLogout, onProfileChange }: ProfileScreenProps) {
  const bottomSpace = useBottomSpace();
  const { toast, showToast } = useToast();

  const [user, setUser] = useState<UserProfile | null>(null);
  const [profile, setProfile] = useState<ProfileForm>({
    name: "",
    age: "",
    weight: "",
    height: "",
    sex: "M",
  });
  const [isEditing, setIsEditing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [reminder, setReminder] = useState<ReminderSettings | null>(null);

  const applyProfile = (data: UserProfile) => {
    setUser(data);
    setProfile(toForm(data));
    onProfileChange?.(data);
  };

  // Busca os dados do banco ao abrir a tela
  useEffect(() => {
    apiService
      .getProfile()
      .then((data) => {
        setUser(data);
        setProfile(toForm(data));
      })
      .catch(() => showAlert("Erro", "Não foi possível carregar o perfil."))
      .finally(() => setIsLoading(false));
    getReminderSettings().then(setReminder);
  }, []);

  // Cor do app: salva no aparelho e reabre o app para aplicar em todas as telas
  const changeTheme = async (id: ThemeId) => {
    if (id === getTheme()) return;
    await saveTheme(id);
    if (!(await restartApp())) showToast("A cor nova aparece quando você abrir o app de novo");
  };

  // Meta semanal: salva na hora, sem precisar de "Editar"
  const changeGoal = async (delta: 1 | -1) => {
    if (!user) return;
    const next = Math.min(7, Math.max(1, (user.weekly_goal ?? 3) + delta));
    if (next === user.weekly_goal) return;
    setUser({ ...user, weekly_goal: next });
    try {
      setUser(await apiService.updateProfile({ weekly_goal: next }));
    } catch (error) {
      setUser(user);
      showAlert("Erro", getErrorMessage(error, "Não foi possível salvar a meta."));
    }
  };

  const changeReminder = async (next: ReminderSettings) => {
    const previous = reminder;
    setReminder(next);
    const week = await apiService.getWeeklyPlanning().catch(() => undefined);
    const ok = await saveReminderSettings(next, week);
    if (!ok) {
      setReminder(previous);
      showAlert("Notificações bloqueadas", "Libere as notificações do Project Gym nas configurações do celular.");
    } else if (next.enabled && !previous?.enabled) {
      showToast("Lembretes ligados nos dias com treino");
    }
  };

  const handleChange = (field: keyof ProfileForm, value: string) => {
    setProfile((prev) => ({ ...prev, [field]: value }));
  };

  const flashSuccess = () => showToast("Perfil atualizado");

  const handleCancel = () => {
    if (user) setProfile(toForm(user));
    setIsEditing(false);
  };

  const handleSave = async () => {
    if (!profile.name.trim()) {
      return showAlert("Atenção", "O nome não pode estar vazio.");
    }

    const ageNum = parseInt(profile.age, 10);
    if (isNaN(ageNum) || ageNum <= 0 || ageNum >= 120 || ageNum.toString() !== profile.age) {
      return showAlert("Atenção", "A idade deve ser um número inteiro entre 1 e 119.");
    }

    const weightNum = parseDecimal(profile.weight);
    if (isNaN(weightNum) || weightNum <= 0 || weightNum >= 400) {
      return showAlert("Atenção", "O peso deve ser um número entre 1 e 399 kg.");
    }

    const heightNum = parseDecimal(profile.height);
    if (isNaN(heightNum) || heightNum < 50 || heightNum > 250) {
      return showAlert("Atenção", "A altura deve estar entre 50 e 250 cm.");
    }

    setIsSaving(true);
    try {
      const saved = await apiService.updateProfile({
        first_name: profile.name.trim(),
        age: ageNum,
        weight: Number(weightNum.toFixed(1)), // 1 casa decimal (ex: 78.5)
        height: Math.round(heightNum),
        sex: profile.sex,
      });
      applyProfile(saved);
      setIsEditing(false);
      flashSuccess();
    } catch (error) {
      showAlert("Erro", getErrorMessage(error, "Falha ao salvar as alterações."));
    } finally {
      setIsSaving(false);
    }
  };

  const handlePickPhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
      base64: true,
    });
    if (result.canceled || !result.assets?.length) return;

    const asset = result.assets[0];
    const dataUrl = asset.base64
      ? `data:${asset.mimeType || "image/jpeg"};base64,${asset.base64}`
      : asset.uri; // na web o uri já vem como data URL

    setIsUploading(true);
    try {
      applyProfile(await apiService.uploadAvatar(dataUrl));
      flashSuccess();
    } catch (error) {
      showAlert("Erro", getErrorMessage(error, "Não foi possível enviar a foto."));
    } finally {
      setIsUploading(false);
    }
  };

  const handleRemovePhoto = async () => {
    const ok = await confirmAction("Remover foto", "Tirar sua foto de perfil?", "Remover");
    if (!ok) return;
    try {
      applyProfile(await apiService.removeAvatar());
    } catch (error) {
      showAlert("Erro", getErrorMessage(error, "Não foi possível remover a foto."));
    }
  };

  const handleLogout = async () => {
    const pending = network.pending().length;
    const message = pending
      ? `Ainda tem ${pending} ${pending === 1 ? "registro" : "registros"} esperando a internet para enviar. Se sair agora, ${pending === 1 ? "ele se perde" : "eles se perdem"}.`
      : "Você precisará entrar de novo.";
    const ok = await confirmAction("Sair da conta", message, "Sair");
    if (ok) onLogout();
  };

  if (isLoading) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: "#101010",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    );
  }

  const bmi = bmiInfo(user?.weight ?? null, user?.height ?? null);

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.bg }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScreenHeader title="Perfil" />
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingTop: 8, paddingBottom: bottomSpace + 24 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >

        <View style={styles.avatarSection}>
          <TouchableOpacity
            style={styles.avatarContainer}
            onPress={handlePickPhoto}
            disabled={isUploading}
            activeOpacity={0.8}
            accessibilityLabel="Trocar foto de perfil"
          >
            <Avatar uri={user?.avatar} name={profile.name || user?.username} size={110} borderWidth={3} />
            <View style={styles.cameraButton}>
              {isUploading ? (
                <ActivityIndicator size="small" color="#101010" />
              ) : (
                <Ionicons name="camera" size={16} color="#101010" />
              )}
            </View>
          </TouchableOpacity>
          <Text style={styles.userNameText}>{profile.name || "Seu Nome"}</Text>
          <Text style={styles.userEmail}>{user?.email || user?.username}</Text>
          {isEditing && !!user?.avatar && (
            <TouchableOpacity onPress={handleRemovePhoto} style={{ marginTop: 8 }}>
              <Text style={styles.removePhoto}>Remover foto</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.formContainer}>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Nome Completo</Text>
            <View style={[styles.inputWrapper, !isEditing && styles.inputWrapperDisabled]}>
              <Ionicons name="person-outline" size={20} color="#666" style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                value={profile.name}
                onChangeText={(t) => handleChange("name", t)}
                editable={isEditing}
                placeholder="Digite seu nome"
                placeholderTextColor="#666"
              />
            </View>
          </View>

          <View style={styles.rowInputs}>
            <NumberField
              label="Idade"
              unit="anos"
              value={profile.age}
              editable={isEditing}
              maxLength={3}
              onChangeText={(t) => handleChange("age", t.replace(/[^0-9]/g, ""))}
            />
            <View style={{ width: 12 }} />
            <NumberField
              label="Peso"
              unit="kg"
              value={profile.weight}
              editable={isEditing}
              maxLength={5}
              decimal
              onChangeText={(t) => handleChange("weight", t.replace(/[^0-9.,]/g, ""))}
            />
            <View style={{ width: 12 }} />
            <NumberField
              label="Altura"
              unit="cm"
              value={profile.height}
              editable={isEditing}
              maxLength={3}
              onChangeText={(t) => handleChange("height", t.replace(/[^0-9]/g, ""))}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Corpo no mapa muscular</Text>
            <View style={styles.sexRow}>
              {(["M", "F"] as Sex[]).map((option) => {
                const active = profile.sex === option;
                return (
                  <TouchableOpacity
                    key={option}
                    disabled={!isEditing}
                    onPress={() => setProfile((prev) => ({ ...prev, sex: option }))}
                    style={[
                      styles.sexChip,
                      active && styles.sexChipActive,
                      !isEditing && !active && { opacity: 0.4 },
                    ]}
                  >
                    <Ionicons name={option === "M" ? "male" : "female"} size={16} color={active ? colors.accent : "#888"} />
                    <Text style={[styles.sexText, active && styles.sexTextActive]}>
                      {option === "M" ? "Masculino" : "Feminino"}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>

        {!isEditing && (
          <View style={styles.bmiCard}>
            <Ionicons name="analytics-outline" size={24} color={colors.accent} />
            <View style={{ marginLeft: 12, flex: 1 }}>
              {bmi ? (
                <>
                  <Text style={styles.bmiTitle}>
                    IMC {bmi.value} · {bmi.label}
                  </Text>
                  <Text style={styles.bmiDesc}>
                    Calculado com seu peso e altura. É só uma referência: não leva em conta massa muscular.
                  </Text>
                </>
              ) : (
                <>
                  <Text style={styles.bmiTitle}>IMC</Text>
                  <Text style={styles.bmiDesc}>Preencha peso e altura para ver seu IMC.</Text>
                </>
              )}
            </View>
          </View>
        )}

        {!isEditing && user && (
          <View style={styles.routineCard}>
            <View style={styles.routineRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.routineTitle}>Meta semanal</Text>
                <Text style={styles.routineDesc}>Treinos por semana. Bater a meta mantém sua sequência.</Text>
              </View>
              <View style={styles.goalStepper}>
                <TouchableOpacity
                  style={styles.goalButton}
                  onPress={() => changeGoal(-1)}
                  accessibilityRole="button"
                  accessibilityLabel="Diminuir a meta"
                >
                  <Ionicons name="remove" size={20} color={colors.text} />
                </TouchableOpacity>
                <Text style={styles.goalValue} accessibilityLabel={`Meta de ${user.weekly_goal} treinos`}>
                  {user.weekly_goal ?? 3}
                </Text>
                <TouchableOpacity
                  style={styles.goalButton}
                  onPress={() => changeGoal(1)}
                  accessibilityRole="button"
                  accessibilityLabel="Aumentar a meta"
                >
                  <Ionicons name="add" size={20} color={colors.text} />
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.routineDivider} />

            {remindersSupported && reminder ? (
              <>
                <View style={styles.routineRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.routineTitle}>Lembrete de treino</Text>
                    <Text style={styles.routineDesc}>Aviso no celular nos dias que têm treino planejado.</Text>
                  </View>
                  <Switch
                    value={reminder.enabled}
                    onValueChange={(enabled) => changeReminder({ ...reminder, enabled })}
                    trackColor={{ true: colors.accent, false: colors.border }}
                    thumbColor={colors.text}
                    accessibilityLabel="Lembrete de treino"
                  />
                </View>
                {reminder.enabled && (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hourRow}>
                    {REMINDER_HOURS.map((h) => {
                      const active = reminder.hour === h;
                      return (
                        <TouchableOpacity
                          key={h}
                          style={[styles.hourChip, active && styles.hourChipActive]}
                          onPress={() => changeReminder({ ...reminder, hour: h, minute: 0 })}
                          accessibilityRole="button"
                          accessibilityState={{ selected: active }}
                        >
                          <Text style={[styles.hourText, active && { color: colors.onAccent }]}>
                            {String(h).padStart(2, "0")}:00
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                )}
              </>
            ) : (
              <View style={styles.routineRow}>
                <Ionicons name="notifications-outline" size={20} color={colors.textFaint} />
                <Text style={[styles.routineDesc, { flex: 1, marginTop: 0 }]}>
                  Lembretes de treino chegam no app de celular (Android/iPhone). Na versão web o aviso não chega com ela fechada.
                </Text>
              </View>
            )}

            <View style={styles.routineDivider} />

            <Text style={styles.routineTitle}>Cor do app</Text>
            <Text style={styles.routineDesc}>Muda os botões, os destaques e o mapa muscular.</Text>
            <View style={styles.themeRow} accessibilityRole="radiogroup">
              {THEMES.map((t) => {
                const active = getTheme() === t.id;
                return (
                  <TouchableOpacity
                    key={t.id}
                    style={[styles.themeOption, active && { borderColor: t.color }]}
                    onPress={() => changeTheme(t.id)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: active }}
                    accessibilityLabel={`Cor ${t.label}`}
                  >
                    <View style={[styles.themeSwatch, { backgroundColor: t.color }]}>
                      {active && <Ionicons name="checkmark" size={18} color={colors.onAccent} />}
                    </View>
                    <Text style={[styles.themeLabel, active && { color: colors.text }]}>{t.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        {!isEditing && <InstallCard />}

        <View style={styles.actionContainer}>
          {!isEditing ? (
            <Button label="Editar informações" icon="pencil" variant="secondary" onPress={() => setIsEditing(true)} />
          ) : (
            <View style={{ flexDirection: "row", gap: 10 }}>
              <Button label="Cancelar" variant="secondary" onPress={handleCancel} disabled={isSaving} style={{ flex: 1 }} />
              <Button label="Salvar" icon="checkmark" onPress={handleSave} loading={isSaving} style={{ flex: 1.4 }} />
            </View>
          )}

          {!isEditing && (
            <Button
              label="Sair da conta"
              icon="log-out-outline"
              variant="danger"
              onPress={handleLogout}
              style={{ marginTop: 12 }}
            />
          )}
        </View>
      </ScrollView>
      {toast}
    </KeyboardAvoidingView>
  );
}

function NumberField({
  label,
  unit,
  decimal,
  editable,
  ...input
}: React.ComponentProps<typeof TextInput> & { label: string; unit: string; decimal?: boolean }) {
  return (
    <View style={[styles.inputGroup, { flex: 1 }]}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.inputWrapper, { paddingHorizontal: 12 }, !editable && styles.inputWrapperDisabled]}>
        <TextInput
          style={styles.input}
          keyboardType={decimal ? "decimal-pad" : "numeric"}
          editable={editable}
          {...input}
        />
        <Text style={styles.unitText}>{unit}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scrollContent: { paddingHorizontal: 20 },
  routineCard: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    marginBottom: 16,
  },
  routineRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  routineTitle: { color: colors.text, fontSize: 16, fontWeight: "700" },
  routineDesc: { color: colors.textFaint, fontSize: 13, lineHeight: 18, marginTop: 2 },
  routineDivider: { height: 1, backgroundColor: colors.border, marginVertical: 14 },
  themeRow: { flexDirection: "row", gap: 10, marginTop: 12 },
  themeOption: {
    flex: 1,
    alignItems: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  themeSwatch: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  themeLabel: { color: colors.textMuted, fontSize: 13, fontWeight: "700" },
  goalStepper: { flexDirection: "row", alignItems: "center", gap: 4 },
  goalButton: {
    width: TOUCH,
    height: TOUCH,
    borderRadius: TOUCH / 2,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  goalValue: { color: colors.accent, fontSize: 22, fontWeight: "800", minWidth: 28, textAlign: "center" },
  hourRow: { gap: 8, paddingTop: 12 },
  hourChip: {
    height: 40,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: "center",
  },
  hourChipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  hourText: { color: colors.text, fontSize: 14, fontWeight: "700" },
  avatarSection: { alignItems: "center", marginBottom: 32 },
  avatarContainer: {
    position: "relative",
    marginBottom: 16,
    shadowColor: colors.accent,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 5,
  },
  cameraButton: {
    position: "absolute",
    bottom: 0,
    right: 0,
    backgroundColor: colors.accent,
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 3,
    borderColor: "#101010",
  },
  userNameText: { color: "#FFF", fontSize: 22, fontWeight: "700", letterSpacing: 0.5 },
  userEmail: { color: colors.textFaint, fontSize: 14, marginTop: 4 },
  removePhoto: { color: "#FF5252", fontSize: 13, fontWeight: "600" },
  formContainer: { marginBottom: 8 },
  inputGroup: { marginBottom: 20 },
  label: {
    color: "#A0A0A0",
    fontSize: 12,
    fontWeight: "600",
    marginBottom: 8,
    marginLeft: 4,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#1A1A1A",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    paddingHorizontal: 16,
    height: 56,
  },
  inputWrapperDisabled: { backgroundColor: "#151515", borderColor: "transparent", opacity: 0.7 },
  inputIcon: { marginRight: 12 },
  input: { flex: 1, minWidth: 0, color: "#FFF", fontSize: 16, fontWeight: "500", height: "100%" },
  unitText: { color: colors.textFaint, fontSize: 13, fontWeight: "600", marginLeft: 6 },
  rowInputs: { flexDirection: "row" },
  sexRow: { flexDirection: "row", gap: 10 },
  sexChip: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 48,
    borderRadius: 14,
    backgroundColor: "#1A1A1A",
    borderWidth: 1,
    borderColor: "#2A2A2A",
  },
  sexChipActive: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
  sexText: { color: "#888", fontWeight: "600" },
  sexTextActive: { color: colors.accent },
  bmiCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: colors.accentSoft,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    marginBottom: 20,
  },
  bmiTitle: { color: colors.accent, fontSize: 15, fontWeight: "800", marginBottom: 4 },
  bmiDesc: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
  actionContainer: { marginTop: 10 },
});
