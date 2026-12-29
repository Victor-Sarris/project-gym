import { Alert, Platform } from "react-native";

// No navegador o Alert.alert do React Native não faz nada,
// então as mensagens de erro nunca apareciam na versão web.
export function showAlert(title: string, message: string) {
  if (Platform.OS === "web") {
    window.alert(`${title}\n\n${message}`);
  } else {
    Alert.alert(title, message);
  }
}

/** Pergunta com "Cancelar" e um botão de confirmação. Resolve true se confirmou. */
export function confirmAction(
  title: string,
  message: string,
  confirmLabel = "Confirmar",
): Promise<boolean> {
  if (Platform.OS === "web") {
    return Promise.resolve(window.confirm(`${title}\n\n${message}`));
  }
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: "Cancelar", style: "cancel", onPress: () => resolve(false) },
      { text: confirmLabel, style: "destructive", onPress: () => resolve(true) },
    ]);
  });
}
