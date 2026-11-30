// Cliente auxiliar de requisições ao Supabase.
import { ApiError } from "./api";
import { getAccessToken } from "./sessionStorage";

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim().replace(/\/+$/, "");
const SUPABASE_PUBLISHABLE_KEY =
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();

interface RestOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE" | "HEAD";
  body?: unknown;
  prefer?: string;
  headers?: Record<string, string>;
  useSessionIfSupabase?: boolean;
}

interface RawResponse<T> {
  data: T;
  response: Response;
}

function requireConfig() {
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) {
    throw new ApiError(
      "Configure EXPO_PUBLIC_SUPABASE_URL e EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY no .env do MOBILE.",
      0,
    );
  }

  return {
    url: SUPABASE_URL,
    publishableKey: SUPABASE_PUBLISHABLE_KEY,
  };
}

async function parseResponse(response: Response): Promise<unknown> {
  if (response.status === 204 || response.status === 205) return null;

  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    return response.json();
  }

  const text = await response.text();
  return text || null;
}

function getErrorMessage(data: unknown, fallback: string): string {
  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>;
    const candidate =
      record.message ??
      record.msg ??
      record.error_description ??
      record.error ??
      record.hint;

    if (typeof candidate === "string" && candidate.trim()) {
      return candidate;
    }
  }

  if (typeof data === "string" && data.trim()) return data;
  return fallback;
}

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;

  try {
    const normalized = parts[1]
      .replace(/-/g, "+")
      .replace(/_/g, "/")
      .padEnd(Math.ceil(parts[1].length / 4) * 4, "=");

    const decoder = (globalThis as unknown as { atob?: (value: string) => string }).atob;
    if (!decoder) return null;

    return JSON.parse(decoder(normalized)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

async function getSupabaseSessionToken(): Promise<string | null> {
  const token = await getAccessToken();
  if (!token) return null;

  const payload = decodeJwtPayload(token);
  if (!payload) return null;

  // O backend da CONG pode usar JWT próprio. Só enviamos o token ao
  // Supabase quando ele realmente aparenta ser um JWT emitido pelo Supabase.
  const role = typeof payload.role === "string" ? payload.role : "";
  const issuer = typeof payload.iss === "string" ? payload.iss : "";
  const { url } = requireConfig();
  const host = url.replace(/^https?:\/\//, "").split("/")[0];

  if (role === "authenticated" || (issuer && issuer.includes(host))) {
    return token;
  }

  return null;
}

async function request<T>(path: string, options: RestOptions = {}): Promise<RawResponse<T>> {
  const {
    method = "GET",
    body,
    prefer,
    headers = {},
    useSessionIfSupabase = true,
  } = options;

  const { url, publishableKey } = requireConfig();
  const requestHeaders: Record<string, string> = {
    apikey: publishableKey,
    ...headers,
  };

  if (useSessionIfSupabase) {
    const supabaseSessionToken = await getSupabaseSessionToken();
    if (supabaseSessionToken) {
      requestHeaders.Authorization = `Bearer ${supabaseSessionToken}`;
    }
  }

  if (body !== undefined) requestHeaders["Content-Type"] = "application/json";
  if (prefer) requestHeaders.Prefer = prefer;

  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const endpoint = `${url}/rest/v1${normalizedPath}`;

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method,
      headers: requestHeaders,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError("Não foi possível conectar ao Supabase.", 0);
  }

  const data = (await parseResponse(response)) as T;

  if (!response.ok) {
    const rawMessage = getErrorMessage(data, `Erro do Supabase (${response.status}).`);
    const lower = rawMessage.toLowerCase();
    const code =
      data && typeof data === "object"
        ? String((data as Record<string, unknown>).code ?? "")
        : "";

    if (code === "PGRST002" || lower.includes("schema cache")) {
      throw new ApiError(
        "A Data API do Supabase não conseguiu carregar o schema do banco (PGRST002). A URL/chave chegaram ao Supabase, mas o serviço REST do projeto ainda não consegue consultar o banco. Recarregue o schema/Data API no painel do Supabase e tente novamente.",
        response.status,
        data,
      );
    }

    const permissionProblem =
      response.status === 401 ||
      response.status === 403 ||
      lower.includes("row-level security") ||
      lower.includes("permission denied") ||
      lower.includes("rls");

    throw new ApiError(
      permissionProblem
        ? "A conexão com o Supabase funcionou, mas esta operação não está liberada para sua sessão. Confira se as migrations do CONG Mobile foram aplicadas e se sua conta possui a permissão necessária."
        : rawMessage,
      response.status,
      data,
    );
  }

  return { data, response };
}

export async function supabaseRestRequest<T>(
  path: string,
  options: RestOptions = {},
): Promise<T> {
  return (await request<T>(path, options)).data;
}

export async function supabaseRestCount(path: string): Promise<number> {
  const { response } = await request<null>(path, {
    method: "HEAD",
    prefer: "count=exact",
  });

  const range = response.headers.get("content-range");
  const total = range?.split("/")[1];
  return total && total !== "*" ? Number(total) || 0 : 0;
}

export async function supabaseRpcRequest<T>(
  functionName: string,
  params: Record<string, unknown> = {},
): Promise<T> {
  return supabaseRestRequest<T>(`/rpc/${functionName}`, {
    method: "POST",
    body: params,
  });
}

export function inFilter(values: string[]): string {
  return `(${values.map((value) => encodeURIComponent(value)).join(",")})`;
}

export function createUuid(): string {
  const cryptoObject = (
    globalThis as unknown as {
      crypto?: {
        randomUUID?: () => string;
        getRandomValues?: (array: Uint8Array) => Uint8Array;
      };
    }
  ).crypto;

  if (cryptoObject?.randomUUID) return cryptoObject.randomUUID();

  const bytes = new Uint8Array(16);
  if (cryptoObject?.getRandomValues) {
    cryptoObject.getRandomValues(bytes);
  } else {
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = Math.floor(Math.random() * 256);
    }
  }

  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  const hex = Array.from(bytes, (value) =>
    value.toString(16).padStart(2, "0"),
  ).join("");

  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
