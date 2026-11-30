// Consultas e alterações da comunidade feitas pela API do CONG.
import { apiRequest } from "./api";
import type {
  CommunityArea,
  CommunityComment,
  CommunityLinkPreview,
  CommunityMedia,
  CommunityMention,
  CommunityPost,
  CommunityTargetRole,
  CreateCommunityPostInput,
} from "./communityService";

export type CommunityFeedFilter =
  | "all"
  | "following"
  | "projects"
  | "opportunities"
  | "discussions"
  | "mine"
  | "saved"
  | "archived";

export type CommunityFeedSort =
  | "recommended"
  | "recent"
  | "supported"
  | "discussed";

export interface CommunityPostsPage {
  posts: CommunityPost[];
  hasMore: boolean;
}

export type CommunitySearchResultType =
  | "post"
  | "user"
  | "organization"
  | "event";

export interface CommunitySearchResult {
  type: CommunitySearchResultType;
  id: string;
  title: string;
  subtitle: string | null;
  avatarUrl: string | null;
  meta: string | null;
}

export interface CommunitySearchPayload {
  query: string;
  results: CommunitySearchResult[];
}

export interface CommunityDiscoveryStats {
  members: number;
  posts: number;
  openRequests: number;
  researchPosts: number;
}

export interface CommunityDiscovery {
  stats: CommunityDiscoveryStats;
  peopleToFollow: Array<{
    userId: string;
    displayName: string;
    username: string | null;
    avatarUrl: string | null;
    collaborationRole: string | null;
    postCount: number;
  }>;
  trendingTopics: Array<{ label: string; postCount: number }>;
  permissions: { canModerate: boolean; canManageUsers?: boolean };
}

export interface CommunityModerationReport {
  id: string;
  targetType: CommunityReportTargetType;
  targetId: string;
  reason: CommunityReportReason;
  details: string;
  status: "pending" | "reviewed" | "actioned" | "dismissed";
  createdAt: string;
  reporter: { id: string; displayName: string; username: string | null };
  target: {
    label: string;
    excerpt: string | null;
    authorUserId: string | null;
  };
}

export type CommunityModerationStatus =
  | "pending"
  | "reviewed"
  | "actioned"
  | "dismissed"
  | "all";

export type CommunityModerationAction =
  | "review"
  | "dismiss"
  | "hide_content"
  | "restore_content";

export type CommunityReportReason =
  | "spam"
  | "harassment"
  | "hate"
  | "misinformation"
  | "privacy"
  | "scam"
  | "other";

export type CommunityReportTargetType = "post" | "comment" | "user";

export interface CommunityModerationUser {
  id: string;
  displayName: string;
  username: string | null;
  active: boolean;
  platformRole: string | null;
  platformRoleName: string | null;
  reportCount: number;
  createdAt: string;
}

export type CommunityUserModerationAction =
  | "ban"
  | "unban"
  | "grant_moderator"
  | "revoke_moderator";


export type CommunitySurveyQuestionType =
  | "short_text"
  | "long_text"
  | "single_choice"
  | "multiple_choice"
  | "scale";

export interface CommunitySurveyQuestion {
  id: string;
  type: CommunitySurveyQuestionType;
  prompt: string;
  required: boolean;
  scaleMin: number | null;
  scaleMax: number | null;
  options: Array<{ id: string; label: string }>;
}

export interface CommunitySurvey {
  id: string;
  postId: string;
  status: "open" | "closed";
  anonymous: boolean;
  resultsPostId: string | null;
  alreadyResponded: boolean;
  responseCount: number;
  questions: CommunitySurveyQuestion[];
}

export type CommunitySurveyAnswerInput =
  | { questionId: string; textValue: string }
  | { questionId: string; numericValue: number }
  | { questionId: string; optionIds: string[] };

export interface CommunitySurveyResultsQuestion {
  id: string;
  prompt: string;
  type: CommunitySurveyQuestionType;
  answeredCount: number;
  textAnswers: string[];
  average: number | null;
  options: Array<{
    id: string;
    label: string;
    count: number;
    percentage: number;
  }>;
}

