// Requisições à API e renovação da sessão.
import {
  clearSession,
  getAccessToken,
  getRefreshToken,
  saveSession,
} from "./sessionStorage";

const API_URL = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, "");

export interface ApiRequestOptions extends RequestInit {
  authenticated?: boolean;
  retryOnUnauthorized?: boolean;
}

interface RefreshResponse {
  accessToken: string;
  refreshToken: string;
}

let refreshRequest: Promise<string> | null = null;

// Renova o token quando a sessão ainda pode ser recuperada.
async function refreshAccessToken(): Promise<string> {
  if (refreshRequest) return refreshRequest;

  refreshRequest = (async () => {
    const refreshToken = await getRefreshToken();
    if (!refreshToken) throw new ApiError("Sessão expirada. Entre novamente.", 401);

    const response = await apiRequest<RefreshResponse>("/api/auth/refresh", {
      method: "POST",
      authenticated: false,
      retryOnUnauthorized: false,
      body: JSON.stringify({ refreshToken }),
    });
    await saveSession(response);
    return response.accessToken;
  })().finally(() => {
    refreshRequest = null;
  });

  return refreshRequest;
}

export class ApiError extends Error {
  status: number;
  data: unknown;

  constructor(
    message: string,
    status: number,
    data: unknown = null
  ) {
    super(message);

    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

function getApiUrl(path: string): string {
  if (!API_URL) {
    throw new ApiError(
      "EXPO_PUBLIC_API_URL não está configurada no .env do MOBILE.",
      0,
    );
  }

  const normalizedPath = path.startsWith("/")
    ? path
    : `/${path}`;

  if (!/^https?:\/\//i.test(API_URL)) {
    throw new ApiError("A URL da API deve começar com http:// ou https://.", 0);
  }

  return `${API_URL}${normalizedPath}`;
}

async function parseResponse(
  response: Response
): Promise<unknown> {
  const contentType = response.headers.get("content-type");

  if (response.status === 204) {
    return null;
  }

  if (contentType?.includes("application/json")) {
    return response.json();
  }

  const text = await response.text();

  return text || null;
}

function getErrorMessage(
  data: unknown,
  fallback: string
): string {
  if (
    typeof data === "object" &&
    data !== null &&
    "error" in data &&
    data.error === "Invalid request data" &&
    "details" in data &&
    Array.isArray(data.details)
  ) {
    const issues = data.details.slice(0, 3).map((issue: unknown) => {
      if (!issue || typeof issue !== "object") return null;
      const item = issue as { field?: unknown; message?: unknown };
      if (typeof item.message !== "string") return null;
      const field = typeof item.field === "string" ? item.field : "";
      return `${field ? `${field}: ` : ""}${item.message}`;
    }).filter((issue): issue is string => typeof issue === "string");

    if (issues.length) return `Revise os campos: ${issues.join("; ")}`;
  }

  if (
    typeof data === "object" &&
    data !== null &&
    "message" in data &&
    typeof data.message === "string"
  ) {
    return data.message;
  }

  if (
    typeof data === "object" &&
    data !== null &&
    "error" in data &&
    typeof data.error === "string"
  ) {
    return data.error;
  }

  return fallback;
}

// Centraliza os pedidos à API e o tratamento de erros.
export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const {
    authenticated = true,
    retryOnUnauthorized = true,
    headers,
    ...requestOptions
  } = options;

  const requestHeaders = new Headers(headers);

  if (
    requestOptions.body &&
    !requestHeaders.has("Content-Type") &&
    !(requestOptions.body instanceof FormData)
  ) {
    requestHeaders.set(
      "Content-Type",
      "application/json"
    );
  }

  if (authenticated) {
    const accessToken = await getAccessToken();

    if (!accessToken) {
      throw new ApiError(
        "Sua sessão não está disponível. Entre novamente.",
        401
      );
    }

    requestHeaders.set(
      "Authorization",
      `Bearer ${accessToken}`
    );
  }

  const url = getApiUrl(path);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  let response: Response;

  try {
    response = await fetch(url, {
      ...requestOptions,
      headers: requestHeaders,
      signal: requestOptions.signal ?? controller.signal,
    });
  } catch {
    const localNetwork = /^http:\/\/(localhost|127\.0\.0\.1|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/i.test(API_URL ?? "");
    throw new ApiError(
      controller.signal.aborted
        ? "A API demorou mais de 20 segundos para responder. Tente novamente."
        : localNetwork
          ? "O backend está configurado em um endereço de rede local. Conecte o celular à mesma rede ou configure uma URL pública HTTPS em EXPO_PUBLIC_API_URL."
          : "Não foi possível conectar à API. Verifique a conexão e se o backend está disponível.",
      0,
    );
  } finally {
    clearTimeout(timeout);
  }

  if (response.status === 401 && authenticated && retryOnUnauthorized) {
    try {
      const renewedToken = await refreshAccessToken();
      requestHeaders.set("Authorization", `Bearer ${renewedToken}`);
      return apiRequest<T>(path, {
        ...requestOptions,
        headers: requestHeaders,
        authenticated: true,
        retryOnUnauthorized: false,
      });
    } catch (error) {
      if (error instanceof ApiError && error.status === 0) throw error;
      await clearSession();
      throw new ApiError("Sessão expirada. Entre novamente.", 401);
    }
  }

  const data = await parseResponse(response);

  if (!response.ok) {
    const method = requestOptions.method ?? "GET";
    const fallback = response.status === 404
      ? `Endpoint não encontrado (${method} ${path}). Confira o backend em execução e a URL do MOBILE.`
      : `Erro na requisição (${response.status}).`;

    throw new ApiError(
      getErrorMessage(data, fallback),
      response.status,
      data
    );
  }

  return data as T;
}
