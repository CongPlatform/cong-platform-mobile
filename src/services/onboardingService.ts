// Salvamento das etapas do primeiro acesso.
import { apiRequest } from "./api";


export interface OnboardingIdentityInput {
  displayName: string;
  pronouns: string | null;
  username: string;
}

export type OnboardingRepresentation =
  | "ngo"
  | "company";

export type CollaborationRole =
  | "developer"
  | "designer"
  | "translator"
  | "volunteer";

export interface OnboardingParticipationInput {
  roles: CollaborationRole[];
  representations: OnboardingRepresentation[];
}

interface MessageResponse {
  message: string;
}


/** PATCH /api/account/me/onboarding/identity. Envia nome, pronome e nome de usuário; confirma o salvamento. */
export async function saveOnboardingIdentity(
  input: OnboardingIdentityInput,
): Promise<void> {
  await apiRequest<MessageResponse>(
    "/api/account/me/onboarding/identity",
    {
      method: "PATCH",
      body: JSON.stringify(input),
    },
  );
}


/** PUT /api/account/me/onboarding/participation. Envia os papéis e representações selecionados; confirma o salvamento. */
export async function saveOnboardingParticipation(
  input: OnboardingParticipationInput,
): Promise<void> {
  await apiRequest<MessageResponse>(
    "/api/account/me/onboarding/participation",
    {
      method: "PUT",
      body: JSON.stringify({
        roles: input.roles,
        representations:
          input.representations,
      }),
    },
  );
}


/** POST /api/account/me/onboarding/complete. Finaliza o primeiro acesso; retorna confirmação do servidor. */
export async function completeOnboarding(): Promise<void> {
  await apiRequest<MessageResponse>(
    "/api/account/me/onboarding/complete",
    {
      method: "POST",
      body: JSON.stringify({}),
    },
  );
}