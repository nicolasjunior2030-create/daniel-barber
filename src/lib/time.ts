/**
 * Utilitários de data/hora com fuso horário explícito (padrão: America/Fortaleza,
 * usado em Natal-RN). Não depende de bibliotecas externas.
 */

export const DEFAULT_TZ = "America/Fortaleza";

const dtfCache = new Map<string, Intl.DateTimeFormat>();

function getFormatter(tz: string) {
  let f = dtfCache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      weekday: "short",
    });
    dtfCache.set(tz, f);
  }
  return f;
}

const WEEKDAYS: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

export type ZonedParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  weekday: number;
};

export function zonedParts(date: Date, tz: string = DEFAULT_TZ): ZonedParts {
  const parts = getFormatter(tz).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "0";
  return {
    year: Number(get("year")),
    month: Number(get("month")),
    day: Number(get("day")),
    hour: Number(get("hour")) % 24,
    minute: Number(get("minute")),
    second: Number(get("second")),
    weekday: WEEKDAYS[get("weekday")] ?? 0,
  };
}

/** Diferença (ms) entre o horário local do fuso e UTC para um instante. */
function tzOffsetMs(date: Date, tz: string): number {
  const p = zonedParts(date, tz);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}

/** Converte uma data local (YYYY-MM-DD) + minutos desde a meia-noite, no fuso, para UTC. */
export function zonedToUtc(dateStr: string, minutes: number, tz: string = DEFAULT_TZ): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  const guess = Date.UTC(y, m - 1, d, 0, minutes, 0);
  let result = guess - tzOffsetMs(new Date(guess), tz);
  // segunda passada corrige transições de horário de verão
  result = guess - tzOffsetMs(new Date(result), tz);
  return new Date(result);
}

/** Data local (YYYY-MM-DD) de um instante no fuso. */
export function toLocalDateString(date: Date, tz: string = DEFAULT_TZ): string {
  const p = zonedParts(date, tz);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

/** Minutos desde a meia-noite (horário local) de um instante. */
export function toLocalMinutes(date: Date, tz: string = DEFAULT_TZ): number {
  const p = zonedParts(date, tz);
  return p.hour * 60 + p.minute;
}

export function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/** "08:30" | "08:30:00" -> 510 */
export function timeToMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + (m || 0);
}

/** 510 -> "08:30" */
export function minutesToTime(min: number): string {
  return `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
}

/** Dia da semana (0=domingo) de uma data YYYY-MM-DD (independe de fuso). */
export function weekdayOf(dateStr: string): number {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** Soma dias a uma data YYYY-MM-DD. */
export function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

export function isValidDateString(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export const WEEKDAY_NAMES = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
export const WEEKDAY_SHORT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
export const MONTH_NAMES = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];

/** "2026-12-05" -> "sábado, 5 de dezembro" */
export function formatLongDate(dateStr: string): string {
  const [, m, d] = dateStr.split("-").map(Number);
  return `${WEEKDAY_NAMES[weekdayOf(dateStr)].toLowerCase()}, ${d} de ${MONTH_NAMES[m - 1]}`;
}

/** Formata um instante como "sáb, 05/12 às 09:30" no fuso informado. */
export function formatDateTime(iso: string | Date, tz: string = DEFAULT_TZ): string {
  const date = typeof iso === "string" ? new Date(iso) : iso;
  const p = zonedParts(date, tz);
  return `${WEEKDAY_SHORT[p.weekday].toLowerCase()}, ${pad(p.day)}/${pad(p.month)} às ${pad(p.hour)}:${pad(p.minute)}`;
}
