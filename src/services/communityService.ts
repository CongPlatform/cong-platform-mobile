// Modelos e funções utilizadas pela comunidade.
import { apiRequest } from "./api";
import {
  createCommunityCommentApi,
  createCommunityPostApi,
  getCommunityDiscoveryApi,
  getCommunityPostApi,
  getCommunityPostCommentsApi,
  listCommunityEventsApi,
  setCommunityEventParticipationApi,
  setCommunityFollowApi,
  setCommunityPostBookmarkApi,
  setCommunityPostLikeApi,
} from "./communityApiService";

export interface CommunityRoleDefinition {
  id: string;
  label: string;
  helper: string;
  icon: string;
  tone?: string;
}

export interface CommunityAuthor {
  userId: string;
  collaborationProfileId?: string | null;
  organizationId?: string | null;
  name: string;
  username?: string | null;
  avatarPath?: string | null;
  role?: string | null;
  initials: string;
  verified: boolean;
}

export interface CommunityComment {
  id: string;
  postId: string;
  parentCommentId?: string | null;
  content: string;
  createdAt: string;
  updatedAt?: string | null;
  permissions?: {
    canEdit: boolean;
    canDelete: boolean;
  };
  author: {
    id: string;
    name: string;
    username?: string | null;
    avatarPath?: string | null;
  };
}

export interface CommunityMedia {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  url?: string | null;
  storagePath?: string | null;
}

export interface CommunityMention {
  entityType: "user" | "organization";
  entityId: string;
  token: string;
  displayName: string;
  avatarUrl?: string | null;
}

export interface CommunityLinkPreview {
  id: string;
  url: string;
  title: string;
  description: string;
  hostname: string;
}

export interface CommunityPost {
  id: string;
  author: CommunityAuthor;
  area?: string | null;
  postType?: string | null;
  title?: string | null;
  description?: string | null;
  summary?: string | null;
  content?: string | null;
  status?: string | null;
  publishedAt: string;
  createdAt?: string | null;
  updatedAt?: string | null;
  boostedAt?: string | null;
  targetRoles: string[];
  tags: string[];
  boostCount: number;
  likes: number;
  comments: number;
  likedByMe: boolean;
  bookmarkedByMe: boolean;
  followingAuthor: boolean;
  permissions?: {
    canEdit: boolean;
    canDelete: boolean;
  };
  moderation?: {
    state: "visible" | "hidden";
    reason?: string | null;
    moderatedAt?: string | null;
    moderatorDisplayName?: string | null;
  } | null;
  commentPreview?: { id: string; content: string; authorName: string } | null;
  media: CommunityMedia[];
  mentions?: CommunityMention[];
  linkPreview?: CommunityLinkPreview | null;
  subtype: {
    announcement?: { priority?: string | null };
    general?: { generalType?: string | null; tags: string[] };
    question?: { topic?: string | null; resolved: boolean };
    request?: {
      requestType?: string | null;
      deadline?: string | null;
      engagementMode?: string | null;
      peopleNeeded?: number | null;
      skills: string[];
      data?: Record<string, unknown>;
    };
    research?: {
      researchType?: string | null;
      estimatedMinutes?: number | null;
      deadline?: string | null;
      responseUrl?: string | null;
      criteria?: string | null;
      participationMode?: string | null;
      phase?: string | null;
      survey?: {
        anonymous: boolean;
        questions: CommunitySurveyQuestionDraft[];
      } | null;
      resultsSnapshot?: unknown;
    };
    resource?: {
      resourceType?: string | null;
      resourceUrl?: string | null;
      version?: string | null;
      license?: string | null;
      tags: string[];
    };
    update?: {
      entityType?: string | null;
      entityLabel?: string | null;
      version?: string | null;
      progress?: number | null;
      referenceUrl?: string | null;
      milestones: string[];
      completedMilestones?: number | null;
    };
  };
}

export interface CommunityEvent {
  id: string;
  organizerUserId: string;
  organizerName?: string | null;
  organizerUsername?: string | null;
  organizerAvatarPath?: string | null;
  title: string;
  description?: string | null;
  startsAt?: string | null;
  endsAt?: string | null;
  eventMode?: string | null;
  location?: string | null;
  meetingUrl?: string | null;
  capacity?: number | null;
  status?: string | null;
  participants: number;
  joinedByMe: boolean;
}

export interface CommunityRecommendation {
  id: string;
  name: string;
  username?: string | null;
  bio?: string | null;
  avatarPath?: string | null;
  roles: string[];
  following: boolean;
}

