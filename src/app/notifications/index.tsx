import CongHeroCard from "@/components/ui/CongHeroCard";
import { Colors } from "@/constants/Colors";
import { Fonts } from "@/constants/Fonts";
import {
  getCommunityNotifications,
  markAllCommunityNotificationsRead,
  markCommunityNotificationRead,
  type CommunityNotification,
} from "@/services/communityService";
import {
  getRoutineContextNotifications,
  markAllRoutineContextNotificationsRead,
  markRoutineContextNotificationRead,
  type RoutineContextNotification,
} from "@/services/routineService";
import MaterialIcons from "@/components/ui/CongIcon";
import { router, useFocusEffect } from "expo-router";
import { useLiveRefresh } from "@/hooks/useLiveRefresh";
import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type UnifiedNotification =
  | { source: "community"; id: string; isRead: boolean; createdAt: string; raw: CommunityNotification }
  | { source: "routine"; id: string; isRead: boolean; createdAt: string; raw: RoutineContextNotification };

function communityIcon(type: string) {
  const value = type.toLowerCase();
  if (value.includes("like")) return "favorite";
  if (value.includes("comment")) return "chat-bubble";
  if (value.includes("follow")) return "person-add";
  if (value.includes("event")) return "event";
  if (value.includes("moderation")) return "shield";
  return "notifications";
}

function routineIcon(type: string) {
  switch (type) {
    case "new_task": return "add-task";
    case "task_deadline": return "schedule";
    case "new_activity": return "event-available";
    case "assignment": return "assignment-ind";
    case "activity_changed": return "published-with-changes";
    case "activity_cancelled": return "event-busy";
    case "message": return "chat";
    case "document": return "description";
    case "request": return "mark-email-unread";
    case "announcement": return "campaign";
    default: return "notifications";
  }
}

function toneFor(item: UnifiedNotification) {
  if (item.source === "routine") {
    const type = item.raw.type;
    if (type === "new_task" || type === "task_deadline") {
      return { color: Colors.routineTaskAccent, soft: Colors.routineTaskSoft };
    }
    if (type === "new_activity" || type === "assignment") {
      return { color: Colors.routineActivityAccent, soft: Colors.routineActivitySoft };
    }
    if (type === "request") {
      return { color: Colors.primary700, soft: Colors.primary50 };
    }
    return { color: Colors.routineAgendaAccent, soft: Colors.routineAgendaSoft };
  }

  const type = item.raw.type.toLowerCase();
  if (type.includes("like")) return { color: Colors.pink600, soft: Colors.pink100 };
  if (type.includes("comment")) return { color: Colors.purple600, soft: Colors.purple100 };
  if (type.includes("follow")) return { color: Colors.secondary600, soft: Colors.secondary50 };
  if (type.includes("event")) return { color: Colors.teal700, soft: Colors.teal100 };
  if (type.includes("moderation")) return { color: Colors.primary700, soft: Colors.primary50 };
  return { color: Colors.accent800, soft: Colors.accent50 };
}

function titleFor(item: UnifiedNotification) {
  if (item.source === "routine") return item.raw.title;

  const notification = item.raw;
  const actor = notification.actor?.name || "Alguém da comunidade";
  const type = notification.type.toLowerCase();
  if (type.includes("like")) return `${actor} apoiou sua publicação`;
  if (type.includes("comment")) return `${actor} comentou na sua publicação`;
  if (type.includes("follow")) return `${actor} começou a seguir você`;
  if (type.includes("event")) return notification.eventTitle || "Atualização de evento";
  if (type === "moderation_report") return "Nova denúncia aguardando moderação";
  if (type === "moderation_action") return "Uma ação de moderação foi registrada";
  return "Nova atividade na comunidade";
}

function bodyFor(item: UnifiedNotification) {
  if (item.source === "routine") return item.raw.body;
  return item.raw.postTitle || item.raw.eventTitle || "";
}

function iconFor(item: UnifiedNotification) {
  return item.source === "routine"
    ? routineIcon(item.raw.type)
    : communityIcon(item.raw.type);
}

