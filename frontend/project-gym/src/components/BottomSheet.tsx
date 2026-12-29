import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { colors, radius, TOUCH } from "../theme";

interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  /** Botão de voltar no lugar do espaço à esquerda do título */
  onBack?: () => void;
  /** Ocupa quase a tela toda (listas longas) em vez de crescer com o conteúdo */
  tall?: boolean;
  /** Área fixa embaixo (botões), sempre visível acima do teclado */
  footer?: React.ReactNode;
  children: React.ReactNode;
}

const useNative = Platform.OS !== "web";

/**
 * Painel que sobe de baixo da tela, no jeito dos apps de celular:
 * fecha tocando fora, no X ou no botão voltar do Android.
 */
export default function BottomSheet({
  visible,
  onClose,
  title,
  subtitle,
  onBack,
  tall,
  footer,
  children,
}: BottomSheetProps) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [mounted, setMounted] = useState(visible);
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      setMounted(true);
      Animated.timing(progress, {
        toValue: 1,
        duration: 260,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: useNative,
      }).start();
    } else {
      Animated.timing(progress, {
        toValue: 0,
        duration: 180,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: useNative,
      }).start(({ finished }) => finished && setMounted(false));
    }
  }, [visible, progress]);

  if (!mounted) return null;

  const maxHeight = height - Math.max(insets.top, 12) - 16;
  const translateY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [Math.min(maxHeight, 700), 0],
  });

  return (
    <Modal
      visible
      transparent
      animationType="none"
      onRequestClose={onClose}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <Animated.View style={[styles.backdrop, { opacity: progress }]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Fechar"
        />
      </Animated.View>

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.wrapper}
        pointerEvents="box-none"
      >
        <Animated.View
          style={[
            styles.sheet,
            { maxHeight, transform: [{ translateY }] },
            tall && { height: maxHeight },
            !footer && { paddingBottom: insets.bottom + 16 },
          ]}
          accessibilityViewIsModal
        >
          <View style={styles.handle} />

          {(title || onBack) && (
            <View style={styles.header}>
              {onBack ? (
                <TouchableOpacity
                  onPress={onBack}
                  style={styles.iconButton}
                  accessibilityRole="button"
                  accessibilityLabel="Voltar"
                  hitSlop={8}
                >
                  <Ionicons name="chevron-back" size={24} color={colors.text} />
                </TouchableOpacity>
              ) : null}
              <View style={{ flex: 1 }}>
                {!!title && (
                  <Text style={styles.title} numberOfLines={1} accessibilityRole="header">
                    {title}
                  </Text>
                )}
                {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
              </View>
              <TouchableOpacity
                onPress={onClose}
                style={styles.iconButton}
                accessibilityRole="button"
                accessibilityLabel="Fechar"
                hitSlop={8}
              >
                <Ionicons name="close" size={22} color={colors.text} />
              </TouchableOpacity>
            </View>
          )}

          <View style={tall ? { flex: 1 } : { flexShrink: 1 }}>{children}</View>

          {footer && (
            <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) + 4 }]}>
              {footer}
            </View>
          )}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.overlay },
  wrapper: { flex: 1, justifyContent: "flex-end" },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: colors.border,
    width: "100%",
    maxWidth: 640,
    alignSelf: "center",
    overflow: "hidden",
  },
  handle: {
    alignSelf: "center",
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: "#3A3A3A",
    marginTop: 8,
    marginBottom: 4,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingBottom: 8,
    minHeight: TOUCH + 8,
  },
  iconButton: {
    width: TOUCH,
    height: TOUCH,
    borderRadius: TOUCH / 2,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    color: colors.text,
    fontSize: 18,
    fontWeight: "800",
    paddingHorizontal: 8,
  },
  subtitle: { color: colors.textFaint, fontSize: 13, marginTop: 2, paddingHorizontal: 8 },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
});
