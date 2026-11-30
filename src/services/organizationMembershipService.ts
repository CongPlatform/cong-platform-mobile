import { apiRequest } from "./api";

export interface OrganizationMembership {
  membershipId: string;
  userId: string;
  displayName: string;
  username: string | null;
  status: "pending" | "active" | "suspended";
  roleCode: string | null;
  roleName: string;
}

export async function listOrganizationMemberships(organizationId: string) {
  const result = await apiRequest<{ members: OrganizationMembership[] }>(
    `/api/organizations/${encodeURIComponent(organizationId)}/memberships`,
  );
  return result.members;
}

export async function updateOrganizationMembership(
  organizationId: string,
  membershipId: string,
  action: "approve" | "suspend" | "reactivate",
) {
  return apiRequest<{ success: boolean }>(
    `/api/organizations/${encodeURIComponent(organizationId)}/memberships/${encodeURIComponent(membershipId)}`,
    { method: "PATCH", body: JSON.stringify({ action }) },
  );
}
