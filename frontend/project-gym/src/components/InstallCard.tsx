import React, { useEffect, useState } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { pwa } from "../services/pwa";
import { colors, radius } from "../theme";
import { Button } from "./ui";

/** Na versão web, ensina (ou oferece) a instalar o app na tela inicial do celular. */
export default function InstallCard() {
  const [, refresh] = useState(0);
  useEffect(() => pwa.subscribe(() => refresh((n) => n + 1)), []);

  if (Platform.OS !== "web" || pwa.isStandalone()) return null;

  const canPrompt = pwa.canPrompt();
  const ios = pwa.isIOS();

  return (
    <View style={styles.card}>
      <View style={styles.top}>
        <Ionicons name="phone-portrait-outline" size={22} color={colors.accent} />
        <Text style={styles.title}>Instale o app no celular</Text>
      </View>
      <Text style={styles.text}>
        {canPrompt
          ? "Fica com ícone na tela inicial e abre em tela cheia, sem a barra do navegador."
          : ios
            ? "No Safari, toque em Compartilhar (o quadrado com a seta para cima) e depois em “Adicionar à Tela de Início”."
            : "No menu do navegador (⋮), toque em “Instalar app” ou “Adicionar à tela inicial”."}
      </Text>
      {canPrompt && (
        <Button label="Instalar" icon="download-outline" compact onPress={() => pwa.install()} style={{ marginTop: 12 }} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    padding: 16,
    marginBottom: 20,
  },
  top: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 6 },
  title: { color: colors.text, fontSize: 16, fontWeight: "800" },
  text: { color: colors.textMuted, fontSize: 14, lineHeight: 20 },
});
