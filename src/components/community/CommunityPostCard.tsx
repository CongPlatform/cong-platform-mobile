import CommunityPostComposer from "@/components/community/CommunityPostComposer";
import CommunityReportModal from "@/components/community/CommunityReportModal";
import CommunitySurveyPanel from "@/components/community/CommunitySurveyPanel";
import { Colors } from "@/constants/Colors";
import { Fonts } from "@/constants/Fonts";
import {
  archiveCommunityPostApi,
  blockCommunityUser,
  boostCommunityPostApi,
  createCommunityCommentApi,
  deleteCommunityCommentApi,
  deleteCommunityPostApi,
  getCommunityPostCommentsApi,
  restoreCommunityPostApi,
  setCommunityFollowApi,
  setCommunityPostBookmarkApi,
  setCommunityPostLikeApi,
  updateCommunityCommentApi,
  type CommunityReportTargetType,
} from "@/services/communityApiService";
import type { CommunityComment, CommunityPost } from "@/services/communityService";
import MaterialIcons from "@/components/ui/CongIcon";
import { Image } from "expo-image";
import { router } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Modal,
  Pressable,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

interface Props {
  post: CommunityPost;
  onChanged?: (post: CommunityPost) => void;
  onDeleted?: (postId: string) => void;
  onBlocked?: (userId: string) => void;
  compact?: boolean;
}

type ReportTarget = { type: CommunityReportTargetType; id: string } | null;