export interface CommunityProfilePost {
  id: string;
  title: string;
  summary?: string | null;
  content?: string | null;
  publishedAt: string;
  engagement?: {
    likeCount?: number;
    commentCount?: number;
    likedByMe?: boolean;
    savedByMe?: boolean;
  };
}

export interface CommunityUserProfile {
  entityType: "user";
  id: string;
  displayName: string;
  username: string | null;
  bio: string | null;
  avatarUrl: string | null;
  isSelf: boolean;
  followedByMe: boolean;
  blockedByMe: boolean;
  blocksMe: boolean;
  roles: Array<{ role: string; skills: string[] }>;
  organizations: Array<{
    id: string;
    name: string;
    organizationType: "ngo" | "company";
  }>;
  stats: { posts: number; followers: number; following: number };
  recentPosts: CommunityProfilePost[];
}

export interface CommunityOrganizationProfile {
  entityType: "organization";
  id: string;
  displayName: string;
  organizationType: "ngo" | "company";
  description: string | null;
  memberCount: number;
  stats: { posts: number };
  recentPosts: CommunityProfilePost[];
}

export type CommunityProfile =
  | CommunityUserProfile
  | CommunityOrganizationProfile;

export interface CommunityBootstrap {
  roles: CommunityRoleDefinition[];
  stats: {
    members: number;
    online: number;
    posts: number;
    upcomingEvents: number;
  };
  posts: CommunityPost[];
  events: CommunityEvent[];
  recommendations: CommunityRecommendation[];
  permissions?: { canModerate: boolean; canManageUsers?: boolean };
}

export const COMMUNITY_POST_KINDS = [
  "general",
  "question",
  "request",
  "research",
  "update",
  "resource",
  "announcement",
] as const;

export type CommunityCreatePostType = (typeof COMMUNITY_POST_KINDS)[number];

export type CommunityArea =
  | "desenvolvimento"
  | "design"
  | "pesquisa"
  | "documentacao"
  | "voluntariado"
  | "ongs";

export type CommunityTargetRole =
  | "all"
  | "organization"
  | "developer"
  | "designer"
  | "translator"
  | "volunteer"
  | "supporter";

export type EngagementMode = "remote" | "in_person" | "hybrid" | "flexible";

export type RequestType =
  | "module"
  | "development"
  | "design"
  | "marketing"
  | "translation"
  | "documentation"
  | "research_support"
  | "volunteering"
  | "other";

export type ResearchType =
  | "questionnaire"
  | "interview"
  | "usability_test"
  | "validation"
  | "field_research";

export type ResearchParticipationMode = "external" | "internal";

export type CommunitySurveyQuestionType =
  | "short_text"
  | "long_text"
  | "single_choice"
  | "multiple_choice"
  | "scale";

export interface CommunitySurveyQuestionDraft {
  clientId: string;
  type: CommunitySurveyQuestionType;
  prompt: string;
  required: boolean;
  options: string[];
  scaleMin?: number;
  scaleMax?: number;
}

export type ResourceType =
  | "template"
  | "guide"
  | "document"
  | "toolkit"
  | "code"
  | "link"
  | "other";

export type UpdateEntityType = "project" | "module" | "organization" | "other";

interface RequestCommonDetails {
  deadline?: string | null;
  engagementMode: EngagementMode;
  peopleNeeded?: number | null;
  skills: string[];
}

export type RequestDetails =
  | (RequestCommonDetails & {
    requestType: "module";
    problem: string;
    users: string;
    essentialFeatures: string[];
    currentProcess: string;
  })
  | (RequestCommonDetails & {
    requestType: "development";
    scope: string;
    stack: string[];
    repositoryUrl?: string | null;
  })
  | (RequestCommonDetails & {
    requestType: "design";
    designNeed: string;
    deliverables: string[];
    existingMaterialUrl?: string | null;
  })
  | (RequestCommonDetails & {
    requestType: "marketing";
    objective: string;
    channels: string[];
    audience: string;
  })
  | (RequestCommonDetails & {
    requestType: "translation";
    sourceLanguage: string;
    targetLanguages: string[];
    contentType: string;
    approximateVolume: string;
  })
  | (RequestCommonDetails & {
    requestType: "documentation";
    documentationType: string;
    audience: string;
    existingMaterialUrl?: string | null;
  })
  | (RequestCommonDetails & {
    requestType: "research_support";
    researchGoal: string;
    method: string;
    targetAudience: string;
  })
  | (RequestCommonDetails & {
    requestType: "volunteering";
    activity: string;
    location: string;
    schedule: string;
  })
  | (RequestCommonDetails & {
    requestType: "other";
    context: string;
  });