function when(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// Notificações da conta, comunidade e atividades.
export default function NotificationsScreen() {
  const [items, setItems] = useState<UnifiedNotification[]>([]);
  const [filter, setFilter] = useState<"unread" | "all">("unread");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (mode: "initial" | "refresh" | "background" = "initial") => {
    if (mode === "refresh") setRefreshing(true);
    else if (mode === "initial") setLoading(true);
    try {
      const [community, routine] = await Promise.all([
        getCommunityNotifications(),
        getRoutineContextNotifications().catch(() => [] as RoutineContextNotification[]),
      ]);

      const merged: UnifiedNotification[] = [
        ...community.map((raw) => ({
          source: "community" as const,
          id: `community:${raw.id}`,
          isRead: raw.isRead,
          createdAt: raw.createdAt,
          raw,
        })),
        ...routine.map((raw) => ({
          source: "routine" as const,
          id: `routine:${raw.id}`,
          isRead: raw.isRead,
          createdAt: raw.createdAt,
          raw,
        })),
      ].sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );

      setItems(merged);
      setError(null);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Não foi possível carregar as notificações.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  useLiveRefresh(() => load("background"));

  const visibleItems = useMemo(
    () => (filter === "unread" ? items.filter((item) => !item.isRead) : items),
    [filter, items],
  );

  async function read(item: UnifiedNotification) {
    if (!item.isRead) {
      try {
        if (item.source === "community") {
          await markCommunityNotificationRead(item.raw.id);
        } else {
          await markRoutineContextNotificationRead(item.raw.id);
        }
        setError(null);
      } catch (cause) {
        setError(
          cause instanceof Error ? cause.message : "Não foi possível marcar como lida.",
        );
        return;
      }

      setItems((current) =>
        current.map((notification) =>
          notification.id === item.id
            ? { ...notification, isRead: true }
            : notification,
        ),
      );
    }

    if (item.source === "routine") {
      const type = item.raw.type;
      if (type === "message") {
        router.push("/(tabs)/home" as never);
        return;
      }
      if (item.raw.routineItemId) {
        router.push(`/(tabs)/activities?itemId=${encodeURIComponent(item.raw.routineItemId)}` as never);
        return;
      }
      if (item.raw.sourceType === "routine_item") {
        router.push("/(tabs)/activities" as never);
        return;
      }
      router.push("/(tabs)/home" as never);
      return;
    }

    const community = item.raw;
    if (community.type.toLowerCase() === "moderation_report") {
      router.push("/community/moderation" as never);
      return;
    }
    if (community.postId) {
      router.push(`/community/post/${community.postId}` as never);
      return;
    }
    if (community.eventId) {
      router.push(`/community/event/${community.eventId}` as never);
      return;
    }
    if (
      community.actor?.id
      && community.type.toLowerCase().includes("follow")
    ) {
      router.push(`/community/profile/user/${community.actor.id}` as never);
    }
  }

  async function readAll() {
    const hasCommunityUnread = items.some(
      (item) => item.source === "community" && !item.isRead,
    );
    const hasRoutineUnread = items.some(
      (item) => item.source === "routine" && !item.isRead,
    );

    const [communityResult, routineResult] = await Promise.allSettled([
      hasCommunityUnread ? markAllCommunityNotificationsRead() : Promise.resolve(),
      hasRoutineUnread ? markAllRoutineContextNotificationsRead() : Promise.resolve(),
    ]);

    setItems((current) => current.map((item) => {
      const succeeded = item.source === "community"
        ? communityResult.status === "fulfilled"
        : routineResult.status === "fulfilled";
      return succeeded ? { ...item, isRead: true } : item;
    }));

    const failure = [communityResult, routineResult].find(
      (result) => result.status === "rejected",
    );
    setError(
      failure?.status === "rejected"
        ? failure.reason instanceof Error
          ? failure.reason.message
          : "Não foi possível atualizar todas as notificações."
        : null,
    );
  }

  const unreadCount = items.filter((item) => !item.isRead).length;

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "bottom"]}>
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          style={styles.headerButton}
        >
          <MaterialIcons name="arrow-back" size={24} color={Colors.ink} />
        </Pressable>
        <Text style={styles.navTitle}>Notificações</Text>
        <View style={styles.flex} />
        {unreadCount > 0 ? (
          <Pressable onPress={() => void readAll()}>
            <Text style={styles.readAll}>Ler todas</Text>
          </Pressable>
        ) : null}
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void load("refresh")}
              tintColor={Colors.primary700}
            />
          }
        >
          <CongHeroCard
            eyebrow="CENTRAL DE ATIVIDADE"
            title="O que precisa da sua"
            highlight="atenção."
            description="Tarefas, prazos, agenda, atividades, solicitações e acontecimentos da Comunidade em uma única central."
            icon="notifications-active"
            compact
            stats={[
              { value: unreadCount, label: "não lidas" },
              { value: items.length, label: "no histórico" },
            ]}
          />

          <View style={styles.filters}>
            <Pressable
              onPress={() => setFilter("unread")}
              style={[styles.filter, filter === "unread" && styles.filterActive]}
            >
              <Text
                style={[
                  styles.filterText,
                  filter === "unread" && styles.filterTextActive,
                ]}
              >
                Não lidas ({unreadCount})
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setFilter("all")}
              style={[styles.filter, filter === "all" && styles.filterActive]}
            >
              <Text
                style={[
                  styles.filterText,
                  filter === "all" && styles.filterTextActive,
                ]}
              >
                Todas
              </Text>
            </Pressable>
          </View>

          {error ? <Text style={styles.error}>{error}</Text> : null}

          {visibleItems.length ? (
            visibleItems.map((item) => {
              const tone = toneFor(item);
              const body = bodyFor(item);
              return (
                <Pressable
                  key={item.id}
                  onPress={() => void read(item)}
                  style={[
                    styles.item,
                    !item.isRead && styles.itemUnread,
                  ]}
                >
                  <View style={[styles.icon, { backgroundColor: tone.soft }]}>
                    <MaterialIcons
                      name={iconFor(item)}
                      size={20}
                      color={tone.color}
                    />
                  </View>
                  <View style={styles.flex}>
                    <Text
                      style={[
                        styles.itemTitle,
                        !item.isRead && styles.itemTitleUnread,
                      ]}
                    >
                      {titleFor(item)}
                    </Text>
                    {body ? (
                      <Text style={styles.itemBody} numberOfLines={3}>
                        {body}
                      </Text>
                    ) : null}
                    <Text style={styles.time}>{when(item.createdAt)}</Text>
                  </View>
                  {!item.isRead ? (
                    <View
                      style={[styles.dot, { backgroundColor: tone.color }]}
                    />
                  ) : null}
                </Pressable>
              );
            })
          ) : (
            <View style={styles.empty}>
              <MaterialIcons
                name="notifications-none"
                size={34}
                color={Colors.secondary600}
              />
              <Text style={styles.emptyTitle}>
                {filter === "unread" ? "Nada pendente" : "Sem notificações"}
              </Text>
              <Text style={styles.emptyText}>
                {filter === "unread"
                  ? "Você não tem notificações não lidas."
                  : "Atividades, tarefas, prazos, solicitações e interações da Comunidade aparecem aqui."}
              </Text>
            </View>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.appCanvas,
  },
  flex: {
    flex: 1,
  },
  header: {
    minHeight: 70,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    backgroundColor: Colors.white,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  headerButton: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
  },
  navTitle: {
    fontFamily: Fonts.bodyExtraBold,
    color: Colors.ink,
    fontSize: 12,
    fontWeight: "800",
  },
  readAll: {
    fontFamily: Fonts.bodyExtraBold,
    color: Colors.secondary600,
    fontSize: 10,
    fontWeight: "900",
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  content: {
    padding: 14,
    gap: 8,
    paddingBottom: 36,
  },
  filters: {
    flexDirection: "row",
    gap: 7,
    paddingVertical: 2,
  },
  filter: {
    minHeight: 36,
    justifyContent: "center",
    paddingHorizontal: 12,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
  },
  filterActive: {
    borderColor: Colors.primary700,
    backgroundColor: Colors.primary700,
  },
  filterText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 10,
    color: Colors.slate600,
  },
  filterTextActive: {
    color: Colors.white,
  },
  error: {
    fontFamily: Fonts.body,
    color: Colors.danger,
    fontSize: 11,
    textAlign: "center",
    padding: 10,
  },
  item: {
    minHeight: 72,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderRadius: 16,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  itemUnread: {
    backgroundColor: Colors.paperWarm,
    borderColor: Colors.secondary100,
  },
  icon: {
    width: 39,
    height: 39,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  itemTitle: {
    fontFamily: Fonts.bodySemiBold,
    color: Colors.slate600,
    fontSize: 12,
    fontWeight: "700",
  },
  itemTitleUnread: {
    fontFamily: Fonts.bodyExtraBold,
    color: Colors.ink,
    fontWeight: "900",
  },
  itemBody: {
    fontFamily: Fonts.body,
    color: Colors.muted,
    fontSize: 10,
    lineHeight: 15,
    marginTop: 3,
  },
  time: {
    fontFamily: Fonts.body,
    color: Colors.muted,
    fontSize: 9,
    marginTop: 5,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  empty: {
    alignItems: "center",
    gap: 7,
    paddingVertical: 70,
    paddingHorizontal: 25,
  },
  emptyTitle: {
    fontFamily: Fonts.bodyExtraBold,
    color: Colors.ink,
    fontSize: 15,
    fontWeight: "900",
  },
  emptyText: {
    fontFamily: Fonts.body,
    color: Colors.muted,
    fontSize: 11,
    lineHeight: 16,
    textAlign: "center",
  },
});
