import { Colors } from "@/constants/Colors";
import { Fonts } from "@/constants/Fonts";
import {
  cancelCommunityEventApi,
  createCommunityEventApi,
  listCommunityEventsApi,
  setCommunityEventParticipationApi,
  updateCommunityEventApi,
  type CommunityApiEvent,
  type CommunityEventScope,
} from "@/services/communityApiService";
import MaterialIcons from "@/components/ui/CongIcon";
import { brazilianDateTimeToIso, isoToBrazilianDateTime, maskBrazilianDate } from "@/utils/brazilianDate";
import { Image } from "expo-image";
import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

const SCOPES: Array<{ id: CommunityEventScope; label: string }> = [
  { id: "upcoming", label: "Próximos" },
  { id: "mine", label: "Meus eventos" },
  { id: "past", label: "Anteriores" },
];

const MODES: Array<{ id: CommunityApiEvent["mode"]; label: string }> = [
  { id: "online", label: "Online" },
  { id: "in_person", label: "Presencial" },
  { id: "hybrid", label: "Híbrido" },
];

function formatDate(value: string) {
  const d = new Date(value);
  return d.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function EventForm({ event, onSaved, onClose }: { event?: CommunityApiEvent | null; onSaved: (event: CommunityApiEvent) => void; onClose: () => void }) {
  const initialStart = isoToBrazilianDateTime(event?.startsAt);
  const initialEnd = isoToBrazilianDateTime(event?.endsAt);
  const [title, setTitle] = useState(event?.title ?? "");
  const [description, setDescription] = useState(event?.description ?? "");
  const [startDate, setStartDate] = useState(initialStart.date);
  const [startTime, setStartTime] = useState(initialStart.time);
  const [endDate, setEndDate] = useState(initialEnd.date);
  const [endTime, setEndTime] = useState(initialEnd.time);
  const [mode, setMode] = useState<CommunityApiEvent["mode"]>(event?.mode ?? "online");
  const [location, setLocation] = useState(event?.location ?? "");
  const [meetingUrl, setMeetingUrl] = useState(event?.meetingUrl ?? "");
  const [capacity, setCapacity] = useState(event?.capacity ? String(event.capacity) : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    const startsAt = brazilianDateTimeToIso(startDate, startTime);
    const endsAt = endDate || endTime ? brazilianDateTimeToIso(endDate, endTime) : null;
    if (!title.trim() || !description.trim()) { setError("Informe título e descrição."); return; }
    if (!startsAt) { setError("Informe início no formato DD/MM/AAAA e HH:MM."); return; }
    if ((endDate || endTime) && !endsAt) { setError("Informe o fim no formato DD/MM/AAAA e HH:MM."); return; }
    if (endsAt && new Date(endsAt) <= new Date(startsAt)) { setError("O fim precisa acontecer depois do início."); return; }
    if (capacity) {
      const n = Number(capacity);
      if (!Number.isInteger(n) || n < 1) { setError("A capacidade precisa ser um número inteiro positivo."); return; }
    }
    setBusy(true); setError(null);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        startsAt,
        endsAt,
        mode,
        location: location.trim() || null,
        meetingUrl: meetingUrl.trim() || null,
        capacity: capacity ? Number(capacity) : null,
      };
      const saved = event ? await updateCommunityEventApi(event.id, payload) : await createCommunityEventApi(payload);
      onSaved(saved);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível salvar o evento.");
    } finally { setBusy(false); }
  }

  return (
    <View style={styles.form}>
      <View style={styles.formHeader}>
        <View style={styles.flex}>
          <Text style={styles.formEyebrow}>EVENTO DA COMUNIDADE</Text>
          <Text style={styles.formTitle}>
            {event ? "Editar evento" : "Criar evento"}
          </Text>
        </View>
        <Pressable onPress={onClose} style={styles.iconButton}>
          <MaterialIcons
            name="close"
            size={19}
            color={Colors.slate600}
          />
        </Pressable>
      </View>
      <TextInput
        multiline={false}
        textAlignVertical="center" value={title} onChangeText={setTitle} placeholder="Título do evento" placeholderTextColor={Colors.slate400} style={styles.input} />
      <TextInput
        value={description}
        onChangeText={setDescription}
        placeholder="Descrição"
        placeholderTextColor={Colors.slate400}
        multiline
        textAlignVertical="top"
        style={[styles.input, styles.textarea]}
      />
      <Text style={styles.label}>Início</Text><View style={styles.row}>
        <TextInput
          multiline={false}
          textAlignVertical="center"
          value={startDate}
          onChangeText={(value) => setStartDate(maskBrazilianDate(value))}
          placeholder="DD/MM/AAAA"
          placeholderTextColor={Colors.slate400}
          style={[styles.input, styles.flex]}
        />
        <TextInput
          multiline={false}
          textAlignVertical="center"
          value={startTime}
          onChangeText={setStartTime}
          placeholder="HH:MM"
          placeholderTextColor={Colors.slate400}
          style={[styles.input, styles.timeInput]}
        />
      </View>
      <Text style={styles.label}>Fim <Text style={styles.optional}>(opcional)</Text></Text><View style={styles.row}>
        <TextInput
          multiline={false}
          textAlignVertical="center"
          value={endDate}
          onChangeText={(value) => setEndDate(maskBrazilianDate(value))}
          placeholder="DD/MM/AAAA"
          placeholderTextColor={Colors.slate400}
          style={[styles.input, styles.flex]}
        />
        <TextInput
          multiline={false}
          textAlignVertical="center"
          value={endTime}
          onChangeText={setEndTime}
          placeholder="HH:MM"
          placeholderTextColor={Colors.slate400}
          style={[styles.input, styles.timeInput]}
        />
      </View>
      <Text style={styles.label}>Formato</Text><View style={styles.chips}>
        {MODES.map((item) => <Pressable
          key={item.id}
          onPress={() => setMode(item.id)}
          style={[styles.chip, mode === item.id && styles.chipActive]}
        >
          <Text style={[styles.chipText, mode === item.id && styles.chipTextActive]}>
            {item.label}
          </Text>
        </Pressable>)}
      </View>
      {mode !== "online" ? <TextInput multiline={false} textAlignVertical="center"
        value={location}
        onChangeText={setLocation}
        placeholder="Local"
        placeholderTextColor={Colors.slate400}
        style={styles.input}
      /> : null}
      {mode !== "in_person" ? <TextInput multiline={false} textAlignVertical="center"
        value={meetingUrl}
        onChangeText={setMeetingUrl}
        placeholder="Link da reunião (opcional)"
        placeholderTextColor={Colors.slate400}
        autoCapitalize="none"
        style={styles.input}
      /> : null}
      <TextInput
        multiline={false}
        textAlignVertical="center"
        value={capacity}
        onChangeText={setCapacity}
        placeholder="Capacidade (opcional)"
        placeholderTextColor={Colors.slate400}
        keyboardType="numeric"
        style={styles.input}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <View style={styles.formFooter}>
        <Pressable onPress={onClose} style={styles.secondaryButton}>
          <Text style={styles.secondaryText}>Cancelar</Text>
        </Pressable>
        <Pressable
          disabled={busy}
          onPress={() => void save()}
          style={[styles.primaryButton, busy && styles.disabled]}
        >
          {busy ? <ActivityIndicator size="small" color={Colors.white} /> : <MaterialIcons
            name="event-available"
            size={17}
            color={Colors.white}
          />}
          <Text style={styles.primaryText}>Salvar evento</Text>
        </Pressable>
      </View>
    </View>
  );
}

