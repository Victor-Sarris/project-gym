import React from "react";
import { StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";

import { getDemoImageUrl } from "../services/media";
import CardioIcon, { isIconUrl } from "./CardioIcon";

type Props = {
  url?: string | null;
  style?: StyleProp<ViewStyle>;
  iconSize?: number;
  // Lista longa: false mostra só o primeiro quadro do GIF (economiza bateria)
  animate?: boolean;
};

// GIF de demonstração do exercício. O expo-image anima GIF também no Android
// (o <Image> do React Native não anima lá sem configuração extra).
export default function ExerciseMedia({
  url,
  style,
  iconSize = 28,
  animate = true,
}: Props) {
  const uri = getDemoImageUrl(url);
  return (
    <View style={[styles.box, style]}>
      {isIconUrl(url) ? (
        // Cardio: ícone desenhado no lugar do GIF
        <CardioIcon url={url!} size={Math.round(iconSize * 1.6)} />
      ) : uri ? (
        <Image
          source={{ uri }}
          style={styles.image}
          contentFit="contain"
          autoplay={animate}
          transition={150}
          cachePolicy="memory-disk"
          accessibilityIgnoresInvertColors
        />
      ) : (
        <Ionicons name="barbell" size={iconSize} color="#333" />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: "#121212",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  image: { width: "100%", height: "100%" },
});