export interface CommunitySurveyResults {
  surveyId: string;
  postId: string;
  status: "open" | "closed";
  anonymous: boolean;
  resultsPostId: string | null;
  responseCount: number;
  questions: CommunitySurveyResultsQuestion[];
}

export type CommunityEventScope = "upcoming" | "past" | "mine";

export interface CommunityApiEvent {
  id: string;
  title: string;
  description: string;
  status: "published" | "cancelled";
  startsAt: string;
  endsAt: string | null;
  mode: "online" | "in_person" | "hybrid";
  location: string | null;
  meetingUrl: string | null;
  capacity: number | null;
  participantCount: number;
  joinedByMe: boolean;
  canManage: boolean;
  organizer: {
    userId: string;
    displayName: string;
    username: string | null;
    avatarUrl: string | null;
  };
}

export interface CreateCommunityEventInput {
  title: string;
  description: string;
  startsAt: string;
  endsAt?: string | null;
  mode: CommunityApiEvent["mode"];
  location?: string | null;
  meetingUrl?: string | null;
  capacity?: number | null;
}

interface ApiCommunityPost {
  id: string;
  area: CommunityArea;
  kind: string;
  title: string;
  summary: string;
  content: string;
  targetRoles: CommunityTargetRole[];
  status: "published" | "archived";
  publishedAt: string;
  createdAt: string;
  updatedAt: string;
  boostedAt: string | null;
  boostCount: number;
  details: Record<string, unknown>;
  tags?: string[];
  media?: CommunityMedia[];
  mentions?: CommunityMention[];
  linkPreview?: CommunityLinkPreview | null;
  engagement: {
    likeCount: number;
    commentCount: number;
    likedByMe: boolean;
    savedByMe: boolean;
  };
  permissions: {
    canEdit: boolean;
    canDelete: boolean;
  };
  moderation?: {
    state: "visible" | "hidden";
    reason: string | null;
    moderatedAt: string | null;
    moderatorDisplayName: string | null;
  } | null;
  author: {
    userId: string;
    displayName: string;
    username: string | null;
    avatarUrl: string | null;
    followedByMe: boolean;
    collaborationProfile: { id: string; role: string } | null;
    organization: {
      id: string;
      name: string;
      organizationType: "ngo" | "company";
    } | null;
  };
}

interface ApiCommunityComment {
  id: string;
  postId: string;
  parentCommentId: string | null;
  content: string;
  createdAt: string;
  updatedAt: string;
  permissions: { canEdit: boolean; canDelete: boolean };
  author: {
    userId: string;
    displayName: string;
    username: string | null;
    avatarUrl: string | null;
  };
}

function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "CO";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
}

function stringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

