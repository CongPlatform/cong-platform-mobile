// Identificação do usuário nas consultas da comunidade.
import { ApiError } from "./api";
import { getMyAccount } from "./accountService";

let cachedCommunityUserId: string | undefined;

export function clearCommunityIdentityCache(): void {
  cachedCommunityUserId = undefined;
}

// Resolve a identificação do usuário para a comunidade.
export function resolveCommunityUserId(required: true): Promise<string>;
export function resolveCommunityUserId(required?: false): Promise<string | null>;
export async function resolveCommunityUserId(required = true): Promise<string | null> {
  if (cachedCommunityUserId) return cachedCommunityUserId;

  try {
    // A API devolve o ID da conta autenticada. Não consultamos public.users
    // diretamente, porque a identidade já foi validada no backend.
    const account = await getMyAccount();
    if (account.id) {
      cachedCommunityUserId = account.id;
      return account.id;
    }
  } catch (error) {
    if (required) throw error;
  }

  if (required) {
    throw new ApiError("Não foi possível identificar sua conta na API do CONG.", 409);
  }
  return null;
}
