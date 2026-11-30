import type { ScrollViewInstance, TextInputInstance, ViewInstance } from "react-native";
import { Colors } from "@/constants/Colors";
import { Fonts } from "@/constants/Fonts";
import {
  createClientMessageId,
  deleteMessage,
  getConversation,
  getMessageAttachmentLink,
  getMessages,
  leaveMessageGroup,
  markConversationRead,
  respondToContactRequest,
  sendMessage,
  toggleMessageReaction,
  type ConversationSummary,
  type ConversationParticipant,
  type PrivateMessage,
} from "@/services/messageService";
import MaterialIcons from "@/components/ui/CongIcon";
import { Image } from "expo-image";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  AppState,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

function publicUri(value?: string | null) {
  return value && /^https?:\/\//i.test(value) ? value : null;
}

function messageTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

function dayLabel(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return "Hoje";
  if (date.toDateString() === yesterday.toDateString()) return "Ontem";
  return date.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

export default function ConversationScreen() {
  const params = useLocalSearchParams<{ conversationId: string }>();
  const conversationId = typeof params.conversationId === "string" ? params.conversationId : "";
  const [conversation, setConversation] = useState<ConversationSummary | null>(null);
  const [viewerId, setViewerId] = useState("");
  const [messages, setMessages] = useState<PrivateMessage[]>([]);
  const [participants, setParticipants] = useState<ConversationParticipant[]>([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [responding, setResponding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const pendingSend = useRef<{ body: string; id: string } | null>(null);

  const load = useCallback(async (silent = false) => {
    if (!conversationId) return;
    if (!silent) setLoading(true);
    try {
      const [summary, result] = await Promise.all([
        getConversation(conversationId),
        getMessages(conversationId),
      ]);
      setConversation(summary.conversation);
      setViewerId(summary.viewerId);
      setMessages(result.messages);
      setParticipants(result.participants);
      setError(null);
      await markConversationRead(conversationId).catch(() => undefined);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível carregar a conversa.");
    } finally {
      if (!silent) setLoading(false);
    }
  }, [conversationId]);

  useFocusEffect(useCallback(() => {
    let active = true;
    void load(false);
    const interval = setInterval(() => {
      if (active && AppState.currentState === "active") void load(true);
    }, 6000);
    return () => { active = false; clearInterval(interval); };
  }, [load]));

  useEffect(() => {
    if (messages.length) {
      const timer = setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
      return () => clearTimeout(timer);
    }
  }, [messages.length]);

  async function submit() {
    const body = draft.trim();
    if (!body || sending || !conversationId) return;
    setSending(true);
    if (pendingSend.current?.body !== body) {
      pendingSend.current = { body, id: createClientMessageId() };
    }
    try {
      await sendMessage(conversationId, body, pendingSend.current.id);
      setDraft("");
      pendingSend.current = null;
      await load(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível enviar a mensagem.");
    } finally {
      setSending(false);
    }
  }

  async function respond(decision: "accepted" | "rejected") {
    if (responding) return;
    setResponding(true);
    try {
      await respondToContactRequest(conversationId, decision);
      await load(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível responder à solicitação.");
    } finally {
      setResponding(false);
    }
  }

  async function openAttachment(attachmentId: string) {
    try {
      const result = await getMessageAttachmentLink(conversationId, attachmentId);
      if (!/^https:\/\//i.test(result.url)) throw new Error("Link do arquivo inválido.");
      await Linking.openURL(result.url);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível abrir o anexo.");
    }
  }

  async function actOnMessage(action: "delete-me" | "delete-all" | "like" | "heart", item: PrivateMessage) {
    try {
      if (action === "like" || action === "heart") {
        await toggleMessageReaction(conversationId, item.id, action === "like" ? "👍" : "❤️");
      } else {
        await deleteMessage(conversationId, item.id, action === "delete-me" ? "me" : "everyone");
      }
      await load(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível alterar a mensagem.");
    }
  }

  function showMessageActions(item: PrivateMessage) {
    if (item.deletedForAllAt) return;
    Alert.alert("Mensagem", "Escolha uma ação", [
      { text: "Reagir 👍", onPress: () => void actOnMessage("like", item) },
      { text: "Reagir ❤️", onPress: () => void actOnMessage("heart", item) },
      { text: "Apagar para mim", onPress: () => void actOnMessage("delete-me", item) },
      ...(item.senderUserId === viewerId
        ? [{ text: "Apagar para todos", onPress: () => void actOnMessage("delete-all", item) }]
        : []),
      { text: "Cancelar", style: "cancel" as const },
    ]);
  }

  function confirmLeaveGroup() {
    Alert.alert("Sair do grupo", "Você deixará de ver as mensagens deste grupo.", [
      { text: "Cancelar", style: "cancel" },
      { text: "Sair", style: "destructive", onPress: () => {
        void leaveMessageGroup(conversationId)
          .then(() => router.replace("/messages"))
          .catch((cause) => setError(cause instanceof Error ? cause.message : "Não foi possível sair do grupo."));
      } },
    ]);
  }

  const isDirect = conversation?.kind === "direct";
  const pending = isDirect && conversation?.contactStatus === "pending";
  const receivedRequest = pending && conversation?.createdBy !== viewerId;
  const sentRequest = pending && conversation?.createdBy === viewerId;
  const waitingForReply = sentRequest && messages.length > 0;
  const composerDisabled = receivedRequest || waitingForReply || conversation?.contactStatus === "rejected";
  const name = conversation?.kind === "group" ? conversation.title || "Grupo" : conversation?.peerName || "Conversa CONG";
  const avatarUri = publicUri(conversation?.avatarUrl);
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "CO";

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "bottom"]}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <View style={styles.header}>
          <Pressable style={styles.backButton} onPress={() => router.back()} accessibilityLabel="Voltar">
            <MaterialIcons name="arrow-back" size={24} color={Colors.ink} />
          </Pressable>
          <View style={styles.avatar}>
            {avatarUri ? <Image source={{ uri: avatarUri }} style={styles.avatarImage} contentFit="cover" />
              : <Text style={styles.avatarText}>{initials}</Text>}
          </View>
          <View style={styles.flex}>
            <Text style={styles.personName} numberOfLines={1}>{name}</Text>
            <Text style={styles.personMeta} numberOfLines={1}>
              {conversation?.kind === "group"
                ? `${conversation.memberCount} participantes`
                : conversation?.peerUsername ? `@${conversation.peerUsername}` : "Mensagem direta"}
            </Text>
          </View>
          {conversation?.kind === "group" ? (
            <Pressable onPress={confirmLeaveGroup} style={styles.groupAction} accessibilityLabel="Sair do grupo">
              <MaterialIcons name="logout" size={21} color={Colors.muted} />
            </Pressable>
          ) : null}
        </View>

        {error ? <View style={styles.errorBar}><Text style={styles.errorText}>{error}</Text></View> : null}

        {receivedRequest ? (
          <View style={styles.contactBox}>
            <Text style={styles.contactTitle}>Solicitação de contato</Text>
            <Text style={styles.contactText}>Aceite para responder às mensagens desta pessoa.</Text>
            <View style={styles.contactActions}>
              <Pressable disabled={responding} onPress={() => void respond("accepted")} style={styles.contactButton}>
                <Text style={styles.contactButtonText}>Aceitar</Text>
              </Pressable>
              <Pressable disabled={responding} onPress={() => void respond("rejected")}
                style={[styles.contactButton, styles.contactButtonSecondary]}>
                <Text style={styles.contactButtonSecondaryText}>Recusar</Text>
              </Pressable>
            </View>
          </View>
        ) : null}
        {waitingForReply ? (
          <View style={styles.contactBox}>
            <Text style={styles.contactText}>Sua mensagem foi enviada. Aguarde a outra pessoa aceitar a solicitação.</Text>
          </View>
        ) : null}

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={Colors.secondary600} />
            <Text style={styles.loadingText}>Carregando conversa...</Text>
          </View>
        ) : (
          <ScrollView ref={scrollRef} style={styles.messages} contentContainerStyle={styles.messagesContent}
            keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
            automaticallyAdjustKeyboardInsets={Platform.OS === "ios"}>
            {messages.length ? messages.map((message, index) => {
              const mine = message.senderUserId === viewerId;
              const previous = messages[index - 1];
              const showDay = !previous || dayLabel(previous.createdAt) !== dayLabel(message.createdAt);
              const peerRead = mine && participants.some((person) =>
                person.userId !== viewerId && person.lastReadAt && Date.parse(person.lastReadAt) >= Date.parse(message.createdAt));
              return (
                <View key={message.id}>
                  {showDay ? <View style={styles.dayPill}><Text style={styles.dayText}>{dayLabel(message.createdAt)}</Text></View> : null}
                  <View style={[styles.messageRow, mine ? styles.messageRowMine : styles.messageRowOther]}>
                    <Pressable onLongPress={() => showMessageActions(message)}
                      style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleOther]}>
                      {!mine && message.senderName ? <Text style={styles.senderName}>{message.senderName}</Text> : null}
                      {message.replyBody ? <Text style={styles.reactionText}>↳ {message.replySenderName}: {message.replyBody}</Text> : null}
                      <Text style={styles.messageText}>{message.deletedForAllAt ? "Mensagem apagada" : message.body}</Text>
                      {message.attachmentId && !message.deletedForAllAt ? (
                        <Pressable onPress={() => void openAttachment(message.attachmentId!)}>
                          <Text style={styles.attachmentText}>Abrir anexo: {message.attachmentName || "arquivo"}</Text>
                        </Pressable>
                      ) : null}
                      {message.reactions?.length ? (
                        <Text style={styles.reactionText}>{message.reactions.map((reaction) => reaction.emoji).join(" ")}</Text>
                      ) : null}
                      <Text style={styles.messageTime}>{messageTime(message.createdAt)}{peerRead ? " · Lida" : ""}</Text>
                    </Pressable>
                  </View>
                </View>
              );
            }) : <View style={styles.empty}>
              <MaterialIcons name="waving-hand" size={28} color={Colors.purple600} />
              <Text style={styles.emptyTitle}>Comece a conversa</Text>
              <Text style={styles.emptyText}>Envie uma mensagem para {name}.</Text>
            </View>}
          </ScrollView>
        )}

        {composerDisabled ? (
          <View style={styles.disabledComposer}>
            <Text style={styles.disabledComposerText}>
              {conversation?.contactStatus === "rejected"
                ? "Esta solicitação de contato foi recusada."
                : receivedRequest ? "Aceite a solicitação para responder." : "Aguardando aceitação do contato."}
            </Text>
          </View>
        ) : (
          <View style={styles.composer}>
            <TextInput
              value={draft}
              onChangeText={(value) => { setDraft(value); if (pendingSend.current?.body !== value.trim()) pendingSend.current = null; }}
              placeholder="Mensagem"
              maxFontSizeMultiplier={1.25}
              placeholderTextColor={Colors.muted}
              style={styles.input}
              multiline
              maxLength={4000}
              onFocus={() => setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 150)}
            />
            <Pressable disabled={!draft.trim() || sending || loading} onPress={() => void submit()}
              style={[styles.sendButton, (!draft.trim() || sending || loading) && styles.sendButtonDisabled]}>
              {sending ? <ActivityIndicator size="small" color={Colors.navy900} />
                : <MaterialIcons name="send" size={21} color={Colors.navy900} />}
            </Pressable>
          </View>
        )}
      </KeyboardAvoidingView>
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
    minHeight: 66,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    backgroundColor: Colors.white,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  backButton: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: Colors.teal100,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  avatarImage: {
    width: 42,
    height: 42,
    borderRadius: 21,
  },
  avatarText: {
    fontFamily: Fonts.bodyExtraBold,
    color: Colors.teal700,
    fontSize: 12,
    fontWeight: "900",
  },
  personName: {
    fontFamily: Fonts.bodyExtraBold,
    color: Colors.ink,
    fontSize: 14,
    fontWeight: "900",
  },
  personMeta: {
    fontFamily: Fonts.body,
    color: Colors.muted,
    fontSize: 10,
    marginTop: 2,
  },
  privateBadge: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: Colors.secondary50,
    alignItems: "center",
    justifyContent: "center",
  },
  errorBar: {
    backgroundColor: Colors.dangerSoft,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  errorText: {
    fontFamily: Fonts.body,
    color: Colors.danger,
    textAlign: "center",
    fontSize: 10,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
  },
  loadingText: {
    fontFamily: Fonts.body,
    color: Colors.muted,
    fontSize: 11,
  },
  messages: {
    flex: 1,
  },
  messagesContent: {
    paddingHorizontal: 13,
    paddingVertical: 14,
    gap: 4,
  },
  securityNotice: {
    alignSelf: "center",
    maxWidth: 280,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: Colors.accent50,
    borderRadius: 11,
    paddingHorizontal: 10,
    paddingVertical: 7,
    marginBottom: 10,
  },
  securityText: {
    fontFamily: Fonts.body,
    flex: 1,
    color: Colors.slate600,
    fontSize: 9,
    lineHeight: 13,
    textAlign: "center",
  },
  dayPill: {
    alignSelf: "center",
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginVertical: 9,
  },
  dayText: {
    fontFamily: Fonts.bodyBold,
    color: Colors.muted,
    fontSize: 9,
    fontWeight: "800",
  },
  messageRow: {
    flexDirection: "row",
    marginVertical: 2,
  },
  messageRowMine: {
    justifyContent: "flex-end",
  },
  messageRowOther: {
    justifyContent: "flex-start",
  },
  bubble: {
    maxWidth: "82%",
    borderRadius: 16,
    paddingHorizontal: 11,
    paddingTop: 9,
    paddingBottom: 6,
  },
  bubbleMine: {
    backgroundColor: Colors.secondary50,
    borderWidth: 1,
    borderColor: Colors.secondary100,
    borderBottomRightRadius: 5,
  },
  bubbleOther: {
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.border,
    borderBottomLeftRadius: 5,
  },
  senderName: {
    fontFamily: Fonts.bodyExtraBold,
    color: Colors.purple600,
    fontSize: 9,
    fontWeight: "900",
    marginBottom: 3,
  },
  messageText: {
    fontFamily: Fonts.body,
    color: Colors.ink,
    fontSize: 13,
    lineHeight: 18,
  },
  messageTime: {
    fontFamily: Fonts.body,
    alignSelf: "flex-end",
    color: Colors.muted,
    fontSize: 8,
    marginTop: 3,
  },
  empty: {
    alignItems: "center",
    gap: 6,
    paddingVertical: 60,
  },
  emptyTitle: {
    fontFamily: Fonts.bodyExtraBold,
    color: Colors.ink,
    fontSize: 14,
    fontWeight: "900",
  },
  emptyText: {
    fontFamily: Fonts.body,
    color: Colors.muted,
    fontSize: 11,
  },
  composer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: Colors.white,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  input: {
    fontFamily: Fonts.body,
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 11,
    backgroundColor: Colors.paperWarm,
    color: Colors.ink,
    fontSize: 13,
  },
  sendButton: {
    width: 45,
    height: 45,
    borderRadius: 23,
    backgroundColor: Colors.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  sendButtonDisabled: {
    opacity: 0.45,
  },

  contactBox: { backgroundColor: Colors.white, borderBottomWidth: 1, borderBottomColor: Colors.border, paddingHorizontal: 16, paddingVertical: 12, gap: 8 },
  contactTitle: { fontFamily: Fonts.bodyBold, color: Colors.ink, fontSize: 13 },
  contactText: { fontFamily: Fonts.body, color: Colors.muted, fontSize: 12, lineHeight: 18 },
  contactActions: { flexDirection: "row", gap: 10, marginTop: 5 },
  contactButton: { flex: 1, minHeight: 40, backgroundColor: Colors.primary, borderRadius: 10, justifyContent: "center", alignItems: "center" },
  contactButtonSecondary: { backgroundColor: Colors.primary50 },
  contactButtonText: { fontFamily: Fonts.bodySemiBold, color: Colors.white, fontSize: 12 },
  contactButtonSecondaryText: { fontFamily: Fonts.bodySemiBold, color: Colors.primary, fontSize: 12 },
  disabledComposer: { backgroundColor: Colors.appCanvas, paddingHorizontal: 16, paddingVertical: 14, borderTopWidth: 1, borderTopColor: Colors.border },
  disabledComposerText: { fontFamily: Fonts.body, color: Colors.muted, fontSize: 12, textAlign: "center" },
  attachmentText: { fontFamily: Fonts.bodySemiBold, color: Colors.primary, fontSize: 12, marginTop: 5 },
  reactionText: { fontFamily: Fonts.body, color: Colors.muted, fontSize: 11, marginTop: 4 },
  groupAction: { paddingHorizontal: 8, paddingVertical: 6 },
});
