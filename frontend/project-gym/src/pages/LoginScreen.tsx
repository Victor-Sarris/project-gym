import React, { useState } from "react";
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
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiService, getErrorMessage } from "../services/api";
import { Sex } from "../services/types";

interface LoginScreenProps {
  onAuthenticated: () => void;
}

export default function LoginScreen({ onAuthenticated }: LoginScreenProps) {
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [sex, setSex] = useState<Sex>("M");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isRegister = mode === "register";

  const switchMode = () => {
    setMode(isRegister ? "login" : "register");
    setError("");
    setPassword("");
    setConfirm("");
  };

  const handleSubmit = async () => {
    setError("");
    if (isRegister && !name.trim()) return setError("Informe seu nome.");
    if (!email.trim()) {
      return setError(isRegister ? "Informe seu e-mail." : "Informe seu e-mail ou usuário.");
    }
    if (!password) return setError("Informe sua senha.");
    if (isRegister && password !== confirm) return setError("As senhas não conferem.");

    setIsSubmitting(true);
    try {
      if (isRegister) {
        await apiService.register({ name: name.trim(), email: email.trim(), password, sex });
      } else {
        await apiService.login(email.trim(), password);
      }
      onAuthenticated();
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          isRegister ? "Não foi possível criar a conta." : "Não foi possível entrar.",
        ),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + 48, paddingBottom: insets.bottom + 32 },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.brand}>
          <Ionicons name="pulse" size={34} color="#A3FF47" />
          <Text style={styles.brandText}>PROJECT GYM</Text>
        </View>
        <Text style={styles.title}>{isRegister ? "Criar conta" : "Bem-vindo de volta"}</Text>
        <Text style={styles.subtitle}>
          {isRegister
            ? "Monte seu treino e acompanhe cada músculo."
            : "Entre para ver seu mapa muscular e seus treinos."}
        </Text>

        {isRegister && (
          <Field
            icon="person-outline"
            placeholder="Seu nome"
            value={name}
            onChangeText={setName}
            autoComplete="name"
          />
        )}
        <Field
          icon="mail-outline"
          placeholder={isRegister ? "E-mail" : "E-mail ou usuário"}
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoComplete={isRegister ? "email" : "username"}
        />
        <Field
          icon="lock-closed-outline"
          placeholder="Senha"
          value={password}
          onChangeText={setPassword}
          secureTextEntry={!showPassword}
          autoComplete={isRegister ? "new-password" : "current-password"}
          onSubmitEditing={isRegister ? undefined : handleSubmit}
          right={
            <TouchableOpacity
              onPress={() => setShowPassword((v) => !v)}
              accessibilityRole="button" accessibilityLabel={showPassword ? "Esconder senha" : "Mostrar senha"}
              hitSlop={12}
              style={{ padding: 6 }}
            >
              <Ionicons name={showPassword ? "eye-off-outline" : "eye-outline"} size={20} color="#666" />
            </TouchableOpacity>
          }
        />
        {isRegister && (
          <>
            <Field
              icon="lock-closed-outline"
              placeholder="Confirme a senha"
              value={confirm}
              onChangeText={setConfirm}
              secureTextEntry={!showPassword}
              autoComplete="new-password"
            />
            <Text style={styles.hint}>Mínimo de 8 caracteres, sem ser só números.</Text>

            <Text style={styles.label}>Corpo no mapa muscular</Text>
            <View style={styles.sexRow}>
              {(["M", "F"] as Sex[]).map((option) => (
                <TouchableOpacity
                  key={option}
                  style={[styles.sexChip, sex === option && styles.sexChipActive]}
                  onPress={() => setSex(option)}
                >
                  <Ionicons
                    name={option === "M" ? "male" : "female"}
                    size={16}
                    color={sex === option ? "#A3FF47" : "#888"}
                  />
                  <Text style={[styles.sexText, sex === option && styles.sexTextActive]}>
                    {option === "M" ? "Masculino" : "Feminino"}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </>
        )}

        {!!error && (
          <View style={styles.errorBox}>
            <Ionicons name="alert-circle" size={18} color="#FF6B6B" />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        <TouchableOpacity
          style={[styles.submit, isSubmitting && { opacity: 0.7 }]}
          onPress={handleSubmit}
          disabled={isSubmitting}
          activeOpacity={0.85}
        >
          {isSubmitting ? (
            <ActivityIndicator color="#101010" />
          ) : (
            <Text style={styles.submitText}>{isRegister ? "Criar conta" : "Entrar"}</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity onPress={switchMode} style={styles.switch}>
          <Text style={styles.switchText}>
            {isRegister ? "Já tem conta? " : "Ainda não tem conta? "}
            <Text style={styles.switchLink}>{isRegister ? "Entrar" : "Criar conta"}</Text>
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Field({
  icon,
  right,
  ...input
}: React.ComponentProps<typeof TextInput> & {
  icon: React.ComponentProps<typeof Ionicons>["name"];
  right?: React.ReactNode;
}) {
  return (
    <View style={styles.inputWrapper}>
      <Ionicons name={icon} size={20} color="#8A8A8A" style={{ marginRight: 12 }} />
      <TextInput
        style={styles.input}
        placeholderTextColor="#8A8A8A"
        autoCapitalize="none"
        autoCorrect={false}
        {...input}
      />
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#101010" },
  content: { paddingHorizontal: 24, maxWidth: 480, width: "100%", alignSelf: "center" },
  brand: { flexDirection: "row", alignItems: "center", marginBottom: 36 },
  brandText: {
    color: "#FFF",
    fontSize: 26,
    fontWeight: "800",
    letterSpacing: 1,
    marginLeft: 10,
  },
  title: { color: "#FFF", fontSize: 26, fontWeight: "800" },
  subtitle: { color: "#A0A0A0", fontSize: 15, marginTop: 6, marginBottom: 28, lineHeight: 21 },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#1A1A1A",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    paddingHorizontal: 16,
    height: 56,
    marginBottom: 14,
  },
  input: { flex: 1, color: "#FFF", fontSize: 16, height: "100%" },
  hint: { color: "#8A8A8A", fontSize: 13, marginTop: -4, marginBottom: 18, marginLeft: 4 },
  label: {
    color: "#A0A0A0",
    fontSize: 12,
    fontWeight: "600",
    marginBottom: 8,
    marginLeft: 4,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  sexRow: { flexDirection: "row", gap: 10, marginBottom: 8 },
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
  sexChipActive: { borderColor: "#A3FF47", backgroundColor: "rgba(163, 255, 71, 0.1)" },
  sexText: { color: "#888", fontWeight: "600" },
  sexTextActive: { color: "#A3FF47" },
  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(255, 82, 82, 0.1)",
    borderColor: "rgba(255, 82, 82, 0.3)",
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginTop: 8,
  },
  errorText: { color: "#FF8A8A", fontSize: 13, flex: 1 },
  submit: {
    backgroundColor: "#A3FF47",
    height: 56,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 20,
  },
  submitText: { color: "#101010", fontSize: 16, fontWeight: "800" },
  switch: { alignItems: "center", marginTop: 18, padding: 12 },
  switchText: { color: "#A0A0A0", fontSize: 15 },
  switchLink: { color: "#A3FF47", fontWeight: "700" },
});