// Lista de eventos e ações disponíveis para cada evento.
export default function CommunityEventsPanel() {
  const [scope, setScope] = useState<CommunityEventScope>("upcoming");
  const [events, setEvents] = useState<CommunityApiEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<CommunityApiEvent | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try { setEvents(await listCommunityEventsApi(scope)); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Não foi possível carregar os eventos."); }
    finally { setLoading(false); }
  }, [scope]);

  useEffect(() => { void load(); }, [load]);

  function upsert(event: CommunityApiEvent) {
    setEvents((items) => [event, ...items.filter((item) => item.id !== event.id)]);
    setCreating(false); setEditing(null);
  }

  async function toggleParticipation(event: CommunityApiEvent) {
    setBusyId(event.id);
    try { upsert(await setCommunityEventParticipationApi(event.id, !event.joinedByMe)); }
    catch (cause) { Alert.alert("Evento", cause instanceof Error ? cause.message : "Não foi possível atualizar sua participação."); }
    finally { setBusyId(null); }
  }

  function cancel(event: CommunityApiEvent) {
    Alert.alert("Cancelar evento", `Deseja cancelar “${event.title}”?`, [
      { text: "Voltar", style: "cancel" },
      {
        text: "Cancelar evento", style: "destructive", onPress: () => void (async () => {
          try { upsert(await cancelCommunityEventApi(event.id)); }
          catch (cause) { Alert.alert("Evento", cause instanceof Error ? cause.message : "Não foi possível cancelar o evento."); }
        })()
      },
    ]);
  }

  if (creating || editing) return <EventForm event={editing} onSaved={upsert} onClose={() => { setCreating(false); setEditing(null); }} />;

  return (
    <View style={styles.wrapper}>
      <View style={styles.topRow}>
        <View style={styles.flex}>
          <Text style={styles.sectionTitle}>Eventos</Text>
          <Text style={styles.sectionSubtitle}>Encontros, ações e atividades da comunidade.</Text>
        </View>
        <Pressable onPress={() => setCreating(true)} style={styles.createButton}>
          <MaterialIcons
            name="add"
            size={18}
            color={Colors.navy900}
          />
          <Text style={styles.createText}>Criar</Text>
        </Pressable>
      </View>
      <View style={styles.chips}>
        {SCOPES.map((item) => <Pressable
          key={item.id}
          onPress={() => setScope(item.id)}
          style={[styles.chip, scope === item.id && styles.chipActive]}
        >
          <Text style={[styles.chipText, scope === item.id && styles.chipTextActive]}>
            {item.label}
          </Text>
        </Pressable>)}
      </View>
      {loading ? <View style={styles.state}>
        <ActivityIndicator color={Colors.primary700} />
        <Text style={styles.stateText}>Carregando eventos...</Text>
      </View> : error ? <View style={styles.state}>
        <Text style={styles.error}>
          {error}
        </Text>
        <Pressable onPress={() => void load()}>
          <Text style={styles.retry}>Tentar novamente</Text>
        </Pressable>
      </View> : events.length === 0 ? <View style={styles.state}>
        <MaterialIcons
          name="event-busy"
          size={30}
          color={Colors.primary700}
        />
        <Text style={styles.stateText}>Nenhum evento nessa categoria.</Text>
      </View> : events.map((event) => (
        <View key={event.id} style={styles.eventCard}>
          <Pressable onPress={() => router.push(`/community/event/${event.id}` as never)} style={styles.eventMain}>
            <View style={styles.eventIcon}>
              <MaterialIcons
                name={event.mode === "online" ? "videocam" : event.mode === "hybrid" ? "hub" : "place"}
                size={20}
                color={Colors.teal700}
              />
            </View>
            <View style={styles.flex}>
              <Text style={styles.eventTitle}>
                {event.title}
              </Text>
              <Text style={styles.eventDate}>
                {formatDate(event.startsAt)}
              </Text>
              <Text numberOfLines={2} style={styles.eventDescription}>
                {event.description}
              </Text>
              <Text style={styles.eventMeta}>{event.mode === "online" ? "Online" : event.mode === "hybrid" ? "Híbrido" : "Presencial"}{event.location ? ` · ${event.location}` : ""} · {event.participantCount} participante{event.participantCount === 1 ? "" : "s"}</Text>
            </View>
          </Pressable>
          <View style={styles.eventActions}>
            {event.meetingUrl && event.joinedByMe ? <Pressable onPress={() => void Linking.openURL(event.meetingUrl!)} style={styles.secondaryButton}>
              <MaterialIcons
                name="open-in-new"
                size={16}
                color={Colors.primary700}
              />
              <Text style={styles.secondaryText}>Acessar</Text>
            </Pressable> : null}
            {event.status === "published" ? <Pressable
              disabled={busyId === event.id}
              onPress={() => void toggleParticipation(event)}
              style={[styles.secondaryButton, event.joinedByMe && styles.joinedButton]}
            >
              <Text style={styles.secondaryText}>
                {event.joinedByMe ? "Participando" : "Participar"}
              </Text>
            </Pressable> : <Text style={styles.cancelled}>Cancelado</Text>}
            {event.canManage && event.status === "published" ? <>
              <Pressable onPress={() => setEditing(event)} style={styles.iconButton}>
                <MaterialIcons
                  name="edit"
                  size={18}
                  color={Colors.slate600}
                />
              </Pressable>
              <Pressable onPress={() => cancel(event)} style={styles.iconButton}>
                <MaterialIcons
                  name="event-busy"
                  size={18}
                  color={Colors.danger}
                />
              </Pressable>
            </> : null}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: 12,
  },
  flex: {
    flex: 1,
    minWidth: 0,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  sectionTitle: {
    fontFamily: Fonts.bodyExtraBold,
    fontSize: 19,
    color: Colors.ink,
  },
  sectionSubtitle: {
    marginTop: 2,
    fontFamily: Fonts.body,
    fontSize: 11,
    color: Colors.muted,
  },
  createButton: {
    minHeight: 38,
    paddingHorizontal: 11,
    borderRadius: 11,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: Colors.accent,
  },
  createText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 10,
    color: Colors.navy900,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
  },
  chip: {
    minHeight: 34,
    paddingHorizontal: 10,
    justifyContent: "center",
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Colors.slate200,
    backgroundColor: Colors.white,
  },
  chipActive: {
    borderColor: Colors.primary200,
    backgroundColor: Colors.primary50,
  },
  chipText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 10,
    color: Colors.slate600,
  },
  chipTextActive: {
    color: Colors.primary700,
  },
  state: {
    minHeight: 130,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.slate200,
    backgroundColor: Colors.white,
    padding: 16,
  },
  stateText: {
    fontFamily: Fonts.body,
    fontSize: 11,
    color: Colors.muted,
  },
  error: {
    fontFamily: Fonts.body,
    fontSize: 11,
    color: Colors.danger,
    textAlign: "center",
  },
  retry: {
    fontFamily: Fonts.bodyBold,
    fontSize: 11,
    color: Colors.primary700,
  },
  eventCard: {
    gap: 10,
    padding: 13,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.slate200,
    backgroundColor: Colors.white,
  },
  eventMain: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  eventIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.teal50,
  },
  eventTitle: {
    fontFamily: Fonts.bodyBold,
    fontSize: 13,
    color: Colors.ink,
  },
  eventDate: {
    marginTop: 2,
    fontFamily: Fonts.bodySemiBold,
    fontSize: 10,
    color: Colors.teal700,
  },
  eventDescription: {
    marginTop: 4,
    fontFamily: Fonts.body,
    fontSize: 10,
    lineHeight: 15,
    color: Colors.slate600,
  },
  eventMeta: {
    marginTop: 4,
    fontFamily: Fonts.body,
    fontSize: 9,
    color: Colors.muted,
  },
  eventActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-end",
    alignItems: "center",
    gap: 7,
  },
  secondaryButton: {
    minHeight: 35,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.primary200,
    backgroundColor: Colors.primary50,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  joinedButton: {
    borderColor: Colors.secondary200,
    backgroundColor: Colors.secondary50,
  },
  secondaryText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 9,
    color: Colors.primary700,
  },
  cancelled: {
    fontFamily: Fonts.bodyBold,
    fontSize: 9,
    color: Colors.danger,
  },
  iconButton: {
    width: 35,
    height: 35,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.appSurfaceSubtle,
  },
  form: {
    gap: 11,
    padding: 15,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Colors.slate200,
    backgroundColor: Colors.white,
  },
  formHeader: {
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
  },
  formEyebrow: {
    fontFamily: Fonts.bodyBold,
    fontSize: 9,
    letterSpacing: 0.8,
    color: Colors.primary700,
  },
  formTitle: {
    marginTop: 2,
    fontFamily: Fonts.bodyExtraBold,
    fontSize: 18,
    color: Colors.ink,
  },
  label: {
    fontFamily: Fonts.bodyBold,
    fontSize: 10,
    color: Colors.slate700,
  },
  optional: {
    fontFamily: Fonts.body,
    color: Colors.muted,
  },
  row: {
    flexDirection: "row",
    gap: 8,
  },
  timeInput: {
    width: 92,
  },
  input: {
    minHeight: 44,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: Colors.slate200,
    backgroundColor: Colors.appSurfaceSubtle,
    paddingHorizontal: 11,
    paddingVertical: 8,
    fontFamily: Fonts.body,
    fontSize: 11,
    color: Colors.ink,
  },
  textarea: {
    minHeight: 88,
  },
  formFooter: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 8,
  },
  primaryButton: {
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
  disabled: {
    opacity: 0.55,
  },
});
