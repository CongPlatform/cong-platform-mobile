import { apiRequest } from "./api";

export interface MessagePerson {
  id: string;
  name: string;
  username: string | null;
  avatarUrl: string | null;
}

export interface ConversationSummary {
  id: string;
  kind: "direct" | "group";
  title: string | null;
  description: string | null;
  peerId: string | null;
  peerName: string | null;
  peerUsername: string | null;
  avatarUrl: string | null;
  createdBy: string | null;
  contactStatus: "pending" | "accepted" | "rejected";
  lastMessage: string | null;
  lastMessageAt: string | null;
  unreadCount: number;
  memberCount: number;
}

export interface PrivateMessage {
  id: string;
  senderUserId: string;
  senderName: string;
  avatarUrl: string | null;
  body: string;
  attachmentId: string | null;
  attachmentName: string | null;
  attachmentMime: string | null;
  replyToId: string | null;
  replyBody: string | null;
  replySenderName: string | null;
  reactions: { emoji: string; userId: string }[];
  createdAt: string;
  deletedForAllAt: string | null;
}

export interface ConversationParticipant {
  userId: string;
  name: string;
  avatarUrl: string | null;
  role: "owner" | "admin" | "member";
  lastReadAt: string | null;
  lastDeliveredAt: string | null;
}

export interface ConversationsResponse {
  viewerId: string;
  conversations: ConversationSummary[];
}

export interface ConversationDetails {
  viewerId: string;
  conversation: ConversationSummary;
}

export interface MessagesResponse {
  messages: PrivateMessage[];
  participants: ConversationParticipant[];
}

const basePath = "/api/messages/global";

/** GET /api/messages/global/conversations: retorna as conversas e o ID do usuário autenticado. */
export function getConversations(): Promise<ConversationsResponse> {
  return apiRequest<ConversationsResponse>(`${basePath}/conversations`);
}

/** GET /api/messages/global/people?q=: procura usuários pelo nome ou identificador. */
export async function searchMessageUsers(query: string): Promise<MessagePerson[]> {
  const term = query.trim();
  if (term.length < 2) return [];
  const result = await apiRequest<{ users: MessagePerson[] }>(
    `${basePath}/people?q=${encodeURIComponent(term.slice(0, 100))}`,
  );
  return result.users;
}

/** POST /api/messages/global/conversations: inicia ou recupera uma conversa direta. */
export async function createDirectConversation(recipientUserId: string): Promise<string> {
  const result = await apiRequest<{ conversation: { id: string } }>(
    `${basePath}/conversations`,
    { method: "POST", body: JSON.stringify({ recipientUserId }) },
  );
  return result.conversation.id;
}

/** POST /api/messages/global/groups: cria um grupo com os participantes indicados. */
export async function createMessageGroup(title: string, participantUserIds: string[]): Promise<string> {
  const result = await apiRequest<{ conversation: { id: string } }>(
    `${basePath}/groups`,
    { method: "POST", body: JSON.stringify({ title: title.trim(), participantUserIds }) },
  );
  return result.conversation.id;
}

export async function getConversation(conversationId: string): Promise<ConversationDetails> {
  const result = await getConversations();
  const conversation = result.conversations.find((item) => item.id === conversationId);
  if (!conversation) throw new Error("Conversa não encontrada ou acesso não autorizado.");
  return { conversation, viewerId: result.viewerId };
}

/** GET /api/messages/global/conversations/:id/messages: retorna as últimas mensagens e participantes. */
export function getMessages(conversationId: string): Promise<MessagesResponse> {
  return apiRequest<MessagesResponse>(
    `${basePath}/conversations/${encodeURIComponent(conversationId)}/messages`,
  );
}

// O ID permite ao servidor reconhecer uma tentativa repetida após falha de conexão.
export function createClientMessageId(): string {
  const random = (globalThis as typeof globalThis & { crypto?: { randomUUID?: () => string } }).crypto;
  if (typeof random?.randomUUID === "function") return random.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (part) => {
    const value = Math.floor(Math.random() * 16);
    return (part === "x" ? value : (value & 3) | 8).toString(16);
  });
}

/** POST /api/messages/global/conversations/:id/messages: envia texto com ID idempotente. */
export function sendMessage(conversationId: string, body: string, clientMessageId: string): Promise<{ ok: boolean }> {
  return apiRequest<{ ok: boolean }>(
    `${basePath}/conversations/${encodeURIComponent(conversationId)}/messages`,
    { method: "POST", body: JSON.stringify({ body: body.trim(), clientMessageId }) },
  );
}

/** POST /api/messages/global/conversations/:id/read: registra leitura sem apagar mensagens. */
export function markConversationRead(conversationId: string): Promise<{ ok: boolean }> {
  return apiRequest<{ ok: boolean }>(
    `${basePath}/conversations/${encodeURIComponent(conversationId)}/read`,
    { method: "POST" },
  );
}

/** POST /api/messages/global/conversations/:id/contact: aceita ou recusa uma solicitação recebida. */
export function respondToContactRequest(conversationId: string, decision: "accepted" | "rejected") {
  return apiRequest<{ ok: boolean; contactStatus: "accepted" | "rejected" }>(
    `${basePath}/conversations/${encodeURIComponent(conversationId)}/contact`,
    { method: "POST", body: JSON.stringify({ decision }) },
  );
}

/** POST /api/messages/global/conversations/:id/messages/:messageId/delete: apaga para mim ou para todos. */
export function deleteMessage(conversationId: string, messageId: string, mode: "me" | "everyone") {
  return apiRequest<{ ok: boolean }>(
    `${basePath}/conversations/${encodeURIComponent(conversationId)}/messages/${encodeURIComponent(messageId)}/delete`,
    { method: "POST", body: JSON.stringify({ mode }) },
  );
}

/** POST /api/messages/global/conversations/:id/messages/:messageId/reaction: alterna a reação indicada. */
export function toggleMessageReaction(conversationId: string, messageId: string, emoji: "❤️" | "👍" | "😂" | "😮" | "😢" | "🙏") {
  return apiRequest<{ ok: boolean }>(
    `${basePath}/conversations/${encodeURIComponent(conversationId)}/messages/${encodeURIComponent(messageId)}/reaction`,
    { method: "POST", body: JSON.stringify({ emoji }) },
  );
}

/** GET /api/messages/global/conversations/:id/attachments/:attachmentId: retorna um link temporário de leitura. */
export function getMessageAttachmentLink(conversationId: string, attachmentId: string) {
  return apiRequest<{ url: string; name: string; mime: string; size: number }>(
    `${basePath}/conversations/${encodeURIComponent(conversationId)}/attachments/${encodeURIComponent(attachmentId)}`,
  );
}

/** POST /api/messages/global/conversations/:id/group: sai de um grupo. */
export function leaveMessageGroup(conversationId: string) {
  return apiRequest<{ ok: boolean }>(
    `${basePath}/conversations/${encodeURIComponent(conversationId)}/group`,
    { method: "POST", body: JSON.stringify({ action: "leave" }) },
  );
}
