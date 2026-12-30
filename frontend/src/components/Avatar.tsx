import { Image, StyleSheet, Text, View } from "react-native";
import { colors } from "../theme";

interface AvatarProps {
  uri?: string | null;
  name?: string;
  size?: number;
  borderWidth?: number;
}

/** Foto do perfil, ou as iniciais do nome quando não há foto. */
export default function Avatar({ uri, name, size = 36, borderWidth = 2 }: AvatarProps) {
  const initials =
    (name || "")
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "?";

  const box = {
    width: size,
    height: size,
    borderRadius: size / 2,
    borderWidth,
  };

  if (uri) {
    return <Image source={{ uri }} style={[styles.base, box]} />;
  }
  return (
    <View style={[styles.base, styles.placeholder, box]}>
      <Text style={[styles.initials, { fontSize: size * 0.38 }]}>{initials}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: { borderColor: colors.accent, backgroundColor: "#1E1E1E" },
  placeholder: { alignItems: "center", justifyContent: "center" },
  initials: { color: colors.accent, fontWeight: "800" },
});