// Converte a resposta da API para o formato usado nas telas.
export function mapApiCommunityPost(post: ApiCommunityPost): CommunityPost {
  const details = post.details ?? {};
  const subtype: CommunityPost["subtype"] = {};

  if (post.kind === "announcement") {
    subtype.announcement = { priority: typeof details.priority === "string" ? details.priority : null };
  }
  if (post.kind === "general") {
    subtype.general = {
      generalType: typeof details.generalType === "string" ? details.generalType : null,
      tags: stringArray(details.tags),
    };
  }
  if (post.kind === "question") {
    subtype.question = {
      topic: typeof details.topic === "string" ? details.topic : null,
      resolved: details.resolved === true,
    };
  }
  if (post.kind === "request") {
    subtype.request = {
      requestType: typeof details.requestType === "string" ? details.requestType : null,
      deadline: typeof details.deadline === "string" ? details.deadline : null,
      engagementMode: typeof details.engagementMode === "string" ? details.engagementMode : null,
      peopleNeeded: typeof details.peopleNeeded === "number" ? details.peopleNeeded : null,
      skills: stringArray(details.skills),
      data: details,
    };
  }
  if (post.kind === "research") {
    subtype.research = {
      researchType: typeof details.researchType === "string" ? details.researchType : null,
      estimatedMinutes: typeof details.estimatedMinutes === "number" ? details.estimatedMinutes : null,
      deadline: typeof details.deadline === "string" ? details.deadline : null,
      responseUrl: typeof details.responseUrl === "string" ? details.responseUrl : null,
      criteria: typeof details.criteria === "string" ? details.criteria : null,
      participationMode: typeof details.participationMode === "string" ? details.participationMode : null,
      phase: typeof details.phase === "string" ? details.phase : null,
      survey:
        details.survey && typeof details.survey === "object"
          ? (details.survey as CommunityPost["subtype"]["research"] extends infer R
            ? R extends { survey?: infer S }
            ? S
            : never
            : never)
          : null,
      resultsSnapshot: details.resultsSnapshot,
    };
  }
  if (post.kind === "resource") {
    subtype.resource = {
      resourceType: typeof details.resourceType === "string" ? details.resourceType : null,
      resourceUrl: typeof details.resourceUrl === "string" ? details.resourceUrl : null,
      version: typeof details.version === "string" ? details.version : null,
      license: typeof details.license === "string" ? details.license : null,
      tags: stringArray(details.tags),
    };
  }
  if (post.kind === "update") {
    subtype.update = {
      entityType: typeof details.entityType === "string" ? details.entityType : null,
      entityLabel: typeof details.entityLabel === "string" ? details.entityLabel : null,
      version: typeof details.version === "string" ? details.version : null,
      progress: typeof details.progress === "number" ? details.progress : null,
      referenceUrl: typeof details.referenceUrl === "string" ? details.referenceUrl : null,
      milestones: stringArray(details.milestones),
      completedMilestones:
        typeof details.completedMilestones === "number" ? details.completedMilestones : null,
    };
  }

  const authorName = post.author.organization?.name ?? post.author.displayName;

  return {
    id: post.id,
    author: {
      userId: post.author.userId,
      collaborationProfileId: post.author.collaborationProfile?.id ?? null,
      organizationId: post.author.organization?.id ?? null,
      name: authorName,
      username: post.author.username,
      avatarPath: post.author.avatarUrl,
      role: post.author.organization ? "organization" : post.author.collaborationProfile?.role ?? null,
      initials: initials(authorName),
      verified: Boolean(post.author.organization),
    },
    area: post.area,
    postType: post.kind,
    title: post.title,
    description: post.summary,
    summary: post.summary,
    content: post.content,
    status: post.status,
    publishedAt: post.publishedAt,
    createdAt: post.createdAt,
    updatedAt: post.updatedAt,
    boostedAt: post.boostedAt,
    targetRoles: post.targetRoles,
    tags: post.tags ?? [],
    boostCount: post.boostCount,
    likes: post.engagement.likeCount,
    comments: post.engagement.commentCount,
    likedByMe: post.engagement.likedByMe,
    bookmarkedByMe: post.engagement.savedByMe,
    followingAuthor: post.author.followedByMe,
    permissions: post.permissions,
    moderation: post.moderation ?? null,
    media: (post.media ?? []).map((item) => ({
      id: item.id,
      name: item.name,
      mimeType: item.mimeType,
      sizeBytes: item.sizeBytes,
      url: item.url,
    })),
    mentions: post.mentions ?? [],
    linkPreview: post.linkPreview ?? null,
    subtype,
  };
}

function mapApiComment(comment: ApiCommunityComment): CommunityComment {
  return {
    id: comment.id,
    postId: comment.postId,
    parentCommentId: comment.parentCommentId,
    content: comment.content,
    createdAt: comment.createdAt,
    updatedAt: comment.updatedAt,
    permissions: comment.permissions,
    author: {
      id: comment.author.userId,
      name: comment.author.displayName,
      username: comment.author.username,
      avatarPath: comment.author.avatarUrl,
    },
  };
}

function queryString(values: Record<string, string | number | undefined | null>) {
  return Object.entries(values)
    .filter(([, value]) => value !== undefined && value !== null && value !== "")
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join("&");
}

// Busca estatísticas e recomendações da comunidade.
/** GET /api/community/discovery. Retorna estatísticas e sugestões exibidas na comunidade. */
export async function getCommunityDiscoveryApi(): Promise<CommunityDiscovery> {
  return apiRequest<CommunityDiscovery>("/api/community/discovery");
}

export async function getCommunityDiscoveryStatsApi(): Promise<CommunityDiscoveryStats> {
  const response = await getCommunityDiscoveryApi();
  return response.stats;
}

