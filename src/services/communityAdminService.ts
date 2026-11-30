// Permissões e ações administrativas da comunidade.
import type {
  CommunityModerationAction,
  CommunityModerationReport,
  CommunityModerationStatus,
  CommunityModerationUser,
  CommunityUserModerationAction,
} from "./communityApiService";
import { apiRequest } from "./api";
import { getCommunityDiscoveryApi } from "./communityApiService";

export interface MobileCommunityCapabilities {
  canModerate: boolean;
  canManageUsers: boolean;
}


export interface MobileAdminDashboard {
  permissions: {
    canModerate: boolean;
    canManageUsers: boolean;
  };
  users: {
    total: number;
    active: number;
    banned: number;
    moderators: number;
    platformAdmins: number;
  };
  community: {
    postsPublished: number;
    reportsPending: number;
    reportsReviewed: number;
    reportsActioned: number;
    reportsDismissed: number;
  };
  organizations: {
    total: number;
    ngos: number;
    companies: number;
    pendingMemberships: number;
  };
  routine: {
    activeItems: number;
    completedItems: number;
    assignedRelationships: number;
  };
  support: {
    activeLinks: number;
    completedLinks: number;
  };
}

// Consulta as permissões que o backend concedeu.
export async function getMobileCommunityCapabilities(): Promise<MobileCommunityCapabilities> {
  const discovery = await getCommunityDiscoveryApi();
  return {
    canModerate: Boolean(discovery.permissions.canModerate),
    // A API atual não expõe administração de contas para o aplicativo.
    canManageUsers: false,
  };
}

// Busca os indicadores administrativos.
export async function getMobileAdminDashboard(): Promise<MobileAdminDashboard> {
  throw new Error("O painel administrativo de contas ainda não possui endpoint na API do CONG.");
}

/** GET /api/community/moderation/reports. Recebe filtro de status e retorna denúncias disponíveis para o moderador. */
export async function getMobileModerationReports(
  status: CommunityModerationStatus = "pending",
): Promise<CommunityModerationReport[]> {
  const response = await apiRequest<{ reports: CommunityModerationReport[] }>(
    `/api/community/moderation/reports?status=${encodeURIComponent(status)}`,
  );
  return response.reports;
}

// Registra uma decisão sobre uma denúncia.
/** PATCH /api/community/moderation/reports/:reportId. Envia a decisão sobre a denúncia e retorna a atualização. */
export async function moderateMobileReport(
  reportId: string,
  action: CommunityModerationAction,
  note = "",
): Promise<void> {
  await apiRequest<void>(
    `/api/community/moderation/reports/${encodeURIComponent(reportId)}`,
    { method: "PATCH", body: JSON.stringify({ action, note }) },
  );
}

export async function getMobileModerationUsers(
  _query = "",
): Promise<CommunityModerationUser[]> {
  throw new Error("A consulta administrativa de contas não está disponível na API do CONG.");
}

// Executa ações permitidas sobre uma conta.
export async function moderateMobileUser(
  _userId: string,
  _action: CommunityUserModerationAction,
  _reason = "",
): Promise<void> {
  throw new Error("A administração de contas não está disponível na API do CONG.");
}