type CreateBase = {
  mediaIds?: string[];
  linkPreviewId?: string | null;
  mentions?: Array<Pick<CommunityMention, "entityType" | "entityId">>;
  area: CommunityArea;
  title: string;
  summary: string;
  content: string;
  targetRoles: CommunityTargetRole[];
  authorCollaborationProfileId?: string | null;
  authorOrganizationId?: string | null;
};

export type CreateCommunityPostInput =
  | (CreateBase & {
    kind: "general";
    details: {
      generalType: "comment" | "idea" | "experience";
      tags: string[];
    };
  })
  | (CreateBase & {
    kind: "question";
    details: { topic: string };
  })
  | (CreateBase & {
    kind: "request";
    details: RequestDetails;
  })
  | (CreateBase & {
    kind: "research";
    details: {
      researchType: ResearchType;
      participationMode: ResearchParticipationMode;
      phase: "collecting";
      estimatedMinutes?: number | null;
      deadline?: string | null;
      responseUrl?: string | null;
      criteria: string;
      survey?: {
        anonymous: boolean;
        questions: CommunitySurveyQuestionDraft[];
      } | null;
    };
  })
  | (CreateBase & {
    kind: "update";
    details: {
      entityType: UpdateEntityType;
      entityLabel: string;
      version: string;
      progress?: number | null;
      referenceUrl?: string | null;
      milestones: string[];
      completedMilestones: number;
    };
  })
  | (CreateBase & {
    kind: "resource";
    details: {
      resourceType: ResourceType;
      resourceUrl?: string | null;
      version: string;
      license: string;
      tags: string[];
    };
  })
  | (CreateBase & {
    kind: "announcement";
    details: { priority: "normal" | "important" };
  });

export interface CommunityNotification {
  id: string;
  type: string;
  isRead: boolean;
  createdAt: string;
  postId?: string | null;
  commentId?: string | null;
  eventId?: string | null;
  postTitle?: string | null;
  eventTitle?: string | null;
  actor?: {
    id: string;
    name: string;
    username?: string | null;
    avatarPath?: string | null;
  } | null;
}

const ROLE_DEFINITIONS: CommunityRoleDefinition[] = [
  {
    id: "organization",
    label: "ONG",
    helper: "Necessidades e projetos sociais",
    icon: "business",
    tone: "blue",
  },
  {
    id: "developer",
    label: "Desenvolvedor",
    helper: "Issues, módulos e código",
    icon: "code",
    tone: "green",
  },
  {
    id: "designer",
    label: "Designer",
    helper: "Interfaces, fluxos e revisões",
    icon: "palette",
    tone: "purple",
  },
  {
    id: "translator",
    label: "Tradutor",
    helper: "Conteúdo e internacionalização",
    icon: "translate",
    tone: "teal",
  },
  {
    id: "volunteer",
    label: "Voluntário",
    helper: "Ações e oportunidades abertas",
    icon: "volunteer-activism",
    tone: "pink",
  },
  {
    id: "supporter",
    label: "Apoiador",
    helper: "Campanhas e projetos para apoiar",
    icon: "favorite",
    tone: "yellow",
  },
];

// Os dados da Comunidade vêm da API, que valida sessão e permissões.
export async function getCommunityBootstrap(): Promise<CommunityBootstrap> {
  const discovery = await getCommunityDiscoveryApi();
  // A indisponibilidade dos eventos não impede o acesso ao restante da comunidade.
  const eventsResponse = await listCommunityEventsApi("upcoming").catch(() => []);

  const events: CommunityEvent[] = eventsResponse.map((event) => ({
    id: event.id,
    organizerUserId: event.organizer.userId,
    organizerName: event.organizer.displayName,
    organizerUsername: event.organizer.username,
    organizerAvatarPath: event.organizer.avatarUrl,
    title: event.title,
    description: event.description,
    startsAt: event.startsAt,
    endsAt: event.endsAt,
    eventMode: event.mode,
    location: event.location,
    meetingUrl: event.meetingUrl,
    capacity: event.capacity,
    status: event.status,
    participants: event.participantCount,
    joinedByMe: event.joinedByMe,
  }));

  return {
    roles: ROLE_DEFINITIONS,
    // A API já fornece o total de publicações. O feed é carregado separadamente,
    // com paginação e filtros próprios da tela.
    stats: {
      members: discovery.stats.members,
      online: 0,
      posts: discovery.stats.posts,
      upcomingEvents: events.length,
    },
    posts: [],
    events,
    recommendations: discovery.peopleToFollow.map((person) => ({
      id: person.userId,
      name: person.displayName,
      username: person.username,
      avatarPath: person.avatarUrl,
      roles: person.collaborationRole ? [person.collaborationRole] : [],
      following: false,
    })),
    permissions: discovery.permissions,
  };
}

