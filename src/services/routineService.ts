// Chamadas da rotina pessoal e institucional à API.
import { apiRequest } from "./api";

export type RoutineKind = "agenda" | "task" | "activity";
export type RoutinePriority = "low" | "normal" | "high" | "urgent";
export type RoutineAssignmentStatus =
  | "pending"
  | "confirmed"
  | "declined"
  | "in_progress"
  | "completed"
  | "cancelled";

export type RoutineCompletionRequestStatus =
  | "none"
  | "pending"
  | "approved"
  | "changes_requested";

export interface RoutineAssignment {
  userId: string;
  displayName: string;
  username: string | null;
  functionLabel: string | null;
  relationType?: "owner" | "assignee" | "participant";
  status: RoutineAssignmentStatus;
  notes: string | null;
  completionRequestStatus: RoutineCompletionRequestStatus;
  completionRequestedAt: string | null;
  completionReport: string | null;
  completionReviewedAt: string | null;
  completionReviewedByUserId: string | null;
  completionReviewNote: string | null;
}


export interface RoutineHistoryEntry {
  id: string;
  action: string;
  previousStatus: string | null;
  newStatus: string | null;
  details: Record<string, unknown>;
  createdAt: string;
  actorName: string | null;
}

export interface RoutineItem {
  id: string;
  organizationId: string | null;
  organizationName: string | null;
  createdByUserId: string;
  kind: RoutineKind;
  title: string;
  description: string;
  notes: string | null;
  startsAt: string | null;
  endsAt: string | null;
  dueAt: string | null;
  dueTimeSpecified?: boolean;
  mode: "in_person" | "online" | "hybrid" | "unspecified";
  location: string | null;
  meetingUrl: string | null;
  requiresConfirmation: boolean;
  capacity: number | null;
  participantCount: number;
  availableSpots: number | null;
  status: "draft" | "active" | "completed" | "cancelled";
  source: "personal" | "organization";
  priority: RoutinePriority;
  assignments: RoutineAssignment[];
  history: RoutineHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface AccessibleOrganization {
  id: string;
  name: string;
  organizationType: "ngo" | "company";
  membershipId: string;
  role: { id: string; code: string; name: string };
}

export interface RoutineMember {
  membershipId: string;
  userId: string;
  displayName: string;
  username: string | null;
  membershipStatus: "pending" | "active" | "suspended";
  roleCode: string;
  roleName: string;
  collaborationRoles: string[];
  functionLabel: string | null;
  assignedTasks: number;
  completedTasks: number;
}

export interface SupportAnalytics {
  supportedOrganizations: number;
  activeSupports: number;
  completedSupports: number;
  supportByType: Array<{ type: string; count: number }>;
  recentSupports: Array<{
    id: string;
    organizationId: string;
    organizationName: string;
    supportType: string;
    status: string;
    startedAt: string;
    notes: string;
  }>;
}

export interface OrganizationRoutineOverview {
  organization: {
    id: string;
    name: string;
    organizationType: "ngo" | "company";
    roleCode: string;
    roleName: string;
  };
  permissions: {
    canManage: boolean;
    canAssign: boolean;
    canManageMembers: boolean;
    canViewSupportAnalytics: boolean;
    canManageSupport: boolean;
  };
  viewerUserId: string;
  summary: {
    total: number;
    pending: number;
    completed: number;
    overdue: number;
    activeMembers: number;
    pendingMembers: number;
  };
  members: RoutineMember[];
  items: RoutineItem[];
  supportAnalytics: SupportAnalytics | null;
}

export interface CreateRoutineItemInput {
  kind: RoutineKind;
  title: string;
  description?: string;
  notes?: string;
  startsAt?: string | null;
  endsAt?: string | null;
  dueAt?: string | null;
  dueTimeSpecified?: boolean;
  mode?: "in_person" | "online" | "hybrid" | "unspecified";
  location?: string;
  meetingUrl?: string;
  priority?: RoutinePriority;
}

export interface CreateOrganizationRoutineInput extends CreateRoutineItemInput {
  requiresConfirmation?: boolean;
  capacity?: number | null;
  assignments?: Array<{ userId: string; functionLabel?: string }>;
}

// Operações de escrita da Rotina pela API autenticada.
async function routineWrite<T>(
  path: string, method: "POST" | "PATCH" | "PUT", body: unknown,
): Promise<T> {
  return apiRequest<T>(path, { method, body: JSON.stringify(body) });
}

// Mantém apenas os dados pessoais e administrativos permitidos na tela.
function visibleRoutineItem(
  item: RoutineItem,
  viewerUserId: string | null | undefined,
  canManage = false,
): RoutineItem {
  const ownAssignments = canManage
    ? item.assignments
    : item.assignments.filter((assignment) => assignment.userId === viewerUserId);

  return {
    ...item,
    notes: item.source === "personal" || canManage ? item.notes : null,
    assignments: ownAssignments,
    history: item.source === "personal" || canManage ? item.history : [],
  };
}

/** GET /api/routine/organizations. Retorna organizações vinculadas ao usuário e seus papéis. */
export async function listAccessibleOrganizations(): Promise<AccessibleOrganization[]> {
  return apiRequest<AccessibleOrganization[]>("/api/routine/organizations");
}

// Busca as tarefas e compromissos pessoais.
/** GET /api/routine/me. Retorna tarefas e compromissos pessoais; filtra dados restritos para o usuário. */
export async function getMyRoutine(viewerUserId?: string | null): Promise<RoutineItem[]> {
  const items = await apiRequest<RoutineItem[]>("/api/routine/me");
  return items.map((item) => visibleRoutineItem(item, viewerUserId));
}

/** POST /api/routine/personal. Envia tipo, título e demais campos; retorna o item criado. */
export async function createPersonalRoutineItem(input: CreateRoutineItemInput): Promise<RoutineItem> {
  return routineWrite<RoutineItem>("/api/routine/personal", "POST", input);
}

/** PATCH /api/routine/personal/:itemId. Recebe ID e alterações; retorna o item atualizado. */
export async function updatePersonalRoutineItem(
  itemId: string, input: CreateRoutineItemInput,
): Promise<RoutineItem> {
  return routineWrite<RoutineItem>(`/api/routine/personal/${itemId}`, "PATCH", input);
}

/** DELETE /api/routine/personal/:itemId. Remove um item pessoal autorizado. */
export async function removePersonalRoutineItem(itemId: string): Promise<void> {
  await apiRequest<void>(`/api/routine/personal/${itemId}`, { method: "DELETE" });
}

export async function cleanPersonalRoutineItems(
  status: "completed" | "cancelled",
): Promise<{ archived: number }> {
  return routineWrite<{ archived: number }>("/api/routine/personal/cleanup", "POST", { status });
}

export async function updateMyRoutineAssignment(
  itemId: string, status: RoutineAssignmentStatus, notes = "",
): Promise<RoutineItem> {
  return routineWrite<RoutineItem>(`/api/routine/items/${itemId}/assignment`, "PATCH", { status, notes });
}

/** POST /api/routine/items/:itemId/completion-request. Envia relato e retorna o estado atualizado da tarefa. */
export async function requestRoutineTaskCompletion(itemId: string, report: string): Promise<RoutineItem> {
  return routineWrite<RoutineItem>(`/api/routine/items/${itemId}/completion-request`, "POST", { report });
}

// Registra a avaliação da conclusão de uma tarefa.
/** POST /api/routine/items/:itemId/completion-review. Envia decisão, usuário e observação; retorna a tarefa. */
export async function reviewRoutineTaskCompletion(
  itemId: string, targetUserId: string,
  decision: "approve" | "changes_requested", note = "",
): Promise<RoutineItem> {
  return routineWrite<RoutineItem>(`/api/routine/items/${itemId}/completion-review`,
    "POST", { targetUserId, decision, note });
}

// Consulta a rotina da organização selecionada.
/** GET /api/routine/organizations/:organizationId. Retorna visão geral, permissões, membros e itens permitidos. */
export async function getOrganizationRoutineOverview(
  organizationId: string,
): Promise<OrganizationRoutineOverview> {
  const overview = await apiRequest<OrganizationRoutineOverview>(
    `/api/routine/organizations/${organizationId}`,
  );
  const canManage = overview.permissions.canManage === true;

  return {
    ...overview,
    members: canManage || overview.permissions.canAssign || overview.permissions.canManageMembers ? overview.members : [],
    supportAnalytics: overview.permissions.canViewSupportAnalytics
      ? overview.supportAnalytics : null,
    items: overview.items.map((item) =>
      visibleRoutineItem(item, overview.viewerUserId, canManage)),
  };
}

// Envia uma demanda criada para a equipe.
/** POST /api/routine/organizations/:organizationId/items. Cria tarefa ou compromisso da organização. */
export async function createOrganizationRoutineItem(
  organizationId: string, input: CreateOrganizationRoutineInput,
): Promise<RoutineItem> {
  return routineWrite<RoutineItem>(`/api/routine/organizations/${organizationId}/items`, "POST", input);
}

export async function updateOrganizationRoutineItem(
  organizationId: string, itemId: string,
  input: CreateRoutineItemInput & { requiresConfirmation?: boolean; capacity?: number | null },
): Promise<RoutineItem> {
  return routineWrite<RoutineItem>(`/api/routine/organizations/${organizationId}/items/${itemId}`,
    "PATCH", input);
}

/** PUT /api/routine/organizations/:organizationId/items/:itemId/assignments. Recebe atribuições e retorna o item. */
export async function updateOrganizationRoutineAssignments(
  organizationId: string,
  itemId: string,
  assignments: Array<{ userId: string; functionLabel?: string }>,
): Promise<RoutineItem> {
  return routineWrite<RoutineItem>(
    `/api/routine/organizations/${organizationId}/items/${itemId}/assignments`,
    "PUT",
    { assignments },
  );
}

export async function cancelOrganizationRoutineItem(
  organizationId: string, itemId: string,
): Promise<RoutineItem> {
  return apiRequest<RoutineItem>(`/api/routine/organizations/${organizationId}/items/${itemId}`,
    { method: "DELETE" });
}

export async function archiveOrganizationRoutineItem(
  organizationId: string, itemId: string,
): Promise<void> {
  await apiRequest<void>(
    `/api/routine/organizations/${organizationId}/items/${itemId}/archive`,
    { method: "DELETE" },
  );
}

export async function cleanOrganizationRoutineItems(
  organizationId: string, status: "completed" | "cancelled",
): Promise<{ archived: number }> {
  return routineWrite<{ archived: number }>(
    `/api/routine/organizations/${organizationId}/items/cleanup`, "POST", { status },
  );
}

export async function setOrganizationMemberFunction(
  organizationId: string, userId: string, functionLabel: string,
): Promise<void> {
  await routineWrite<void>(`/api/routine/organizations/${organizationId}/members/${userId}/function`,
    "PUT", { functionLabel });
}

export async function changeOrganizationMembership(
  organizationId: string, membershipId: string,
  action: "approve" | "suspend" | "reactivate",
): Promise<void> {
  await apiRequest<{ success: boolean }>(
    `/api/organizations/${encodeURIComponent(organizationId)}/memberships/${encodeURIComponent(membershipId)}`,
    { method: "PATCH", body: JSON.stringify({ action }) },
  );
}

export async function listSupportableNgos(): Promise<Array<{ id: string; name: string }>> {
  return [];
}

export async function createOrganizationSupport(
  _organizationId: string,
  _input: {
    beneficiaryOrganizationId: string;
    supportType: "financial" | "material" | "services" | "technology" | "volunteering" | "other";
    status?: "active" | "completed" | "cancelled";
    startedAt?: string;
    endedAt?: string | null;
    notes?: string;
  },
): Promise<SupportAnalytics> {
  throw new Error("O registro de apoios ainda não possui endpoint autorizado.");
}

export interface RoutineContextNotification {
  id: string;
  type:
  | "new_activity"
  | "assignment"
  | "activity_changed"
  | "activity_cancelled"
  | "new_task"
  | "task_deadline"
  | "message"
  | "document"
  | "request"
  | "announcement"
  | string;
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
  organizationId: string | null;
  routineItemId: string | null;
  sourceType: string;
  sourceId: string | null;
  actor: { id: string; name: string } | null;
}

export async function getAvailableRoutineActivities(
  viewerUserId?: string | null,
): Promise<RoutineItem[]> {
  const items = await apiRequest<RoutineItem[]>("/api/routine/activities");
  return items.map((item) => visibleRoutineItem(item, viewerUserId));
}

export async function joinRoutineActivity(itemId: string): Promise<RoutineItem> {
  return apiRequest<RoutineItem>(`/api/routine/activities/${itemId}/participation`, { method: "PUT" });
}

export async function leaveRoutineActivity(itemId: string): Promise<RoutineItem> {
  return apiRequest<RoutineItem>(`/api/routine/activities/${itemId}/participation`, { method: "DELETE" });
}

// Busca notificações ligadas à rotina.
/** GET /api/routine/notifications. Retorna avisos associados à rotina. */
export async function getRoutineContextNotifications(): Promise<RoutineContextNotification[]> {
  return apiRequest<RoutineContextNotification[]>("/api/routine/notifications");
}

export async function getRoutineUnreadNotificationCount(): Promise<number> {
  const notifications = await getRoutineContextNotifications();
  return notifications.filter((item) => !item.isRead).length;
}

export async function markRoutineContextNotificationRead(notificationId: string): Promise<void> {
  await apiRequest<void>(`/api/routine/notifications/${notificationId}/read`, { method: "PATCH" });
}

export async function markAllRoutineContextNotificationsRead(): Promise<void> {
  await apiRequest<void>("/api/routine/notifications/read-all", { method: "POST" });
}