function timeAgo(value?: string | null) {
  if (!value) return "agora";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "agora";
  const seconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (seconds < 60) return "agora";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} d`;
  return date.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function dateLabel(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "CO";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
}

function roleLabel(role?: string | null) {
  const labels: Record<string, string> = {
    organization: "ONG",
    ngo: "ONG",
    developer: "Desenvolvedor",
    designer: "Designer",
    translator: "Tradutor",
    volunteer: "Voluntário",
    supporter: "Apoiador",
    company: "Empresa",
  };
  return role ? labels[role.toLowerCase()] || role : "Comunidade";
}

function requestLabel(value?: string | null) {
  const labels: Record<string, string> = {
    module: "Módulo",
    development: "Desenvolvimento",
    design: "Design",
    marketing: "Marketing",
    translation: "Tradução",
    documentation: "Documentação",
    research_support: "Apoio em pesquisa",
    volunteering: "Voluntariado",
    other: "Solicitação",
  };
  return value ? labels[value] || value : "Solicitação";
}

function engagementLabel(value?: string | null) {
  const labels: Record<string, string> = { remote: "Remoto", in_person: "Presencial", hybrid: "Híbrido", flexible: "Flexível" };
  return value ? labels[value] || value : "";
}

function researchLabel(value?: string | null) {
  const labels: Record<string, string> = {
    questionnaire: "Questionário",
    interview: "Entrevista",
    usability_test: "Teste de usabilidade",
    validation: "Validação",
    field_research: "Pesquisa de campo",
  };
  return value ? labels[value] || value : "Pesquisa";
}

function resourceLabel(value?: string | null) {
  const labels: Record<string, string> = {
    template: "Template",
    guide: "Guia",
    document: "Documento",
    toolkit: "Kit de ferramentas",
    code: "Código",
    link: "Link / referência",
    other: "Recurso",
  };
  return value ? labels[value] || value : "Recurso";
}

function postPresentation(post: CommunityPost) {
  if (post.subtype.announcement) return {
    icon: "campaign",
    label: post.subtype.announcement.priority === "important" ? "COMUNICADO IMPORTANTE" : "COMUNICADO",
    tone: Colors.communityPostAnnouncementAccent,
    soft: Colors.communityPostAnnouncementSoft,
    border: Colors.communityPostAnnouncementBorder,
  };
  if (post.subtype.research) return {
    icon: "science",
    label: "PESQUISA",
    tone: Colors.communityPostResearchAccent,
    soft: Colors.communityPostResearchSoft,
    border: Colors.communityPostResearchBorder,
  };
  if (post.subtype.request) return {
    icon: "volunteer-activism",
    label: requestLabel(post.subtype.request.requestType).toUpperCase(),
    tone: Colors.communityPostRequestAccent,
    soft: Colors.communityPostRequestSoft,
    border: Colors.communityPostRequestBorder,
  };
  if (post.subtype.resource) return {
    icon: "inventory-2",
    label: "RECURSO",
    tone: Colors.communityPostResourceAccent,
    soft: Colors.communityPostResourceSoft,
    border: Colors.communityPostResourceBorder,
  };
  if (post.subtype.update) return {
    icon: "trending-up",
    label: "ATUALIZAÇÃO",
    tone: Colors.communityPostUpdateAccent,
    soft: Colors.communityPostUpdateSoft,
    border: Colors.communityPostUpdateBorder,
  };
  if (post.subtype.question) return {
    icon: "help-outline",
    label: "PERGUNTA",
    tone: Colors.communityPostQuestionAccent,
    soft: Colors.communityPostQuestionSoft,
    border: Colors.communityPostQuestionBorder,
  };
  if (post.subtype.general?.generalType === "idea") return {
    icon: "lightbulb-outline",
    label: "IDEIA",
    tone: Colors.communityPostDefaultAccent,
    soft: Colors.communityPostDefaultSoft,
    border: Colors.communityPostDefaultBorder,
  };
  if (post.subtype.general?.generalType === "experience") return {
    icon: "history-edu",
    label: "RELATO / EXPERIÊNCIA",
    tone: Colors.communityPostDefaultAccent,
    soft: Colors.communityPostDefaultSoft,
    border: Colors.communityPostDefaultBorder,
  };
  return {
    icon: "article",
    label: "PUBLICAÇÃO",
    tone: Colors.communityPostDefaultAccent,
    soft: Colors.communityPostDefaultSoft,
    border: Colors.communityPostDefaultBorder,
  };
}

function Avatar({ post, size = 44 }: { post: CommunityPost; size?: number }) {
  const url = post.author.avatarPath;
  const presentation = postPresentation(post);
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2, backgroundColor: presentation.soft }]}>
      {url ? <Image
        source={{ uri: url }}
        style={{ width: size, height: size, borderRadius: size / 2 }}
        contentFit="cover"
      /> : <Text style={[styles.avatarText, { fontSize: Math.max(10, size * 0.28), color: presentation.tone }]}>
        {post.author.initials || initials(post.author.name)}
      </Text>}
    </View>
  );
}

// Exibe publicação, autor, anexos e botões de interação.
export default function CommunityPostCard({ post, onChanged, onDeleted, onBlocked, compact = false }: Props) {
  const [current, setCurrent] = useState(post);
  const [busy, setBusy] = useState<string | null>(null);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [comments, setComments] = useState<CommunityComment[]>([]);
  const [commentsLoaded, setCommentsLoaded] = useState(false);
  const [commentDraft, setCommentDraft] = useState("");
  const [replyTo, setReplyTo] = useState<CommunityComment | null>(null);
  const [editingComment, setEditingComment] = useState<CommunityComment | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [editingPost, setEditingPost] = useState(false);
  const [reportTarget, setReportTarget] = useState<ReportTarget>(null);

  useEffect(() => setCurrent(post), [post]);

  const presentation = useMemo(() => postPresentation(current), [current]);
  const isOwner = Boolean(current.permissions?.canEdit || current.permissions?.canDelete);

  function publishChange(next: CommunityPost) {
    setCurrent(next);
    onChanged?.(next);
  }

  function openAuthorProfile() {
    if (current.author.organizationId) {
      router.push(`/community/profile/organization/${current.author.organizationId}` as never);
    } else {
      router.push(`/community/profile/user/${current.author.userId}` as never);
    }
  }

  // Atualiza a interação na tela e recupera o estado anterior se a API falhar.
  async function toggleLike() {
    if (busy) return;
    const nextLiked = !current.likedByMe;
    const previous = current;
    publishChange({ ...current, likedByMe: nextLiked, likes: Math.max(0, current.likes + (nextLiked ? 1 : -1)) });
    setBusy("like");
    try {
      publishChange(await setCommunityPostLikeApi(previous, nextLiked));
    } catch {
      publishChange(previous);
    } finally {
      setBusy(null);
    }
  }

  async function toggleSave() {
    if (busy) return;
    const nextSaved = !current.bookmarkedByMe;
    const previous = current;
    publishChange({ ...current, bookmarkedByMe: nextSaved });
    setBusy("save");
    try {
      publishChange(await setCommunityPostBookmarkApi(previous, nextSaved));
    } catch {
      publishChange(previous);
    } finally {
      setBusy(null);
    }
  }

  async function toggleFollow() {
    if (busy || isOwner) return;
    const next = !current.followingAuthor;
    const previous = current;
    publishChange({ ...current, followingAuthor: next });
    setBusy("follow");
    try {
      await setCommunityFollowApi(current.author.userId, next);
    } catch {
      publishChange(previous);
    } finally {
      setBusy(null);
    }
  }

  async function loadComments() {
    setCommentsOpen((value) => !value);
    if (commentsLoaded || commentsOpen) return;
    setBusy("comments");
    try {
      setComments(await getCommunityPostCommentsApi(current.id));
      setCommentsLoaded(true);
    } catch (cause) {
      Alert.alert("Comentários", cause instanceof Error ? cause.message : "Não foi possível carregar os comentários.");
    } finally {
      setBusy(null);
    }
  }

  async function sendComment() {
    const text = commentDraft.trim();
    if (!text || busy) return;
    setBusy("comment");
    try {
      const created = await createCommunityCommentApi(current.id, text, replyTo?.id ?? null);
      setComments((items) => [...items, created]);
      setCommentDraft("");
      setReplyTo(null);
      publishChange({ ...current, comments: current.comments + 1 });
    } catch (cause) {
      Alert.alert("Comentário", cause instanceof Error ? cause.message : "Não foi possível comentar.");
    } finally {
      setBusy(null);
    }
  }

  async function saveCommentEdit() {
    if (!editingComment || !commentDraft.trim() || busy) return;
    setBusy("comment-edit");
    try {
      const updated = await updateCommunityCommentApi(editingComment.id, commentDraft.trim());
      setComments((items) => items.map((item) => item.id === updated.id ? updated : item));
      setEditingComment(null);
      setCommentDraft("");
    } catch (cause) {
      Alert.alert("Comentário", cause instanceof Error ? cause.message : "Não foi possível editar.");
    } finally {
      setBusy(null);
    }
  }

  function confirmDeleteComment(comment: CommunityComment) {
    Alert.alert("Excluir comentário", "Deseja excluir este comentário?", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Excluir", style: "destructive", onPress: () => void (async () => {
          try {
            await deleteCommunityCommentApi(comment.id);
            setComments((items) => items.filter((item) => item.id !== comment.id && item.parentCommentId !== comment.id));
            publishChange({ ...current, comments: Math.max(0, current.comments - 1) });
          } catch (cause) {
            Alert.alert("Comentário", cause instanceof Error ? cause.message : "Não foi possível excluir.");
          }
        })()
      },
    ]);
  }

  async function share() {
    const message = [current.title, current.description, current.content, `Publicado por ${current.author.name}`].filter(Boolean).join("\n\n");
    await Share.share({ message });
  }

  async function lifecycle(action: "archive" | "restore" | "boost") {
    setMenuOpen(false);
    setBusy(action);
    try {
      const next = action === "archive" ? await archiveCommunityPostApi(current.id) : action === "restore" ? await restoreCommunityPostApi(current.id) : await boostCommunityPostApi(current.id);
      publishChange(next);
    } catch (cause) {
      Alert.alert("Publicação", cause instanceof Error ? cause.message : "Não foi possível concluir a ação.");
    } finally {
      setBusy(null);
    }
  }

  function confirmDeletePost() {
    setMenuOpen(false);
    Alert.alert("Excluir publicação", "Essa ação não pode ser desfeita.", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Excluir", style: "destructive", onPress: () => void (async () => {
          try {
            await deleteCommunityPostApi(current.id);
            onDeleted?.(current.id);
          } catch (cause) {
            Alert.alert("Publicação", cause instanceof Error ? cause.message : "Não foi possível excluir.");
          }
        })()
      },
    ]);
  }

  function confirmBlock() {
    setMenuOpen(false);
    Alert.alert("Bloquear usuário", `Você deixará de ver conteúdos de ${current.author.name}.`, [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Bloquear", style: "destructive", onPress: () => void (async () => {
          try {
            await blockCommunityUser(current.author.userId);
            onBlocked?.(current.author.userId);
          } catch (cause) {
            Alert.alert("Bloqueio", cause instanceof Error ? cause.message : "Não foi possível bloquear.");
          }
        })()
      },
    ]);
  }

  if (editingPost) {
    return (
      <CommunityPostComposer
        audienceRole="all"
        initialPost={current}
        defaultOpen
        onUpdated={(updated) => { publishChange(updated); setEditingPost(false); }}
        onClose={() => setEditingPost(false)}
      />
    );
  }

  const request = current.subtype.request;
  const research = current.subtype.research;
  const update = current.subtype.update;
  const resource = current.subtype.resource;
  const requestData = request?.data ?? {};

  return (
    <View style={[styles.card, { borderColor: presentation.border }, compact && styles.cardCompact]}>
      {current.status === "archived" ? <View style={styles.archivedBanner}>
        <MaterialIcons
          name="inventory-2"
          size={16}
          color={Colors.slate600}
        />
        <Text style={styles.archivedText}>Publicação arquivada</Text>
      </View> : null}
      {current.moderation?.state === "hidden" ? <View style={styles.hiddenBanner}>
        <MaterialIcons
          name="visibility-off"
          size={16}
          color={Colors.danger}
        />
        <Text style={styles.hiddenText}>Conteúdo oculto pela moderação{current.moderation.reason ? ` · ${current.moderation.reason}` : ""}</Text>
      </View> : null}

      <View style={styles.header}>
        <Pressable onPress={openAuthorProfile} style={styles.authorButton}>
          <Avatar post={current} />
          <View style={styles.flex}>
            <View style={styles.authorLine}>
              <Text numberOfLines={1} style={styles.authorName}>{current.author.name}</Text>
              {current.author.verified ? <MaterialIcons name="verified" size={15} color={Colors.primary700} /> : null}
            </View>
            <Text numberOfLines={1} style={styles.authorMeta}>{current.author.username ? `@${current.author.username} · ` : ""}{roleLabel(current.author.role)} · {timeAgo(current.publishedAt)}</Text>
          </View>
        </Pressable>
        {!isOwner ? (
          <Pressable
            disabled={busy === "follow"}
            onPress={() => void toggleFollow()}
            style={[styles.followButton, current.followingAuthor && styles.followButtonActive]}
          >
            <Text style={[styles.followText, current.followingAuthor && styles.followTextActive]}>{current.followingAuthor ? "Seguindo" : "Seguir"}</Text>
          </Pressable>
        ) : null}
        <Pressable onPress={() => setMenuOpen(true)} style={styles.iconButton}>
          <MaterialIcons
            name="more-vert"
            size={21}
            color={Colors.slate600}
          />
        </Pressable>
      </View>

      <View style={styles.badgeRow}>
        <View style={[styles.badge, { backgroundColor: presentation.soft, borderColor: presentation.border }]}>
          <MaterialIcons name={presentation.icon} size={14} color={presentation.tone} />
          <Text style={[styles.badgeText, { color: presentation.tone }]}>{presentation.label}</Text>
        </View>
        {current.area ? <Text style={styles.area}>{current.area}</Text> : null}
        {current.boostCount > 0 ? <Text style={styles.boost}>Impulsionado {current.boostCount}x</Text> : null}
      </View>

      {current.title ? <Text style={styles.title}>{current.title}</Text> : null}
      {current.description ? <Text style={styles.summary}>{current.description}</Text> : null}
      {current.content && current.content !== current.description ? <Text style={styles.content}>{current.content}</Text> : null}

      {current.subtype.announcement ? (
        <View style={[styles.detailPanel, { borderColor: presentation.border, backgroundColor: presentation.soft }]}>
          <MaterialIcons name={current.subtype.announcement.priority === "important" ? "priority-high" : "campaign"} size={18} color={presentation.tone} />
          <Text style={styles.detailText}>
            {current.subtype.announcement.priority === "important" ? "Comunicado importante" : "Comunicado da comunidade"}
          </Text>
        </View>
      ) : null}

      {request ? (
        <View style={[styles.detailPanelColumn, { borderColor: presentation.border, backgroundColor: presentation.soft }]}>
          <View style={styles.detailHeader}>
            <MaterialIcons
              name="volunteer-activism"
              size={18}
              color={presentation.tone}
            />
            <Text style={styles.detailTitle}>
              {requestLabel(request.requestType)}
            </Text>
          </View>
          <View style={styles.detailGrid}>
            {request.deadline ? <View style={styles.detailItem}>
              <Text style={styles.detailLabel}>Prazo</Text>
              <Text style={styles.detailValue}>
                {dateLabel(request.deadline)}
              </Text>
            </View> : null}
            {request.peopleNeeded ? <View style={styles.detailItem}>
              <Text style={styles.detailLabel}>Pessoas</Text>
              <Text style={styles.detailValue}>
                {request.peopleNeeded}
              </Text>
            </View> : null}
            {request.engagementMode ? <View style={styles.detailItem}>
              <Text style={styles.detailLabel}>Formato</Text>
              <Text style={styles.detailValue}>
                {engagementLabel(request.engagementMode)}
              </Text>
            </View> : null}
          </View>
          {request.skills.length ? <View style={styles.tagRow}>
            {request.skills.map((skill) => <View key={skill} style={[styles.tag, { backgroundColor: presentation.soft, borderColor: presentation.border }]}>
              <Text style={[styles.tagText, { color: presentation.tone }]}>
                {skill}
              </Text>
            </View>)}
          </View> : null}
          {Object.entries(requestData).filter(([key, value]) => !["requestType", "deadline", "engagementMode", "peopleNeeded", "skills"].includes(key) && value && (typeof value === "string" || Array.isArray(value))).slice(0, 5).map(([key, value]) => (
            <View key={key} style={styles.requestExtra}>
              <Text style={styles.detailLabel}>
                {key.replace(/([A-Z])/g, " $1")}
              </Text>
              <Text style={styles.detailValue}>
                {Array.isArray(value) ? value.join(", ") : String(value)}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      {update ? (
        <View style={[styles.detailPanelColumn, { borderColor: presentation.border, backgroundColor: presentation.soft }]}>
          <View style={styles.detailHeader}>
            <MaterialIcons
              name="trending-up"
              size={18}
              color={presentation.tone}
            />
            <Text style={styles.detailTitle}>
              {update.entityLabel || "Atualização"}
            </Text>
          </View>
          {update.version ? <Text style={styles.metaText}>Versão {update.version}</Text> : null}
          {typeof update.progress === "number" ? <>
            <View style={styles.progressLabels}>
              <Text style={styles.detailLabel}>Progresso</Text>
              <Text style={styles.detailValue}>{update.progress}%</Text>
            </View>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${Math.max(0, Math.min(100, update.progress))}%`, backgroundColor: presentation.tone }]} />
            </View>
          </> : null}
          {update.milestones.length ? <Text style={styles.metaText}>{update.completedMilestones ?? 0}/{update.milestones.length} etapas concluídas · {update.milestones.join(" · ")}</Text> : null}
          {update.referenceUrl ? <Pressable onPress={() => void Linking.openURL(update.referenceUrl!)} style={styles.inlineLink}>
            <Text style={[styles.inlineLinkText, { color: presentation.tone }]}>Abrir referência</Text>
            <MaterialIcons
              name="open-in-new"
              size={15}
              color={presentation.tone}
            />
          </Pressable> : null}
        </View>
      ) : null}

      {resource ? (
        <Pressable
          disabled={!resource.resourceUrl}
          onPress={() => resource.resourceUrl ? void Linking.openURL(resource.resourceUrl) : undefined}
          style={[styles.resourcePanel, { borderColor: presentation.border, backgroundColor: presentation.soft }]}
        >
          <View style={[styles.resourceIcon, { backgroundColor: Colors.white }]}>
            <MaterialIcons
              name="folder-open"
              size={22}
              color={presentation.tone}
            />
          </View>
          <View style={styles.flex}>
            <Text style={styles.detailTitle}>
              {resourceLabel(resource.resourceType)}
            </Text>
            <Text style={styles.metaText}>
              {[resource.version && `v${resource.version}`, resource.license].filter(Boolean).join(" · ") || "Recurso compartilhado"}
            </Text>
          </View>
          {resource.resourceUrl ? <MaterialIcons name="open-in-new" size={19} color={presentation.tone} /> : null}
        </Pressable>
      ) : null}

      {research ? (
        <View style={[styles.detailPanelColumn, { borderColor: presentation.border, backgroundColor: presentation.soft }]}>
          <View style={styles.detailHeader}>
            <MaterialIcons
              name="science"
              size={18}
              color={presentation.tone}
            />
            <Text style={styles.detailTitle}>
              {researchLabel(research.researchType)}
            </Text>
          </View>
          <Text style={styles.metaText}>
            {[research.estimatedMinutes ? `${research.estimatedMinutes} min` : null, research.participationMode === "internal" ? "Na CONG" : research.participationMode === "external" ? "Link externo" : null, research.deadline ? `até ${dateLabel(research.deadline)}` : null].filter(Boolean).join(" · ")}
          </Text>
          {research.criteria ? <Text style={styles.detailText}>{research.criteria}</Text> : null}
          {research.responseUrl ? <Pressable onPress={() => void Linking.openURL(research.responseUrl!)} style={styles.inlineLink}>
            <Text style={[styles.inlineLinkText, { color: presentation.tone }]}>Abrir pesquisa externa</Text>
            <MaterialIcons
              name="open-in-new"
              size={15}
              color={presentation.tone}
            />
          </Pressable> : null}
        </View>
      ) : null}

      {research?.participationMode === "internal" ? <CommunitySurveyPanel post={current} onPostUpdated={onChanged} /> : null}

      {current.media.length ? (
        <View style={styles.mediaGrid}>
          {current.media.map((item) => item.mimeType.startsWith("image/") && item.url ? (
            <Pressable
              key={item.id}
              onPress={() => void Linking.openURL(item.url!)}
              style={styles.imageMedia}
            >
              <Image
                source={{ uri: item.url }}
                style={styles.image}
                contentFit="cover"
              />
            </Pressable>
          ) : (
            <Pressable key={item.id} disabled={!item.url} onPress={() => item.url ? void Linking.openURL(item.url) : undefined} style={styles.fileMedia}>
              <MaterialIcons name="picture-as-pdf" size={22} color={Colors.danger} />
              <View style={styles.flex}>
                <Text numberOfLines={1} style={styles.fileName}>
                  {item.name}
                </Text>
                <Text style={styles.metaText}>{Math.max(1, Math.round(item.sizeBytes / 1024))} KB</Text>
              </View>
              {item.url ? <MaterialIcons name="open-in-new" size={17} color={Colors.primary700} /> : null}
            </Pressable>
          ))}
        </View>
      ) : null}

      {current.linkPreview?.url ? (
        <Pressable onPress={() => void Linking.openURL(current.linkPreview!.url)} style={styles.linkPreview}>
          <View style={styles.linkIcon}><MaterialIcons name="language" size={21} color={Colors.primary700} /></View>
          <View style={styles.flex}>
            <Text numberOfLines={1} style={styles.linkTitle}>
              {current.linkPreview.title || current.linkPreview.hostname}
            </Text>
            <Text numberOfLines={2} style={styles.linkDescription}>
              {current.linkPreview.description || current.linkPreview.url}
            </Text>
            <Text style={styles.metaText}>
              {current.linkPreview.hostname}
            </Text>
          </View>
          <MaterialIcons name="open-in-new" size={18} color={Colors.slate500} />
        </Pressable>
      ) : null}

      {current.tags.length ? <View style={styles.tagRow}>
        {current.tags.slice(0, 12).map((tag) => <View key={tag} style={[styles.tag, { backgroundColor: presentation.soft, borderColor: presentation.border }]}>
          <Text style={[styles.tagText, { color: presentation.tone }]}>#{tag.replace(/^#/, "")}</Text>
        </View>)}
      </View> : null}

      <View style={styles.engagementMeta}>
        <Text style={styles.engagementMetaText}>{current.likes} {current.likes === 1 ? "apoio" : "apoios"}</Text>
        <Pressable onPress={() => void loadComments()}>
          <Text style={styles.engagementMetaText}>
            {current.comments}
            {current.comments === 1 ? "comentário" : "comentários"}
          </Text>
        </Pressable>
      </View>

      <View style={styles.actions}>
        <Pressable
          disabled={busy === "like"}
          onPress={() => void toggleLike()}
          style={styles.action}
        >
          <MaterialIcons
            name={current.likedByMe ? "favorite" : "favorite-border"}
            size={20}
            color={current.likedByMe ? Colors.pink500 : Colors.slate600}
          />
          <Text style={[styles.actionText, current.likedByMe && { color: Colors.pink500 }]}>
            {current.likedByMe ? "Apoiou" : "Apoiar"}
          </Text>
        </Pressable>
        <Pressable onPress={() => void loadComments()} style={styles.action}>
          <MaterialIcons
            name="chat-bubble-outline"
            size={19}
            color={Colors.slate600}
          />
          <Text style={styles.actionText}>Comentar</Text>
        </Pressable>
        <Pressable
          disabled={busy === "save"}
          onPress={() => void toggleSave()}
          style={styles.action}
        >
          <MaterialIcons
            name={current.bookmarkedByMe ? "bookmark" : "bookmark-border"}
            size={20}
            color={current.bookmarkedByMe ? Colors.primary700 : Colors.slate600}
          />
          <Text style={styles.actionText}>Salvar</Text>
        </Pressable>
        <Pressable onPress={() => void share()} style={styles.action}>
          <MaterialIcons
            name="share"
            size={19}
            color={Colors.slate600}
          />
          <Text style={styles.actionText}>Compartilhar</Text>
        </Pressable>
      </View>

      {commentsOpen ? (
        <View style={styles.commentsPanel}>
          {busy === "comments" ? <ActivityIndicator color={Colors.primary700} /> : null}
          {comments.map((comment) => (
            <View key={comment.id} style={[styles.commentRow, comment.parentCommentId && styles.replyRow]}>
              <View style={styles.commentAvatar}><Text style={styles.commentAvatarText}>{initials(comment.author.name)}</Text></View>
              <View style={styles.commentBody}>
                <Pressable onPress={() => router.push(`/community/profile/user/${comment.author.id}` as never)}>
                  <Text style={styles.commentAuthor}>
                    {comment.author.name}
                  </Text>
                </Pressable>
                <Text style={styles.commentText}>{comment.content}</Text>
                <View style={styles.commentActions}>
                  <Text style={styles.commentTime}>{timeAgo(comment.createdAt)}</Text>
                  <Pressable onPress={() => { setReplyTo(comment); setEditingComment(null); setCommentDraft(""); }}>
                    <Text style={styles.commentActionText}>Responder</Text>
                  </Pressable>
                  {comment.permissions?.canEdit ? <Pressable onPress={() => { setEditingComment(comment); setReplyTo(null); setCommentDraft(comment.content); }}>
                    <Text style={styles.commentActionText}>Editar</Text>
                  </Pressable> : null}
                  {comment.permissions?.canDelete ? <Pressable onPress={() => confirmDeleteComment(comment)}>
                    <Text style={[styles.commentActionText, { color: Colors.danger }]}>Excluir</Text>
                  </Pressable> : <Pressable onPress={() => setReportTarget({ type: "comment", id: comment.id })}>
                    <Text style={styles.commentActionText}>Denunciar</Text>
                  </Pressable>}
                </View>
              </View>
            </View>
          ))}
          {commentsLoaded && !comments.length ? <Text style={styles.emptyComments}>Ainda não há comentários. Inicie a conversa.</Text> : null}
          {replyTo ? <View style={styles.replying}>
            <Text style={styles.replyingText}>Respondendo a {replyTo.author.name}</Text>
            <Pressable onPress={() => setReplyTo(null)}>
              <MaterialIcons
                name="close"
                size={17}
                color={Colors.slate500}
              />
            </Pressable>
          </View> : null}
          {editingComment ? <View style={styles.replying}>
            <Text style={styles.replyingText}>Editando comentário</Text>
            <Pressable onPress={() => { setEditingComment(null); setCommentDraft(""); }}>
              <MaterialIcons
                name="close"
                size={17}
                color={Colors.slate500}
              />
            </Pressable>
          </View> : null}
          <View style={styles.commentComposer}>
            <TextInput
              value={commentDraft}
              onChangeText={setCommentDraft}
              multiline
              maxLength={2000}
              placeholder={replyTo ? "Escreva sua resposta..." : "Escreva um comentário..."}
              placeholderTextColor={Colors.slate400}
              style={styles.commentInput}
            />
            <Pressable
              disabled={!commentDraft.trim() || Boolean(busy)}
              onPress={() => editingComment ? void saveCommentEdit() : void sendComment()}
              style={styles.sendButton}
            >
              <MaterialIcons
                name={editingComment ? "check" : "send"}
                size={18}
                color={Colors.navy900}
              />
            </Pressable>
          </View>
        </View>
      ) : null}

      <Modal visible={menuOpen} transparent animationType="fade" onRequestClose={() => setMenuOpen(false)}>
        <Pressable style={styles.menuBackdrop} onPress={() => setMenuOpen(false)}>
          <View style={styles.menu}>
            {isOwner ? (
              <>
                {current.status !== "archived" ? <Pressable onPress={() => { setMenuOpen(false); setEditingPost(true); }} style={styles.menuItem}>
                  <MaterialIcons
                    name="edit"
                    size={19}
                    color={Colors.slate700}
                  />
                  <Text style={styles.menuItemText}>Editar publicação</Text>
                </Pressable> : null}
                {current.status !== "archived" ? <Pressable onPress={() => void lifecycle("boost")} style={styles.menuItem}>
                  <MaterialIcons
                    name="trending-up"
                    size={19}
                    color={Colors.slate700}
                  />
                  <Text style={styles.menuItemText}>Impulsionar</Text>
                </Pressable> : null}
                {current.status === "archived" ? <Pressable onPress={() => void lifecycle("restore")} style={styles.menuItem}>
                  <MaterialIcons
                    name="restore"
                    size={19}
                    color={Colors.slate700}
                  />
                  <Text style={styles.menuItemText}>Restaurar</Text>
                </Pressable> : <Pressable onPress={() => void lifecycle("archive")} style={styles.menuItem}>
                  <MaterialIcons
                    name="archive"
                    size={19}
                    color={Colors.slate700}
                  />
                  <Text style={styles.menuItemText}>Arquivar</Text>
                </Pressable>}
                <Pressable onPress={confirmDeletePost} style={styles.menuItem}>
                  <MaterialIcons
                    name="delete-outline"
                    size={19}
                    color={Colors.danger}
                  />
                  <Text style={[styles.menuItemText, { color: Colors.danger }]}>Excluir</Text>
                </Pressable>
              </>
            ) : (
              <>
                <Pressable onPress={() => { setMenuOpen(false); setReportTarget({ type: "post", id: current.id }); }} style={styles.menuItem}>
                  <MaterialIcons
                    name="flag"
                    size={19}
                    color={Colors.slate700}
                  />
                  <Text style={styles.menuItemText}>Denunciar publicação</Text>
                </Pressable>
                <Pressable onPress={confirmBlock} style={styles.menuItem}>
                  <MaterialIcons
                    name="block"
                    size={19}
                    color={Colors.danger}
                  />
                  <Text style={[styles.menuItemText, { color: Colors.danger }]}>Bloquear {current.author.name}</Text>
                </Pressable>
              </>
            )}
          </View>
        </Pressable>
      </Modal>

      {reportTarget ? <CommunityReportModal
        visible
        targetType={reportTarget.type}
        targetId={reportTarget.id}
        onClose={() => setReportTarget(null)}
      /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 11,
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.slate200,
    backgroundColor: Colors.white,
  },
  cardCompact: {
    borderRadius: 16,
    padding: 13,
  },
  flex: {
    flex: 1,
    minWidth: 0,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  authorButton: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  avatar: {
    backgroundColor: Colors.primary50,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontFamily: Fonts.bodyBold,
    color: Colors.primary700,
  },
  authorLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  authorName: {
    maxWidth: "88%",
    fontFamily: Fonts.bodyBold,
    fontSize: 13,
    color: Colors.ink,
  },
  authorMeta: {
    marginTop: 2,
    fontFamily: Fonts.body,
    fontSize: 9,
    color: Colors.muted,
  },
  followButton: {
    minHeight: 32,
    paddingHorizontal: 10,
    justifyContent: "center",
    borderRadius: 10,
    backgroundColor: Colors.primary700,
  },
  followButtonActive: {
    borderWidth: 1,
    borderColor: Colors.primary200,
    backgroundColor: Colors.primary50,
  },
  followText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 9,
    color: Colors.white,
  },
  followTextActive: {
    color: Colors.primary700,
  },
  iconButton: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.appSurfaceSubtle,
  },
  badgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 7,
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  badgeText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 8,
    letterSpacing: 0.6,
  },
  area: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 9,
    color: Colors.slate500,
    textTransform: "capitalize",
  },
  boost: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 9,
    color: Colors.teal700,
  },
  title: {
    fontFamily: Fonts.bodyExtraBold,
    fontSize: 18,
    lineHeight: 24,
    color: Colors.ink,
  },
  summary: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12,
    lineHeight: 18,
    color: Colors.slate700,
  },
  content: {
    fontFamily: Fonts.body,
    fontSize: 12,
    lineHeight: 19,
    color: Colors.slate600,
  },
  detailPanel: {
    minHeight: 46,
    padding: 11,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: Colors.slate200,
    backgroundColor: Colors.appSurfaceSubtle,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  importantPanel: {
    borderColor: Colors.accent200,
    backgroundColor: Colors.accent50,
  },
  detailPanelColumn: {
    gap: 8,
    padding: 11,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: Colors.slate200,
    backgroundColor: Colors.appSurfaceSubtle,
  },
  detailHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  detailTitle: {
    fontFamily: Fonts.bodyBold,
    fontSize: 12,
    color: Colors.ink,
  },
  detailText: {
    fontFamily: Fonts.body,
    fontSize: 11,
    lineHeight: 16,
    color: Colors.slate600,
  },
  detailGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  detailItem: {
    minWidth: 86,
    flexGrow: 1,
    padding: 8,
    borderRadius: 10,
    backgroundColor: Colors.white,
  },
  detailLabel: {
    fontFamily: Fonts.bodyBold,
    fontSize: 8,
    letterSpacing: 0.5,
    textTransform: "uppercase",
    color: Colors.slate500,
  },
  detailValue: {
    marginTop: 2,
    fontFamily: Fonts.bodySemiBold,
    fontSize: 10,
    lineHeight: 15,
    color: Colors.ink,
  },
  requestExtra: {
    gap: 2,
  },
  metaText: {
    fontFamily: Fonts.body,
    fontSize: 9,
    lineHeight: 14,
    color: Colors.muted,
  },
  tagRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  tag: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Colors.primary100,
    backgroundColor: Colors.primary50,
  },
  tagText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 9,
    color: Colors.primary700,
  },
  progressLabels: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 10,
  },
  progressTrack: {
    height: 8,
    borderRadius: 999,
    backgroundColor: Colors.slate100,
    overflow: "hidden",
  },
  progressFill: {
    height: 8,
    borderRadius: 999,
    backgroundColor: Colors.secondary600,
  },
  inlineLink: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  inlineLinkText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 10,
    color: Colors.primary700,
  },
  resourcePanel: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    padding: 11,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: Colors.slate200,
    backgroundColor: Colors.appSurfaceSubtle,
  },
  resourceIcon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.primary50,
  },
  mediaGrid: {
    gap: 8,
  },
  imageMedia: {
    width: "100%",
    height: 210,
    borderRadius: 14,
    overflow: "hidden",
    backgroundColor: Colors.slate100,
  },
  image: {
    width: "100%",
    height: "100%",
  },
  fileMedia: {
    minHeight: 54,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.slate200,
    backgroundColor: Colors.appSurfaceSubtle,
  },
  fileName: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 10,
    color: Colors.ink,
  },
  linkPreview: {
    minHeight: 68,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    padding: 10,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: Colors.slate200,
    backgroundColor: Colors.appSurfaceSubtle,
  },
  linkIcon: {
    width: 40,
    height: 40,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.primary50,
  },
  linkTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 11,
    color: Colors.ink,
  },
  linkDescription: {
    marginTop: 2,
    fontFamily: Fonts.body,
    fontSize: 9,
    lineHeight: 14,
    color: Colors.muted,
  },
  engagementMeta: {
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: Colors.slate100,
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 10,
  },
  engagementMetaText: {
    fontFamily: Fonts.body,
    fontSize: 10,
    color: Colors.muted,
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 5,
  },
  action: {
    minHeight: 36,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    flexShrink: 1,
  },
  actionText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 9,
    color: Colors.slate600,
  },
  commentsPanel: {
    gap: 9,
    paddingTop: 9,
    borderTopWidth: 1,
    borderTopColor: Colors.slate100,
  },
  commentRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  replyRow: {
    marginLeft: 28,
  },
  commentAvatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.primary50,
  },
  commentAvatarText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 8,
    color: Colors.primary700,
  },
  commentBody: {
    flex: 1,
    gap: 2,
    padding: 8,
    borderRadius: 11,
    backgroundColor: Colors.appSurfaceSubtle,
  },
  commentAuthor: {
    fontFamily: Fonts.bodyBold,
    fontSize: 10,
    color: Colors.ink,
  },
  commentText: {
    fontFamily: Fonts.body,
    fontSize: 10,
    lineHeight: 15,
    color: Colors.slate700,
  },
  commentActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 9,
    marginTop: 3,
  },
  commentTime: {
    fontFamily: Fonts.body,
    fontSize: 8,
    color: Colors.muted,
  },
  commentActionText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 8,
    color: Colors.primary700,
  },
  emptyComments: {
    fontFamily: Fonts.body,
    fontSize: 10,
    color: Colors.muted,
  },
  replying: {
    minHeight: 30,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    paddingHorizontal: 9,
    borderRadius: 9,
    backgroundColor: Colors.primary50,
  },
  replyingText: {
    flex: 1,
    fontFamily: Fonts.bodySemiBold,
    fontSize: 9,
    color: Colors.primary700,
  },
  commentComposer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
  },
  commentInput: {
    flex: 1,
    minHeight: 42,
    maxHeight: 110,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.slate200,
    backgroundColor: Colors.white,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontFamily: Fonts.body,
    fontSize: 11,
    color: Colors.ink,
  },
  sendButton: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.accent,
  },
  menuBackdrop: {
    flex: 1,
    justifyContent: "center",
    padding: 26,
    backgroundColor: "rgba(9, 28, 48, 0.35)",
  },
  menu: {
    alignSelf: "flex-end",
    width: "86%",
    maxWidth: 340,
    borderRadius: 18,
    padding: 8,
    backgroundColor: Colors.white,
  },
  menuItem: {
    minHeight: 48,
    borderRadius: 11,
    paddingHorizontal: 11,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  menuItemText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 11,
    color: Colors.slate700,
  },
  archivedBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    padding: 8,
    borderRadius: 10,
    backgroundColor: Colors.slate100,
  },
  archivedText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 9,
    color: Colors.slate600,
  },
  hiddenBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    padding: 8,
    borderRadius: 10,
    backgroundColor: Colors.dangerSoft,
  },
  hiddenText: {
    flex: 1,
    fontFamily: Fonts.bodySemiBold,
    fontSize: 9,
    color: Colors.danger,
  },
});
