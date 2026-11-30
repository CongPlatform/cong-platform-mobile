// Análise de força e segurança da senha.
export const MIN_PASSWORD_LENGTH = 10;
export const MIN_PASSWORD_TIER = 2;

const COMMON_PASSWORDS = [
  "password",
  "passwd",
  "senha",
  "qwerty",
  "123456",
  "123456789",
  "abc123",
  "admin",
  "welcome",
  "bemvindo",
  "letmein",
  "iloveyou",
  "secret",
  "cong123",
];

const PREDICTABLE_RUNS =
  /0123|1234|2345|3456|4567|5678|6789|abcd|bcde|cdef|qwer|wert|asdf|sdfg|zxcv/i;

const DISALLOWED_PASSWORDS = new Set(["cachorro-verde-na-praia-2026"]);

export type PasswordTier = 0 | 1 | 2 | 3 | 4;

export interface PasswordIdentityContext {
  fullName?: string;
  email?: string;
  username?: string | null;
}

export interface PasswordStrengthAnalysis {
  bits: number;
  tier: PasswordTier;
  label: string;
  message: string;
  personalInfoDetected: boolean;
  commonPatternDetected: boolean;
  isAcceptable: boolean;
}

const LABELS = [
  "Muito fraca",
  "Fraca",
  "Aceitável",
  "Forte",
  "Muito forte",
] as const;

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function levenshteinDistance(a: string, b: string) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const previous = Array.from({ length: b.length + 1 }, (_, index) => index);

  for (let i = 1; i <= a.length; i += 1) {
    let diagonal = previous[0];
    previous[0] = i;

    for (let j = 1; j <= b.length; j += 1) {
      const old = previous[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      previous[j] = Math.min(
        previous[j] + 1,
        previous[j - 1] + 1,
        diagonal + cost,
      );
      diagonal = old;
    }
  }

  return previous[b.length];
}

function similarity(a: string, b: string) {
  if (!a || !b) return 0;
  const distance = levenshteinDistance(a, b);
  return 1 - distance / Math.max(a.length, b.length);
}

function identityCandidates(context: PasswordIdentityContext) {
  const fullName = context.fullName?.trim() ?? "";
  const emailLocal = context.email?.split("@")[0] ?? "";
  const username = context.username ?? "";

  const tokens = [
    ...fullName.split(/\s+/),
    ...emailLocal.split(/[._-]+/),
    username,
  ]
    .map(normalize)
    .filter((value) => value.length >= 4);

  const composites = [
    normalize(fullName),
    normalize(emailLocal),
    normalize(username),
  ].filter((value) => value.length >= 6);

  return {
    tokens: Array.from(new Set(tokens)),
    composites: Array.from(new Set(composites)),
  };
}

function detectsPersonalInfo(
  password: string,
  context: PasswordIdentityContext,
) {
  const normalizedPassword = normalize(password);
  if (normalizedPassword.length < 6) return false;

  const { tokens, composites } = identityCandidates(context);

  for (const candidate of composites) {
    if (
      normalizedPassword.includes(candidate)
      || candidate.includes(normalizedPassword)
      || similarity(normalizedPassword, candidate) >= 0.78
    ) {
      return true;
    }
  }

  const matchedTokens = tokens.filter((token) => {
    if (normalizedPassword.includes(token)) return true;

    if (token.length >= 5 && normalizedPassword.length >= token.length) {
      for (let index = 0; index <= normalizedPassword.length - token.length; index += 1) {
        const slice = normalizedPassword.slice(index, index + token.length);
        if (similarity(slice, token) >= 0.82) return true;
      }
    }

    return false;
  });

  return matchedTokens.length >= 2;
}

// Verifica padrões fracos e dados pessoais na senha.
export function analysePasswordStrength(
  password: string,
  context: PasswordIdentityContext = {},
): PasswordStrengthAnalysis {
  if (!password) {
    return {
      bits: 0,
      tier: 0,
      label: LABELS[0],
      message: "Digite uma senha para avaliarmos a resistência.",
      personalInfoDetected: false,
      commonPatternDetected: false,
      isAcceptable: false,
    };
  }

  let pool = 0;
  if (/[a-zà-ÿ]/.test(password)) pool += 26;
  if (/[A-ZÀ-Ý]/.test(password)) pool += 26;
  if (/\d/.test(password)) pool += 10;
  if (/[^A-Za-zÀ-ÿ0-9]/.test(password)) pool += 33;

  let bits = password.length * Math.log2(pool || 1);
  const normalizedPassword = password.toLowerCase();
  let commonPatternDetected = false;

  if (COMMON_PASSWORDS.some((word) => normalizedPassword.includes(word))) {
    bits *= 0.34;
    commonPatternDetected = true;
  }

  if (/^\d+$/.test(password)) {
    bits *= 0.5;
    commonPatternDetected = true;
  }

  if (PREDICTABLE_RUNS.test(normalizedPassword)) {
    bits *= 0.6;
    commonPatternDetected = true;
  }

  if (/(.)\1{2,}/.test(password)) {
    bits *= 0.78;
    commonPatternDetected = true;
  }

  if (/^[A-ZÀ-Ý]?[a-zà-ÿ]+\d{0,4}[!@#$%&*?]?$/u.test(password)) {
    bits *= 0.72;
  }

  const personalInfoDetected = detectsPersonalInfo(password, context);
  if (personalInfoDetected) {
    bits = Math.min(bits * 0.22, 32);
  }

  if (DISALLOWED_PASSWORDS.has(normalizedPassword.trim())) {
    bits = 0;
    commonPatternDetected = true;
  }

  let tier: PasswordTier =
    bits < 1 ? 0 : bits < 38 ? 1 : bits < 62 ? 2 : bits < 84 ? 3 : 4;

  if (personalInfoDetected) tier = 0;

  const longEnough = password.length >= MIN_PASSWORD_LENGTH;
  const isAcceptable =
    longEnough
    && tier >= MIN_PASSWORD_TIER
    && !personalInfoDetected
    && !DISALLOWED_PASSWORDS.has(normalizedPassword.trim());

  let message: string;

  if (!longEnough) {
    message = `Use pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`;
  } else if (personalInfoDetected) {
    message =
      "Evite usar seu nome, sobrenome, usuário ou e-mail. Isso deixa a senha fácil de adivinhar.";
  } else if (DISALLOWED_PASSWORDS.has(normalizedPassword.trim())) {
    message = "Não use a senha de exemplo da CONG. Crie uma combinação própria.";
  } else if (tier < MIN_PASSWORD_TIER) {
    message =
      "Essa combinação ainda é previsível. Prefira uma frase maior ou palavras menos óbvias.";
  } else if (tier === 2) {
    message = "Boa base. A senha já tem resistência aceitável.";
  } else if (tier === 3) {
    message = "Boa senha. Ela está difícil de adivinhar.";
  } else {
    message = "Ótima senha. A combinação está bem resistente.";
  }

  return {
    bits,
    tier,
    label: LABELS[tier],
    message,
    personalInfoDetected,
    commonPatternDetected,
    isAcceptable,
  };
}
