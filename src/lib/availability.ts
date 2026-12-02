/**
 * Motor de disponibilidade — função pura (sem banco), testável isoladamente.
 *
 * Regras aplicadas:
 *  - dia de funcionamento da barbearia (schedules com professional_id nulo);
 *  - jornada individual do profissional, quando cadastrada (interseção com a da barbearia);
 *  - intervalos/almoço da barbearia e do profissional;
 *  - duração do serviço (o atendimento precisa terminar até o fechamento);
 *  - agendamentos existentes (pendentes/confirmados) e horários bloqueados;
 *  - antecedência mínima e janela máxima de agendamento.
 */
import type { Schedule, Slot } from "./types";
import { addDays, minutesToTime, timeToMinutes, toLocalDateString, weekdayOf, zonedToUtc } from "./time";

export type Interval = { start: Date; end: Date };

export type AvailabilityInput = {
  date: string; // YYYY-MM-DD no fuso da barbearia
  timezone: string;
  businessSchedules: Schedule[]; // professional_id nulo
  professionalSchedules: Schedule[]; // vazio = segue o horário da barbearia
  durationMinutes: number;
  slotIntervalMinutes: number;
  busy: Interval[]; // agendamentos ativos + bloqueios
  now: Date;
  minAdvanceMinutes: number;
  maxAdvanceDays: number;
};

export type DayWindow = {
  open: number;
  close: number;
  breaks: Array<[number, number]>;
};

export type AvailabilityResult = {
  date: string;
  open: boolean;
  reason?: "closed" | "professional_off" | "past" | "too_far";
  window?: { open: string; close: string };
  slots: Slot[];
};

/** Calcula a janela de trabalho de um dia, ou null se não houver atendimento. */
export function resolveDayWindow(
  weekday: number,
  businessSchedules: Schedule[],
  professionalSchedules: Schedule[],
): { window: DayWindow | null; reason?: "closed" | "professional_off" } {
  const biz = businessSchedules.find((s) => s.weekday === weekday);
  if (!biz || !biz.is_open || !biz.open_time || !biz.close_time) return { window: null, reason: "closed" };

  let open = timeToMinutes(biz.open_time);
  let close = timeToMinutes(biz.close_time);
  const breaks: Array<[number, number]> = [];
  if (biz.break_start && biz.break_end) breaks.push([timeToMinutes(biz.break_start), timeToMinutes(biz.break_end)]);

  if (professionalSchedules.length > 0) {
    const pro = professionalSchedules.find((s) => s.weekday === weekday);
    if (!pro || !pro.is_open || !pro.open_time || !pro.close_time) return { window: null, reason: "professional_off" };
    open = Math.max(open, timeToMinutes(pro.open_time));
    close = Math.min(close, timeToMinutes(pro.close_time));
    if (pro.break_start && pro.break_end) breaks.push([timeToMinutes(pro.break_start), timeToMinutes(pro.break_end)]);
  }

  if (open >= close) return { window: null, reason: "professional_off" };
  return { window: { open, close, breaks } };
}

function overlaps(aStart: number, aEnd: number, bStart: number, bEnd: number) {
  return aStart < bEnd && bStart < aEnd;
}

export function computeAvailability(input: AvailabilityInput): AvailabilityResult {
  const { date, timezone } = input;
  const today = toLocalDateString(input.now, timezone);

  if (date < today) return { date, open: false, reason: "past", slots: [] };
  if (date > addDays(today, input.maxAdvanceDays)) return { date, open: false, reason: "too_far", slots: [] };

  const { window, reason } = resolveDayWindow(weekdayOf(date), input.businessSchedules, input.professionalSchedules);
  if (!window) return { date, open: false, reason, slots: [] };

  const earliest = input.now.getTime() + input.minAdvanceMinutes * 60_000;
  const step = Math.max(5, input.slotIntervalMinutes);
  const duration = input.durationMinutes;
  const slots: Slot[] = [];

  for (let t = window.open; t + duration <= window.close; t += step) {
    const end = t + duration;
    // horários dentro do almoço/intervalo não são exibidos
    if (window.breaks.some(([bs, be]) => overlaps(t, end, bs, be))) continue;

    const startUtc = zonedToUtc(date, t, timezone);
    const endUtc = new Date(startUtc.getTime() + duration * 60_000);

    const tooSoon = startUtc.getTime() < earliest;
    const conflict = input.busy.some(
      (b) => startUtc.getTime() < b.end.getTime() && b.start.getTime() < endUtc.getTime(),
    );

    slots.push({ time: minutesToTime(t), starts_at: startUtc.toISOString(), available: !tooSoon && !conflict });
  }

  return {
    date,
    open: true,
    window: { open: minutesToTime(window.open), close: minutesToTime(window.close) },
    slots,
  };
}
