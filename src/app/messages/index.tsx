import MaterialIcons from "@/components/ui/CongIcon";
import { Colors } from "@/constants/Colors";
import { Fonts } from "@/constants/Fonts";
import {
  createDirectConversation,
  createMessageGroup,
  getConversations,
  searchMessageUsers,
  type ConversationSummary,
  type MessagePerson,
} from "@/services/messageService";
import { Image } from "expo-image";
import { router, useFocusEffect } from "expo-router";
import { useLiveRefresh } from "@/hooks/useLiveRefresh";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

function avatarLabel(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2)
    .map((part) => part[0]).join("").toUpperCase() || "CO";
}

function Avatar({ name, uri }: { name: string; uri?: string | null }) {
  const imageUri = uri && /^https?:\/\//i.test(uri) ? uri : null;
  return (
    <View style={styles.avatar}>
      {imageUri ? (
        <Image source={{ uri: imageUri }} style={styles.avatarImage} contentFit="cover" />
      ) : (
        <Text style={styles.avatarText}>{avatarLabel(name)}</Text>
      )}
    </View>
  );
}

function dateLabel(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  if (date.toDateString() === new Date().toDateString()) {
    return date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  }
  return date.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}

function conversationName(item: ConversationSummary) {
  return item.kind === "group" ? item.title || "Grupo" : item.peerName || "Conversa";
}

