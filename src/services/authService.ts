// Cadastro, login e encerramento da sessão.
import { apiRequest } from "./api";
import {
  clearSession,
  saveSession,
} from "./sessionStorage";


export interface LoginCredentials {
  email: string;
  password: string;
  rememberMe?: boolean;
}

export interface RegisterCredentials {
  name: string;
  email: string;
  password: string;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  username?: string | null;
  avatarUrl?: string | null;
}

interface LoginApiResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn?: number;
  user: AuthUser;
}

interface RegisterApiResponse {
  message: string;
  user: Pick<AuthUser, "id" | "name">;
}

interface MeApiResponse {
  user: AuthUser;
}

export interface LoginResult {
  user: AuthUser;
  expiresIn?: number;
}


// Envia os dados para criar a conta.
/** POST /api/auth/register. Recebe nome, e-mail e senha; retorna identificação da conta criada. Não salva sessão. */
export async function register(
  credentials: RegisterCredentials,
): Promise<Pick<AuthUser, "id" | "name">> {
  const response =
    await apiRequest<RegisterApiResponse>(
      "/api/auth/register",
      {
        method: "POST",
        authenticated: false,
        body: JSON.stringify({
          name: credentials.name.trim(),
          email: credentials.email
            .trim()
            .toLowerCase(),
          password: credentials.password,
        }),
      },
    );

  return response.user;
}


// Salva os tokens recebidos após o login.
/** POST /api/auth/login. Recebe e-mail e senha; retorna usuário e tokens. A opção lembrar controla a persistência local. */
export async function login(
  credentials: LoginCredentials,
): Promise<LoginResult> {
  const response =
    await apiRequest<LoginApiResponse>(
      "/api/auth/login",
      {
        method: "POST",
        authenticated: false,
        body: JSON.stringify({
          email: credentials.email
            .trim()
            .toLowerCase(),
          password: credentials.password,
        }),
      },
    );

  await saveSession(
    {
      accessToken: response.accessToken,
      refreshToken: response.refreshToken,
    },
    credentials.rememberMe ?? false,
  );

  return {
    user: response.user,
    expiresIn: response.expiresIn,
  };
}


/** GET /api/auth/me. Usa o token da sessão e retorna o usuário autenticado. */
export async function getCurrentUser(): Promise<AuthUser> {
  const response =
    await apiRequest<MeApiResponse>(
      "/api/auth/me",
    );

  return response.user;
}


// Limpa a sessão ao sair.
/** POST /api/auth/logout. Encerra a sessão no servidor e remove os tokens locais mesmo se a requisição falhar. */
export async function logout(): Promise<void> {
  try {
    await apiRequest<void>("/api/auth/logout", {
      method: "POST",
      retryOnUnauthorized: false,
    });
  } finally {
    await clearSession();
  }
}