export async function getCommunityUnreadNotificationCountApi(): Promise<number> {
  const response = await apiRequest<{ unreadCount: number }>(
    "/api/community/notifications",
  );
  return Number.isFinite(response.unreadCount) ? response.unreadCount : 0;
}

// Busca as publicações com filtros e paginação.
/** GET /api/community/posts. Recebe filtro, ordenação, tag e paginação; retorna publicações e indicador de próxima página. */
export async function getCommunityPostsApi(input: {
  filter?: CommunityFeedFilter;
  sort?: CommunityFeedSort;
  tag?: string;
  limit?: number;
  offset?: number;
} = {}): Promise<CommunityPostsPage> {
  const query = queryString({
    filter: input.filter ?? "all",
    sort: input.sort ?? "recent",
    tag: input.tag,
    limit: input.limit ?? 40,
    offset: input.offset ?? 0,
  });
  const response = await apiRequest<{ posts: ApiCommunityPost[]; hasMore: boolean }>(
    `/api/community/posts?${query}`,
  );
  return { posts: response.posts.map(mapApiCommunityPost), hasMore: response.hasMore };
}

/** GET /api/community/posts/:postId. Recebe o ID da publicação e retorna seus dados completos. */
export async function getCommunityPostApi(postId: string): Promise<CommunityPost> {
  const response = await apiRequest<{ post: ApiCommunityPost }>(
    `/api/community/posts/${encodeURIComponent(postId)}`,
  );
  return mapApiCommunityPost(response.post);
}

