import { Colors } from "@/constants/Colors";
import { Fonts } from "@/constants/Fonts";
import { getCommunityEventApi, setCommunityEventParticipationApi, type CommunityApiEvent } from "@/services/communityApiService";
import MaterialIcons from "@/components/ui/CongIcon";
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

function formatDate(value: string) {
  return new Date(value).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length > 1) {
    return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
  }
  return words[0]?.slice(0, 2).toUpperCase() || "CO";
}

// Mostra o evento e as opções de participação.
export default function CommunityEventScreen() {
  const params = useLocalSearchParams<{ eventId?: string | string[] }>();
  const eventId = Array.isArray(params.eventId) ? params.eventId[0] : params.eventId;

  const [event, setEvent] = useState<CommunityApiEvent | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (refresh = false) => {
    if (!eventId) {
      setError("Evento não encontrado.");
      setLoading(false);
      return;
    }

    if (refresh) setRefreshing(true);
    else setLoading(true);
    setError(null);

    try {
      setEvent(await getCommunityEventApi(eventId));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível abrir o evento.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [eventId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function toggle() {
    if (!event || busy) return;
    setBusy(true);
    try {
      setEvent(await setCommunityEventParticipationApi(event.id, !event.joinedByMe));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível atualizar sua participação.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.back}>
          <MaterialIcons
            name="arrow-back"
            size={21}
            color={Colors.ink}
          />
        </Pressable>
        <View style={styles.flex}>
          <Text style={styles.eyebrow}>COMUNIDADE</Text>
          <Text style={styles.headerTitle}>Evento</Text>
        </View>
      </View>
      <ScrollView
        style={styles.page}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl
          refreshing={refreshing}
          onRefresh={() => void load(true)}
          tintColor={Colors.primary700}
        />}
      >
        {loading && !event ? <View style={styles.state}>
          <ActivityIndicator color={Colors.primary700} />
          <Text style={styles.stateText}>Carregando evento...</Text>
        </View> : error && !event ? <View style={styles.state}>
          <Text style={styles.error}>
            {error}
          </Text>
        </View> : event ? <View style={styles.card}>
          <View style={styles.statusRow}>
            <View style={styles.badge}>
              <MaterialIcons
                name="event"
                size={15}
                color={Colors.teal700}
              />
              <Text style={styles.badgeText}>
                {event.status === "cancelled" ? "EVENTO CANCELADO" : "EVENTO DA COMUNIDADE"}
              </Text>
            </View>
            <Text style={styles.participants}>{event.participantCount} participante{event.participantCount === 1 ? "" : "s"}</Text>
          </View>
          <Text style={styles.title}>
            {event.title}
          </Text>
          <Text style={styles.description}>
            {event.description}
          </Text>
          <View style={styles.detail}>
            <MaterialIcons
              name="schedule"
              size={19}
              color={Colors.primary700}
            />
            <View style={styles.flex}>
              <Text style={styles.detailLabel}>Início</Text>
              <Text style={styles.detailValue}>
                {formatDate(event.startsAt)}
              </Text>
              {event.endsAt ? <Text style={styles.detailMeta}>Termina em {formatDate(event.endsAt)}</Text> : null}
            </View>
          </View>
          <View style={styles.detail}>
            <MaterialIcons
              name={event.mode === "online" ? "videocam" : event.mode === "hybrid" ? "hub" : "place"}
              size={19}
              color={Colors.primary700}
            />
            <View style={styles.flex}>
              <Text style={styles.detailLabel}>Formato</Text>
              <Text style={styles.detailValue}>
                {event.mode === "online" ? "Online" : event.mode === "hybrid" ? "Híbrido" : "Presencial"}
              </Text>
              {event.location ? <Text style={styles.detailMeta}>
                {event.location}
              </Text> : null}
            </View>
          </View>
          <Pressable onPress={() => router.push(`/community/profile/user/${event.organizer.userId}` as never)} style={styles.organizer}>
            <View style={styles.avatar}>
              {event.organizer.avatarUrl ? <Image
                source={{ uri: event.organizer.avatarUrl }}
                style={styles.avatarImage}
                contentFit="cover"
              /> : <Text style={styles.avatarText}>
                {initials(event.organizer.displayName)}
              </Text>}
            </View>
            <View style={styles.flex}>
              <Text style={styles.detailLabel}>Organizado por</Text>
              <Text style={styles.detailValue}>
                {event.organizer.displayName}
              </Text>
            </View>
            <MaterialIcons
              name="chevron-right"
              size={20}
              color={Colors.slate400}
            />
          </Pressable>
          {error ? <Text style={styles.error}>
            {error}
          </Text> : null}
          <View style={styles.actions}>
            {event.meetingUrl && event.joinedByMe ? <Pressable onPress={() => void Linking.openURL(event.meetingUrl!)} style={styles.secondary}>
              <MaterialIcons
                name="open-in-new"
                size={17}
                color={Colors.primary700}
              />
              <Text style={styles.secondaryText}>Acessar encontro</Text>
            </Pressable> : null}
            {event.status === "published" ? <Pressable
              disabled={busy}
              onPress={() => void toggle()}
              style={[styles.primary, event.joinedByMe && styles.joined]}
            >
              {busy ? <ActivityIndicator size="small" color={event.joinedByMe ? Colors.primary700 : Colors.white} /> : <MaterialIcons
                name={event.joinedByMe ? "check-circle" : "event-available"}
                size={17}
                color={event.joinedByMe ? Colors.primary700 : Colors.white}
              />}
              <Text style={[styles.primaryText, event.joinedByMe && styles.joinedText]}>
                {event.joinedByMe ? "Participando" : "Participar"}
              </Text>
            </Pressable> : null}
          </View>
        </View> : null}
      </ScrollView>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.appCanvas,
  },
  page: {
    flex: 1,
  },
  content: {
    padding: 18,
    paddingBottom: 40,
  },
  header: {
    minHeight: 62,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.slate200,
    backgroundColor: Colors.white,
  },
  back: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.appSurfaceSubtle,
  },
  flex: {
    flex: 1,
  },
  eyebrow: {
    fontFamily: Fonts.bodyBold,
    fontSize: 8,
    letterSpacing: .8,
    color: Colors.primary700,
  },
  headerTitle: {
    fontFamily: Fonts.bodyExtraBold,
    fontSize: 18,
    color: Colors.ink,
  },
  state: {
    minHeight: 240,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  stateText: {
    fontFamily: Fonts.body,
    fontSize: 11,
    color: Colors.muted,
  },
  card: {
    gap: 14,
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.slate200,
    backgroundColor: Colors.white,
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: Colors.teal50,
  },
  badgeText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 8,
    letterSpacing: .6,
    color: Colors.teal700,
  },
  participants: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 9,
    color: Colors.muted,
  },
  title: {
    fontFamily: Fonts.bodyExtraBold,
    fontSize: 22,
    lineHeight: 28,
    color: Colors.ink,
  },
  description: {
    fontFamily: Fonts.body,
    fontSize: 12,
    lineHeight: 19,
    color: Colors.slate600,
  },
  detail: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    padding: 11,
    borderRadius: 13,
    backgroundColor: Colors.appSurfaceSubtle,
  },
  detailLabel: {
    fontFamily: Fonts.bodyBold,
    fontSize: 8,
    letterSpacing: .5,
    textTransform: "uppercase",
    color: Colors.slate500,
  },
  detailValue: {
    marginTop: 2,
    fontFamily: Fonts.bodySemiBold,
    fontSize: 11,
    color: Colors.ink,
  },
  detailMeta: {
    marginTop: 3,
    fontFamily: Fonts.body,
    fontSize: 9,
    color: Colors.muted,
  },
  organizer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    padding: 10,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: Colors.slate200,
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.primary50,
  },
  avatarImage: {
    width: 38,
    height: 38,
  },
  avatarText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 9,
    color: Colors.primary700,
  },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-end",
    gap: 8,
  },
  secondary: {
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: Colors.primary200,
    backgroundColor: Colors.primary50,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  secondaryText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 10,
    color: Colors.primary700,
  },
  primary: {
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: 11,
    backgroundColor: Colors.primary700,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  primaryText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 10,
    color: Colors.white,
  },
  joined: {
    borderWidth: 1,
    borderColor: Colors.primary200,
    backgroundColor: Colors.primary50,
  },
  joinedText: {
    color: Colors.primary700,
  },
  error: {
    fontFamily: Fonts.body,
    fontSize: 10,
    lineHeight: 15,
    color: Colors.danger,
  },
});
