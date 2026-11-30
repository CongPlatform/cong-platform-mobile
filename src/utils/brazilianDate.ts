// Conversões e validações de datas brasileiras.
export function maskBrazilianDate(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

function parseParts(value: string) {
  const match = value.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return null;

  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);

  if (year < 1900 || year > 2200 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  const probe = new Date(year, month - 1, day, 12, 0, 0, 0);
  if (
    probe.getFullYear() !== year ||
    probe.getMonth() !== month - 1 ||
    probe.getDate() !== day
  ) {
    return null;
  }

  return { day, month, year };
}

export function isValidBrazilianDate(value: string): boolean {
  return parseParts(value) !== null;
}

// Converte uma data brasileira para o formato ISO.
export function brazilianDateToIsoDate(value: string): string | null {
  const parts = parseParts(value);
  if (!parts) return null;
  const day = String(parts.day).padStart(2, "0");
  const month = String(parts.month).padStart(2, "0");
  return `${parts.year}-${month}-${day}`;
}

// Exibe uma data ISO no formato brasileiro.
export function isoDateToBrazilian(value?: string | null): string {
  if (!value) return "";
  const match = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return "";
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export function todayBrazilian(): string {
  const now = new Date();
  const day = String(now.getDate()).padStart(2, "0");
  const month = String(now.getMonth() + 1).padStart(2, "0");
  return `${day}/${month}/${now.getFullYear()}`;
}

export function brazilianDateTimeToIso(
  dateValue: string,
  timeValue: string,
): string | null {
  const parts = parseParts(dateValue);
  if (!parts) return null;

  const time = timeValue.trim();
  const timeMatch = time.match(/^([01]\d|2[0-3]):([0-5]\d)$/);
  if (!timeMatch) return null;

  const hours = Number(timeMatch[1]);
  const minutes = Number(timeMatch[2]);
  const result = new Date(
    parts.year,
    parts.month - 1,
    parts.day,
    hours,
    minutes,
    0,
    0,
  );

  if (
    result.getFullYear() !== parts.year ||
    result.getMonth() !== parts.month - 1 ||
    result.getDate() !== parts.day ||
    result.getHours() !== hours ||
    result.getMinutes() !== minutes
  ) {
    return null;
  }

  return result.toISOString();
}

// O horário de 12h é apenas uma referência técnica da data, não um prazo escolhido.
export function brazilianDateToTaskDueIso(dateValue: string): string | null {
  const isoDate = brazilianDateToIsoDate(dateValue);
  if (!isoDate) return null;
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(year, month - 1, day, 12, 0, 0).toISOString();
}

export function isoToBrazilianDateTime(value?: string | null): {
  date: string;
  time: string;
} {
  if (!value) return { date: "", time: "" };

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return { date: "", time: "" };

  const day = String(parsed.getDate()).padStart(2, "0");
  const month = String(parsed.getMonth() + 1).padStart(2, "0");
  const hours = String(parsed.getHours()).padStart(2, "0");
  const minutes = String(parsed.getMinutes()).padStart(2, "0");

  return {
    date: `${day}/${month}/${parsed.getFullYear()}`,
    time: `${hours}:${minutes}`,
  };
}

export function formatBrazilianDateTime(value?: string | null): string {
  if (!value) return "";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "";

  return parsed.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
