// Busca, cadastro e vínculo com organizações.
import { apiRequest } from "./api";
import type { OnboardingRepresentation } from "./onboardingService";

export type RepresentationStatus = "pending" | "active" | "suspended";
export type InitiativeKind = "formal" | "independent" | "punctual";

export interface MyRepresentation {
  id: string;
  organizationId: string;
  organizationName: string;
  organizationType: OnboardingRepresentation;
  status: RepresentationStatus;
  roleCode: string | null;
  roleName: string;
}

export interface OrganizationSearchResult {
  id: string;
  name: string;
  organizationType: OnboardingRepresentation;
  city: string | null;
  state: string | null;
  description?: string | null;
  legalName?: string | null;
  cnpj?: string | null;
  areas?: string[] | null;
  initiativeKind?: InitiativeKind | null;
  membershipStatus: RepresentationStatus | null;
}

export interface CnpjAvailabilityResult {
  available: boolean;
  organization: {
    id: string;
    name: string;
    organizationType: OnboardingRepresentation;
  } | null;
}

export interface CreateRepresentationInput {
  organizationType: OnboardingRepresentation;
  name: string;
  legalName?: string;
  cnpj?: string;
  email: string;
  phone: string;
  description: string;
  cep: string;
  street: string;
  district: string;
  number: string;
  complement?: string;
  city: string;
  state: string;
  initiativeKind: InitiativeKind;
  areas: string[];
  supportTypes: string[];
}

interface RepresentationsResponse {
  representations: MyRepresentation[];
}

interface SearchResponse {
  organizations: OrganizationSearchResult[];
}

interface RepresentationResponse {
  representation: MyRepresentation;
}

// Lista os vínculos institucionais da conta.
/** GET /api/account/me/representations. Retorna os vínculos institucionais da conta. */
export async function getMyRepresentations(): Promise<MyRepresentation[]> {
  const response = await apiRequest<RepresentationsResponse>(
    "/api/account/me/representations",
  );
  return response.representations;
}

export async function searchRepresentationOrganizations(
  type: OnboardingRepresentation,
  query: string,
): Promise<OrganizationSearchResult[]> {
  const response = await apiRequest<SearchResponse>(
    `/api/account/me/representations/search?type=${encodeURIComponent(type)}&q=${encodeURIComponent(query)}`,
  );
  return response.organizations;
}

// Verifica o CNPJ antes do cadastro.
/** GET /api/account/me/representations/check-cnpj. Recebe CNPJ e retorna a verificação. */
export async function checkRepresentationCnpj(
  cnpj: string,
): Promise<CnpjAvailabilityResult> {
  return apiRequest<CnpjAvailabilityResult>(
    `/api/account/me/representations/check-cnpj?cnpj=${encodeURIComponent(cnpj)}`,
  );
}

export async function createMyRepresentation(
  input: CreateRepresentationInput,
): Promise<MyRepresentation> {
  const response = await apiRequest<RepresentationResponse>(
    "/api/account/me/representations",
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
  return response.representation;
}

// Solicita o vínculo com uma organização.
/** POST /api/account/me/representations/request. Envia pedido de vínculo; retorna resultado da solicitação. */
export async function requestMyRepresentation(
  organizationId: string,
): Promise<MyRepresentation> {
  const response = await apiRequest<RepresentationResponse>(
    "/api/account/me/representations/request",
    {
      method: "POST",
      body: JSON.stringify({ organizationId }),
    },
  );
  return response.representation;
}

export async function cancelMyRepresentationRequest(
  representationId: string,
): Promise<void> {
  await apiRequest<void>(
    `/api/account/me/representations/request/${encodeURIComponent(representationId)}`,
    { method: "DELETE" },
  );
}
