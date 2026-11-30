const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim().replace(/\/+$/, "");
const publishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
const webUrl = process.env.EXPO_PUBLIC_WEB_URL?.trim().replace(/\/+$/, "");

/**
 * POST /auth/v1/recover (Supabase Auth): solicita o mesmo e-mail de recuperação
 * usado pelo WEB. O link abre /redefinir-senha no site, que conclui a troca.
 */
export async function requestPasswordRecovery(email: string): Promise<void> {
  if (!supabaseUrl || !publishableKey || !webUrl) {
    throw new Error("Configure as variáveis públicas de recuperação de senha no MOBILE.");
  }
  if (!/^https:\/\//i.test(supabaseUrl) || !/^https:\/\//i.test(webUrl)) {
    throw new Error("A recuperação de senha exige URLs públicas HTTPS do Supabase e do WEB.");
  }

  const redirectTo = `${webUrl}/redefinir-senha`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  let response: Response;

  try {
    response = await fetch(
      `${supabaseUrl}/auth/v1/recover?redirect_to=${encodeURIComponent(redirectTo)}`,
      {
        method: "POST",
        headers: {
          apikey: publishableKey,
          Authorization: `Bearer ${publishableKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
        signal: controller.signal,
      },
    );
  } catch {
    throw new Error(
      controller.signal.aborted
        ? "O serviço demorou para responder. Tente novamente."
        : "Não foi possível conectar ao serviço de recuperação. Confira a internet.",
    );
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    if (response.status === 429) {
      throw new Error("Muitas tentativas em pouco tempo. Aguarde alguns minutos.");
    }
    throw new Error("Não foi possível solicitar a recuperação agora. Tente novamente mais tarde.");
  }
}