// Consulta um perfil público.
export async function getCommunityUserProfile(
  userId: string,
): Promise<CommunityUserProfile> {
  const response = await apiRequest<{ profile: CommunityUserProfile }>(
    `/api/community/users/${encodeURIComponent(userId)}/profile`,
  );
  return response.profile;
}

export async function getCommunityOrganizationProfile(
  organizationId: string,
): Promise<CommunityOrganizationProfile> {
  const response = await apiRequest<{ profile: CommunityOrganizationProfile }>(
    `/api/community/organizations/${encodeURIComponent(organizationId)}/profile`,
  );
  return response.profile;
}

export function createCommunityPost(
  input: CreateCommunityPostInput,
): Promise<CommunityPost> {
  return createCommunityPostApi(input);
}

export async function toggleCommunityPostLike(postId: string) {
  const post = await getCommunityPostApi(postId);
  const updated = await setCommunityPostLikeApi(post, !post.likedByMe);
  return { active: updated.likedByMe, count: updated.likes };
}

export async function toggleCommunityPostBookmark(postId: string) {
  const post = await getCommunityPostApi(postId);
  const updated = await setCommunityPostBookmarkApi(post, !post.bookmarkedByMe);
  return { active: updated.bookmarkedByMe };
}

export function getCommunityPostComments(postId: string): Promise<CommunityComment[]> {
  return getCommunityPostCommentsApi(postId);
}

export function addCommunityPostComment(
  postId: string,
  content: string,
  parentCommentId?: string | null,
): Promise<CommunityComment> {
  return createCommunityCommentApi(postId, content, parentCommentId);
}

export async function toggleCommunityFollow(followedUserId: string) {
  const response = await apiRequest<{ profile: CommunityUserProfile }>(
    `/api/community/users/${encodeURIComponent(followedUserId)}/profile`,
  );
  const active = !response.profile.followedByMe;
  await setCommunityFollowApi(followedUserId, active);
  return { active };
}

// Alterna a participação do usuário em um evento.
export async function toggleCommunityEventParticipation(eventId: string) {
  const response = await apiRequest<{ event: { joinedByMe: boolean } }>(
    `/api/community/events/${encodeURIComponent(eventId)}`,
  );
  const next = await setCommunityEventParticipationApi(
    eventId,
    !response.event.joinedByMe,
  );
  return { active: next.joinedByMe, count: next.participantCount };
}

interface CommunityNotificationApiPayload {
  notifications: Array<{
    id: string;
    type: string;
    isRead: boolean;
    createdAt: string;
    actor: {
      userId: string;
      displayName: string;
      username: string | null;
      avatarUrl: string | null;
    } | null;
    post: { id: string; title: string } | null;
    event: { id: string; title: string } | null;
  }>;
}

export async function getCommunityNotifications(): Promise<CommunityNotification[]> {
  const payload = await apiRequest<CommunityNotificationApiPayload>(
    "/api/community/notifications",
  );

  return payload.notifications.map((notification) => ({
    id: notification.id,
    type: notification.type,
    isRead: notification.isRead,
    createdAt: notification.createdAt,
    postId: notification.post?.id ?? null,
    postTitle: notification.post?.title ?? null,
    eventId: notification.event?.id ?? null,
    eventTitle: notification.event?.title ?? null,
    actor: notification.actor
      ? {
          id: notification.actor.userId,
          name: notification.actor.displayName,
          username: notification.actor.username,
          avatarPath: notification.actor.avatarUrl,
        }
      : null,
  }));
}

export async function markCommunityNotificationRead(notificationId: string) {
  await apiRequest<void>(
    `/api/community/notifications/${encodeURIComponent(notificationId)}/read`,
    { method: "PATCH" },
  );
}

export async function markAllCommunityNotificationsRead() {
  await apiRequest<void>("/api/community/notifications/read-all", {
    method: "POST",
  });
}