export default function MessagesScreen({ showBack = true }: { showBack?: boolean }) {
  const [query, setQuery] = useState("");
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [people, setPeople] = useState<MessagePerson[]>([]);
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [groupOpen, setGroupOpen] = useState(false);
  const [groupTitle, setGroupTitle] = useState("");
  const [groupQuery, setGroupQuery] = useState("");
  const [groupPeople, setGroupPeople] = useState<MessagePerson[]>([]);
  const [selectedPeople, setSelectedPeople] = useState<MessagePerson[]>([]);
  const [creatingGroup, setCreatingGroup] = useState(false);
  const [groupError, setGroupError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const result = await getConversations();
    setConversations(result.conversations);
    setError(null);
  }, []);

  useFocusEffect(useCallback(() => {
    let active = true;
    setLoading(true);
    void getConversations()
      .then((result) => {
        if (!active) return;
        setConversations(result.conversations);
        setError(null);
      })
      .catch((cause) => {
        if (active) setError(cause instanceof Error ? cause.message : "Não foi possível carregar as conversas.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []));

  useLiveRefresh(refresh);

  useEffect(() => {
    let active = true;
    if (query.trim().length < 2) {
      setPeople([]);
      setSearching(false);
      return () => { active = false; };
    }
    setSearching(true);
    const timer = setTimeout(() => {
      void searchMessageUsers(query)
        .then((users) => { if (active) { setPeople(users); setError(null); } })
        .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : "Não foi possível pesquisar pessoas."); })
        .finally(() => { if (active) setSearching(false); });
    }, 350);
    return () => { active = false; clearTimeout(timer); };
  }, [query]);

  useEffect(() => {
    let active = true;
    if (!groupOpen || groupQuery.trim().length < 2) {
      setGroupPeople([]);
      return () => { active = false; };
    }
    const timer = setTimeout(() => {
      void searchMessageUsers(groupQuery)
        .then((users) => { if (active) setGroupPeople(users); })
        .catch((cause) => { if (active) setGroupError(cause instanceof Error ? cause.message : "Não foi possível pesquisar pessoas."); });
    }, 350);
    return () => { active = false; clearTimeout(timer); };
  }, [groupOpen, groupQuery]);

  const filteredConversations = useMemo(() => {
    const search = query.trim().toLocaleLowerCase("pt-BR");
    if (!search) return conversations;
    return conversations.filter((item) =>
      `${conversationName(item)} ${item.peerUsername ?? ""}`
        .toLocaleLowerCase("pt-BR").includes(search));
  }, [conversations, query]);

  const filteredPeople = useMemo(() => people.filter((person) =>
    !conversations.some((item) => item.kind === "direct" && item.peerId === person.id)),
  [people, conversations]);

  async function openPerson(person: MessagePerson) {
    if (openingId) return;
    setOpeningId(person.id);
    try {
      const id = await createDirectConversation(person.id);
      router.push({ pathname: "/messages/[conversationId]", params: { conversationId: id } });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível iniciar a conversa.");
    } finally {
      setOpeningId(null);
    }
  }

  function toggleSelected(person: MessagePerson) {
    setSelectedPeople((current) => current.some((item) => item.id === person.id)
      ? current.filter((item) => item.id !== person.id)
      : [...current, person]);
  }

  async function submitGroup() {
    if (creatingGroup || groupTitle.trim().length < 2 || selectedPeople.length === 0) return;
    setCreatingGroup(true);
    setGroupError(null);
    try {
      const id = await createMessageGroup(groupTitle, selectedPeople.map((person) => person.id));
      setGroupOpen(false);
      setGroupTitle("");
      setGroupQuery("");
      setSelectedPeople([]);
      router.push({ pathname: "/messages/[conversationId]", params: { conversationId: id } });
    } catch (cause) {
      setGroupError(cause instanceof Error ? cause.message : "Não foi possível criar o grupo.");
    } finally {
      setCreatingGroup(false);
    }
  }

  return (
    <SafeAreaView edges={showBack ? ["top", "bottom"] : ["bottom"]} style={styles.safeArea}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <View style={styles.header}>
          {showBack ? (
            <Pressable onPress={() => router.back()} style={styles.backButton} accessibilityLabel="Voltar">
              <MaterialIcons name="arrow-back" color={Colors.ink} size={23} />
            </Pressable>
          ) : null}
          <Text style={styles.headerTitle}>Mensagens</Text>
          <Pressable onPress={() => { setGroupError(null); setGroupOpen(true); }} style={styles.headerAction} accessibilityLabel="Criar grupo">
            <MaterialIcons name="group-add" color={Colors.primary} size={23} />
          </Pressable>
        </View>
        <View style={styles.searchBar}>
          <MaterialIcons name="search" size={22} color={Colors.muted} />
          <TextInput
            multiline={false}
            textAlignVertical="center"
            value={query}
            onChangeText={setQuery}
            placeholder="Pesquisar conversas ou pessoas"
            placeholderTextColor={Colors.muted}
            style={styles.searchInput}
            autoCapitalize="none"
            maxFontSizeMultiplier={1.2}
            returnKeyType="search"
          />
          {query ? (
            <Pressable onPress={() => setQuery("")} accessibilityLabel="Limpar pesquisa">
              <MaterialIcons name="close" size={20} color={Colors.muted} />
            </Pressable>
          ) : null}
        </View>

        {error ? (
          <View>
            <Text style={styles.error}>{error}</Text>
            <Pressable onPress={() => void refresh()} style={styles.retry}><Text style={styles.retryText}>Tentar novamente</Text></Pressable>
          </View>
        ) : null}
        {loading ? (
          <View style={styles.center}><ActivityIndicator color={Colors.primary700} /></View>
        ) : (
          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            automaticallyAdjustKeyboardInsets={Platform.OS === "ios"}
          >
            {filteredConversations.map((item) => (
              <Pressable
                key={item.id}
                style={styles.row}
                onPress={() => router.push({ pathname: "/messages/[conversationId]", params: { conversationId: item.id } })}
              >
                <Avatar name={conversationName(item)} uri={item.avatarUrl} />
                <View style={styles.details}>
                  <View style={styles.line}>
                    <Text style={styles.name} numberOfLines={1}>{conversationName(item)}</Text>
                    <Text style={styles.time}>{dateLabel(item.lastMessageAt)}</Text>
                  </View>
                  <View style={styles.line}>
                    <Text style={styles.preview} numberOfLines={1}>
                      {item.lastMessage || (item.kind === "direct" && item.contactStatus === "pending" ? "Solicitação de contato" : "Inicie a conversa")}
                    </Text>
                    {item.unreadCount > 0 ? (
                      <View style={styles.unread}><Text style={styles.unreadText}>{item.unreadCount}</Text></View>
                    ) : null}
                  </View>
                  {item.kind === "direct" && item.contactStatus === "pending" ? (
                    <Text style={styles.pendingLabel}>Aguardando aprovação do contato</Text>
                  ) : null}
                </View>
              </Pressable>
            ))}
            {query.trim().length >= 2 ? (
              <Text style={styles.resultsLabel}>Pessoas encontradas</Text>
            ) : null}
            {searching ? <ActivityIndicator color={Colors.primary} /> : null}
            {filteredPeople.map((person) => (
              <Pressable
                key={person.id}
                disabled={openingId !== null}
                onPress={() => void openPerson(person)}
                style={styles.row}
              >
                <Avatar name={person.name} uri={person.avatarUrl} />
                <View style={styles.details}>
                  <Text style={styles.name} numberOfLines={1}>{person.name}</Text>
                  <Text style={styles.preview} numberOfLines={1}>
                    {person.username ? `@${person.username}` : "Nova conversa"}
                  </Text>
                </View>
                {openingId === person.id
                  ? <ActivityIndicator color={Colors.primary700} />
                  : <MaterialIcons name="chat-bubble-outline" size={20} color={Colors.primary700} />}
              </Pressable>
            ))}
            {!filteredConversations.length && !filteredPeople.length && !searching ? (
              <View style={styles.empty}>
                <Text style={styles.emptyTitle}>
                  {query.trim().length >= 2 ? "Nenhuma pessoa ou conversa encontrada" : "Nenhuma conversa por enquanto"}
                </Text>
                <Text style={styles.emptyText}>
                  {query.trim().length >= 2 ? "Tente outro nome." : "Pesquise pelo menos duas letras para encontrar alguém."}
                </Text>
              </View>
            ) : null}
          </ScrollView>
        )}
      </KeyboardAvoidingView>

      <Modal visible={groupOpen} animationType="slide" onRequestClose={() => setGroupOpen(false)}>
        <SafeAreaView style={styles.groupModal}>
          <View style={styles.header}>
            <Pressable onPress={() => setGroupOpen(false)} style={styles.backButton} accessibilityLabel="Fechar criação de grupo">
              <MaterialIcons name="close" size={24} color={Colors.ink} />
            </Pressable>
            <Text style={styles.headerTitle}>Novo grupo</Text>
          </View>
          <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : "height"}>
            <ScrollView style={styles.groupContent} keyboardShouldPersistTaps="handled">
              <Text style={styles.groupLabel}>Nome do grupo</Text>
              <TextInput style={styles.groupInput} value={groupTitle} onChangeText={setGroupTitle}
                placeholder="Nome do grupo" placeholderTextColor={Colors.muted} maxLength={100} />
              <Text style={styles.groupLabel}>Adicionar participantes</Text>
              <TextInput style={styles.groupInput} value={groupQuery} onChangeText={setGroupQuery}
                placeholder="Pesquisar por nome" placeholderTextColor={Colors.muted} autoCapitalize="none" />
              <Text style={styles.groupSelected}>{selectedPeople.length} participante(s) selecionado(s)</Text>
              {groupError ? <Text style={styles.error}>{groupError}</Text> : null}
              {selectedPeople.map((person) => (
                <Pressable key={`selected-${person.id}`} onPress={() => toggleSelected(person)} style={styles.groupRow}>
                  <Text style={styles.groupRowName}>{person.name}</Text>
                  <MaterialIcons name="check-circle" size={22} color={Colors.primary} />
                </Pressable>
              ))}
              {groupPeople.filter((person) => !selectedPeople.some((item) => item.id === person.id)).map((person) => (
                <Pressable key={person.id} onPress={() => toggleSelected(person)} style={styles.groupRow}>
                  <Text style={styles.groupRowName}>{person.name}</Text>
                  <MaterialIcons name="add-circle-outline" size={22} color={Colors.primary} />
                </Pressable>
              ))}
              {groupQuery.trim().length < 2 ? (
                <Text style={styles.groupEmpty}>Digite pelo menos duas letras para encontrar participantes.</Text>
              ) : null}
              <Pressable disabled={creatingGroup || groupTitle.trim().length < 2 || selectedPeople.length === 0}
                onPress={() => void submitGroup()}
                style={[styles.groupButton, (creatingGroup || groupTitle.trim().length < 2 || selectedPeople.length === 0) && styles.groupButtonDisabled]}>
                {creatingGroup ? <ActivityIndicator color={Colors.white} /> : <Text style={styles.groupButtonText}>Criar grupo</Text>}
              </Pressable>
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.appCanvas },
  flex: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 15, paddingVertical: 14 },
  backButton: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontFamily: Fonts.brand, fontSize: 24, color: Colors.ink },
  searchBar: { flexDirection: "row", alignItems: "center", marginHorizontal: 16, marginBottom: 12, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.white, minHeight: 48, gap: 10 },
  searchInput: { flex: 1, minWidth: 0, paddingVertical: 10, fontFamily: Fonts.body, fontSize: 14, color: Colors.ink },
  content: { paddingHorizontal: 16, paddingBottom: 22 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: Colors.border },
  avatar: { width: 46, height: 46, borderRadius: 23, backgroundColor: Colors.primary50, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  avatarImage: { width: 46, height: 46 },
  avatarText: { fontFamily: Fonts.bodyBold, fontSize: 14, color: Colors.primary700 },
  details: { flex: 1, minWidth: 0, gap: 5 },
  line: { flexDirection: "row", alignItems: "center", gap: 8 },
  name: { flex: 1, minWidth: 0, fontFamily: Fonts.bodySemiBold, fontSize: 14, color: Colors.ink },
  time: { fontFamily: Fonts.body, fontSize: 10, color: Colors.muted },
  preview: { flex: 1, minWidth: 0, fontFamily: Fonts.body, fontSize: 12, color: Colors.muted },
  unread: { borderRadius: 15, minWidth: 20, height: 20, paddingHorizontal: 5, alignItems: "center", justifyContent: "center", backgroundColor: Colors.primary700 },
  unreadText: { fontFamily: Fonts.bodySemiBold, fontSize: 10, color: Colors.white },
  resultsLabel: { marginTop: 22, marginBottom: 5, fontFamily: Fonts.bodySemiBold, fontSize: 12, color: Colors.muted },
  empty: { alignItems: "center", paddingTop: 44, paddingHorizontal: 24 },
  emptyTitle: { fontFamily: Fonts.bodySemiBold, fontSize: 15, color: Colors.ink, textAlign: "center" },
  emptyText: { fontFamily: Fonts.body, fontSize: 12, color: Colors.muted, textAlign: "center", marginTop: 8 },
  error: { marginHorizontal: 16, marginVertical: 9, fontFamily: Fonts.body, color: Colors.danger, fontSize: 12 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },

  headerAction: { marginLeft: "auto", padding: 8, borderRadius: 12, backgroundColor: Colors.primary50 },
  groupModal: { flex: 1, backgroundColor: Colors.appCanvas },
  groupContent: { flex: 1, paddingHorizontal: 18, paddingTop: 12 },
  groupTitle: { fontFamily: Fonts.bodyBold, fontSize: 19, color: Colors.ink, marginBottom: 16 },
  groupLabel: { fontFamily: Fonts.bodySemiBold, fontSize: 13, color: Colors.ink, marginBottom: 7 },
  groupInput: { borderWidth: 1, borderColor: Colors.border, borderRadius: 12, backgroundColor: Colors.white, paddingHorizontal: 14, minHeight: 48, fontFamily: Fonts.body, color: Colors.ink, marginBottom: 14 },
  groupButton: { minHeight: 48, alignItems: "center", justifyContent: "center", borderRadius: 12, backgroundColor: Colors.primary, marginTop: 12, marginBottom: 18 },
  groupButtonDisabled: { opacity: 0.45 },
  groupButtonText: { fontFamily: Fonts.bodyBold, color: Colors.white, fontSize: 14 },
  groupSelected: { fontFamily: Fonts.body, color: Colors.muted, fontSize: 12, marginBottom: 10 },
  groupRow: { flexDirection: "row", alignItems: "center", paddingVertical: 11, gap: 10, borderBottomWidth: 1, borderBottomColor: Colors.border },
  groupRowName: { flex: 1, fontFamily: Fonts.bodySemiBold, color: Colors.ink, fontSize: 13 },
  groupEmpty: { fontFamily: Fonts.body, color: Colors.muted, fontSize: 12, marginTop: 10 },
  pendingLabel: { fontFamily: Fonts.body, fontSize: 10, color: Colors.muted, marginTop: 3 },
  retry: { alignSelf: "center", padding: 8, marginTop: 8 },
  retryText: { fontFamily: Fonts.bodySemiBold, color: Colors.primary, fontSize: 12 },
});