// Envia uma nova publicação.
/** POST /api/community/posts. Recebe o conteúdo da publicação e retorna o post criado. */
export async function createCommunityPostApi(
  input: CreateCommunityPostInput,
): Promise<CommunityPost> {
  const response = await apiRequest<{ post: ApiCommunityPost }>("/api/community/posts", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return mapApiCommunityPost(response.post);
}

/** PATCH /api/community/posts/:postId. Recebe ID e alterações; retorna a publicação atualizada. */
export async function updateCommunityPostApi(
  postId: string,
  input: CreateCommunityPostInput,
): Promise<CommunityPost> {
  const response = await apiRequest<{ post: ApiCommunityPost }>(
    `/api/community/posts/${encodeURIComponent(postId)}`,
    { method: "PATCH", body: JSON.stringify(input) },
  );
  return mapApiCommunityPost(response.post);
}

/** DELETE /api/community/posts/:postId. Recebe o ID; remove a publicação autorizada. */
export async function deleteCommunityPostApi(postId: string): Promise<void> {
  await apiRequest<void>(`/api/community/posts/${encodeURIComponent(postId)}`, {
    method: "DELETE",
  });
}

async function postLifecycleAction(postId: string, action: "archive" | "restore" | "boost") {
  const response = await apiRequest<{ post: ApiCommunityPost }>(
    `/api/community/posts/${encodeURIComponent(postId)}/${action}`,
    { method: "POST" },
  );
  return mapApiCommunityPost(response.post);
}

export const archiveCommunityPostApi = (postId: string) => postLifecycleAction(postId, "archive");
export const restoreCommunityPostApi = (postId: string) => postLifecycleAction(postId, "restore");
export const boostCommunityPostApi = (postId: string) => postLifecycleAction(postId, "boost");

/** PUT ou DELETE /api/community/posts/:postId/like. Altera a curtida e retorna a publicação atualizada. */
export async function setCommunityPostLikeApi(post: CommunityPost, liked: boolean) {
  const response = await apiRequest<{ post: ApiCommunityPost }>(
    `/api/community/posts/${encodeURIComponent(post.id)}/like`,
    { method: liked ? "PUT" : "DELETE" },
  );
  return mapApiCommunityPost(response.post);
}

export async function setCommunityPostBookmarkApi(post: CommunityPost, saved: boolean) {
  const response = await apiRequest<{ post: ApiCommunityPost }>(
    `/api/community/posts/${encodeURIComponent(post.id)}/bookmark`,
    { method: saved ? "PUT" : "DELETE" },
  );
  return mapApiCommunityPost(response.post);
}

// Consulta os comentários de uma publicação.
/** GET /api/community/posts/:postId/comments. Retorna os comentários da publicação. */
export async function getCommunityPostCommentsApi(postId: string): Promise<CommunityComment[]> {
  const response = await apiRequest<{ comments: ApiCommunityComment[] }>(
    `/api/community/posts/${encodeURIComponent(postId)}/comments`,
  );
  return response.comments.map(mapApiComment);
}

/** POST /api/community/posts/:postId/comments. Envia texto e comentário pai opcional; retorna o comentário criado. */
export async function createCommunityCommentApi(
  postId: string,
  content: string,
  parentCommentId?: string | null,
): Promise<CommunityComment> {
  const response = await apiRequest<{ comment: ApiCommunityComment }>(
    `/api/community/posts/${encodeURIComponent(postId)}/comments`,
    {
      method: "POST",
      body: JSON.stringify({ content: content.trim(), parentCommentId: parentCommentId ?? null }),
    },
  );
  return mapApiComment(response.comment);
}

export async function updateCommunityCommentApi(commentId: string, content: string) {
  const response = await apiRequest<{ comment: ApiCommunityComment }>(
    `/api/community/comments/${encodeURIComponent(commentId)}`,
    { method: "PATCH", body: JSON.stringify({ content: content.trim() }) },
  );
  return mapApiComment(response.comment);
}

export async function deleteCommunityCommentApi(commentId: string): Promise<void> {
  await apiRequest<void>(`/api/community/comments/${encodeURIComponent(commentId)}`, {
    method: "DELETE",
  });
}

export async function setCommunityFollowApi(userId: string, following: boolean): Promise<void> {
  await apiRequest<void>(`/api/community/users/${encodeURIComponent(userId)}/follow`, {
    method: following ? "PUT" : "DELETE",
  });
}

// Pesquisa pessoas, publicações, organizações e eventos.
/** GET /api/community/search. Recebe texto e limite; retorna resultados de pessoas, posts, organizações e eventos. */
export async function searchCommunity(query: string, limit = 24): Promise<CommunitySearchPayload> {
  const qs = queryString({ q: query.trim(), limit });
  return apiRequest<CommunitySearchPayload>(`/api/community/search?${qs}`);
}

export async function searchCommunityMentions(query: string): Promise<CommunityMention[]> {
  return apiRequest<CommunityMention[]>(
    `/api/community/mentions?q=${encodeURIComponent(query.trim())}`,
  );
}

export async function getCommunityLinkPreview(url: string): Promise<CommunityLinkPreview> {
  return apiRequest<CommunityLinkPreview>("/api/community/link-preview", {
    method: "POST",
    body: JSON.stringify({ url: url.trim() }),
  });
}

export async function getCommunityPublishingOrganizations(): Promise<
  Array<{ id: string; name: string }>
> {
  return apiRequest<Array<{ id: string; name: string }>>(
    "/api/community/publishing-organizations",
  );
}

// Envia anexos pelo endpoint da API.
/** POST /api/community/media. Envia arquivo multipart de até 4 MB; retorna os dados do anexo. */
export async function uploadCommunityMedia(input: {
  uri: string;
  name: string;
  mimeType: string;
  sizeBytes?: number | null;
}): Promise<CommunityMedia> {
  if (input.sizeBytes && input.sizeBytes > 4 * 1024 * 1024) {
    throw new Error("Cada anexo pode ter no máximo 4 MB.");
  }

  const body = new FormData();
  body.append(
    "file",
    {
      uri: input.uri,
      name: input.name,
      type: input.mimeType,
    } as never,
  );

  return apiRequest<CommunityMedia>("/api/community/media", {
    method: "POST",
    body,
  });
}

export async function deleteCommunityMediaApi(mediaId: string): Promise<void> {
  await apiRequest<void>(`/api/community/media/${encodeURIComponent(mediaId)}`, {
    method: "DELETE",
  });
}

// Registra uma denúncia de conteúdo.
/** POST /api/community/reports. Envia tipo, ID e motivo; registra uma denúncia para moderação. */
export async function reportCommunityContent(input: {
  targetType: CommunityReportTargetType;
  targetId: string;
  reason: CommunityReportReason;
  details?: string;
}): Promise<void> {
  await apiRequest<void>("/api/community/reports", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function blockCommunityUser(userId: string): Promise<void> {
  await apiRequest<void>(`/api/community/users/${encodeURIComponent(userId)}/block`, {
    method: "PUT",
  });
}

export async function unblockCommunityUser(userId: string): Promise<void> {
  await apiRequest<void>(`/api/community/users/${encodeURIComponent(userId)}/block`, {
    method: "DELETE",
  });
}

export async function getCommunityBlockStatus(userId: string) {
  return apiRequest<{ blockedByMe: boolean; blocksMe: boolean }>(
    `/api/community/users/${encodeURIComponent(userId)}/block-status`,
  );
}

// Consulta as perguntas de uma pesquisa.
export async function getCommunitySurvey(postId: string): Promise<CommunitySurvey> {
  const response = await apiRequest<{ survey: CommunitySurvey }>(
    `/api/community/posts/${encodeURIComponent(postId)}/survey`,
  );
  return response.survey;
}

export async function submitCommunitySurveyResponse(
  postId: string,
  answers: CommunitySurveyAnswerInput[],
): Promise<CommunitySurvey> {
  const response = await apiRequest<{ survey: CommunitySurvey }>(
    `/api/community/posts/${encodeURIComponent(postId)}/survey/responses`,
    { method: "POST", body: JSON.stringify({ answers }) },
  );
  return response.survey;
}

export async function getCommunitySurveyResults(postId: string): Promise<CommunitySurveyResults> {
  const response = await apiRequest<{ results: CommunitySurveyResults }>(
    `/api/community/posts/${encodeURIComponent(postId)}/survey/results`,
  );
  return response.results;
}

export async function closeCommunitySurvey(postId: string): Promise<CommunitySurvey> {
  const response = await apiRequest<{ survey: CommunitySurvey }>(
    `/api/community/posts/${encodeURIComponent(postId)}/survey/close`,
    { method: "POST" },
  );
  return response.survey;
}

export async function publishCommunitySurveyResults(postId: string): Promise<CommunityPost> {
  const response = await apiRequest<{ post: ApiCommunityPost }>(
    `/api/community/posts/${encodeURIComponent(postId)}/survey/publish-results`,
    { method: "POST", body: JSON.stringify({}) },
  );
  return mapApiCommunityPost(response.post);
}

// Lista eventos conforme o filtro selecionado.
/** GET /api/community/events. Recebe filtros de consulta e retorna a lista de eventos. */
export async function listCommunityEventsApi(scope: CommunityEventScope = "upcoming") {
  const response = await apiRequest<{ events: CommunityApiEvent[] }>(
    `/api/community/events?scope=${encodeURIComponent(scope)}`,
  );
  return response.events;
}

export async function getCommunityEventApi(eventId: string) {
  const response = await apiRequest<{ event: CommunityApiEvent }>(
    `/api/community/events/${encodeURIComponent(eventId)}`,
  );
  return response.event;
}

export async function createCommunityEventApi(input: CreateCommunityEventInput) {
  const response = await apiRequest<{ event: CommunityApiEvent }>("/api/community/events", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return response.event;
}

export async function updateCommunityEventApi(eventId: string, input: CreateCommunityEventInput) {
  const response = await apiRequest<{ event: CommunityApiEvent }>(
    `/api/community/events/${encodeURIComponent(eventId)}`,
    { method: "PATCH", body: JSON.stringify(input) },
  );
  return response.event;
}

export async function cancelCommunityEventApi(eventId: string) {
  const response = await apiRequest<{ event: CommunityApiEvent }>(
    `/api/community/events/${encodeURIComponent(eventId)}`,
    { method: "DELETE" },
  );
  return response.event;
}

export async function setCommunityEventParticipationApi(eventId: string, joined: boolean) {
  const response = await apiRequest<{ event: CommunityApiEvent }>(
    `/api/community/events/${encodeURIComponent(eventId)}/participation`,
    { method: joined ? "PUT" : "DELETE" },
  );
  return response.event;
}


