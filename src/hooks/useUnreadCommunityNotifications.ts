// Atualização do contador de notificações não lidas.
import { getCommunityUnreadNotificationCountApi } from "@/services/communityApiService";
import { getRoutineUnreadNotificationCount } from "@/services/routineService";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

const REFRESH_INTERVAL_MS = 20_000;

// Combina os avisos da comunidade e da rotina.
async function getUnifiedUnreadCount() {
  const [community, routine] = await Promise.all([
    getCommunityUnreadNotificationCountApi().catch(() => 0),
    getRoutineUnreadNotificationCount().catch(() => 0),
  ]);
  return community + routine;
}

export function useUnreadCommunityNotifications() {
  const [count, setCount] = useState(0);

  // Atualiza o número de notificações pendentes.
  const refresh = useCallback(async () => {
    const next = await getUnifiedUnreadCount();
    setCount(next);
    return next;
  }, []);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      void getUnifiedUnreadCount()
        .then((next) => {
          if (active) setCount(next);
        })
        .catch(() => { });

      const timer = setInterval(() => {
        void getUnifiedUnreadCount()
          .then((next) => {
            if (active) setCount(next);
          })
          .catch(() => { });
      }, REFRESH_INTERVAL_MS);

      return () => {
        active = false;
        clearInterval(timer);
      };
    }, []),
  );

  return { count, refresh };
}
