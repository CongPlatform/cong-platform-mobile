import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef } from "react";
import { AppState } from "react-native";

// Atualiza a tela aberta sem interromper a edição do usuário.
export function useLiveRefresh(
  refresh: () => Promise<unknown> | void,
  intervalMs = 15000,
) {
  const refreshRef = useRef(refresh);

  useEffect(() => {
    refreshRef.current = refresh;
  }, [refresh]);

  useFocusEffect(useCallback(() => {
    let active = true;
    let running = false;

    const update = async () => {
      if (!active || running || AppState.currentState !== "active") return;
      running = true;
      try {
        await refreshRef.current();
      } catch {
        // Uma falha temporária não deve descartar o conteúdo já carregado.
      } finally {
        running = false;
      }
    };

    const interval = setInterval(() => void update(), intervalMs);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void update();
    });

    return () => {
      active = false;
      clearInterval(interval);
      subscription.remove();
    };
  }, [intervalMs]));
}
