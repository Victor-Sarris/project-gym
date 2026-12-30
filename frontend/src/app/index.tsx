import React, { useEffect, useState } from "react";
import { View } from "react-native";

import { colors, loadSavedTheme } from "../theme";

/**
 * Porta de entrada do app: aplica a cor escolhida no Perfil (salva no aparelho) e só depois carrega as telas.
 * Os estilos das telas são montados quando cada arquivo carrega, por isso o require fica aqui dentro.
 */
export default function Root() {
  const [App, setApp] = useState<React.ComponentType | null>(null);

  useEffect(() => {
    loadSavedTheme().finally(() => setApp(() => require("../MainApp").default));
  }, []);

  if (!App) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
  return <App />;
}
