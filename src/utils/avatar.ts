// Endereço padrão de avatar quando não há foto.
export interface AvatarSource {
  id: string;
  username?: string | null;
  name: string;
}

const DICEBEAR_API_VERSION = "10.x";
const DEFAULT_AVATAR_STYLE = "personas";

/**
 * Mesma API, estilo, seed e parâmetros usados pelo WEB da CONG.
 * O MOBILE pede PNG em vez de SVG para manter compatibilidade nativa.
 */
export function buildDefaultAvatarUrl(account: AvatarSource): string {
  const seed = account.username?.trim() || account.name.trim() || account.id;
  const parameters = new URLSearchParams({
    seed,
    radius: "50",
    backgroundType: "gradientLinear",
  });

  return (
    `https://api.dicebear.com/${DICEBEAR_API_VERSION}/` +
    `${DEFAULT_AVATAR_STYLE}/png?${parameters.toString()}`
  );
}
