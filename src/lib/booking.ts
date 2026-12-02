import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { ApiError, fromDbError } from "@/lib/api";
import { computeAvailability, type AvailabilityResult, type Interval } from "@/lib/availability";
import { createServiceClient } from "@/lib/supabase/admin";
import { addDays, toLocalDateString, zonedToUtc } from "@/lib/time";
import type { BusinessSettings, Schedule } from "@/lib/types";

const ACTIVE_STATUSES = ["pending", "confirmed"];

export function generateManageToken() {
  const token = randomBytes(24).toString("base64url");
  return { token, hash: hashToken(token) };
}

export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function getSettings(): Promise<BusinessSettings> {
  const db = createServiceClient();
  const { data, error } = await db.from("business_settings").select("*").eq("id", 1).single();
  if (error) throw fromDbError(error);
  return data as BusinessSettings;
}

export type BookingContext = {
  settings: BusinessSettings;
  service: { id: string; name: string; duration_minutes: number; price_cents: number | null };
  professional: { id: string; name: string };
  durationMinutes: number;
  priceCents: number | null;
  businessSchedules: Schedule[];
  professionalSchedules: Schedule[];
};

/** Carrega e valida serviço + profissional (ambos ativos e vinculados). */
export async function getBookingContext(serviceId: string, professionalId: string): Promise<BookingContext> {
  const db = createServiceClient();
  const [settingsRes, serviceRes, proRes, linkRes, schedRes] = await Promise.all([
    db.from("business_settings").select("*").eq("id", 1).single(),
    db.from("services").select("id, name, duration_minutes, price_cents, is_active").eq("id", serviceId).maybeSingle(),
    db.from("professionals").select("id, name, is_active").eq("id", professionalId).maybeSingle(),
    db
      .from("professional_services")
      .select("price_cents, duration_minutes")
      .eq("service_id", serviceId)
      .eq("professional_id", professionalId)
      .maybeSingle(),
    db
      .from("schedules")
      .select("*")
      .or(`professional_id.is.null,professional_id.eq.${professionalId}`),
  ]);

  for (const r of [settingsRes, serviceRes, proRes, linkRes, schedRes]) if (r.error) throw fromDbError(r.error);
  if (!serviceRes.data || !serviceRes.data.is_active) throw new ApiError(404, "SERVICE_NOT_FOUND", "Serviço não encontrado.");
  if (!proRes.data || !proRes.data.is_active) throw new ApiError(404, "PROFESSIONAL_NOT_FOUND", "Profissional não encontrado.");
  if (!linkRes.data) throw new ApiError(422, "SERVICE_NOT_OFFERED", "Este profissional não realiza o serviço escolhido.");

  const schedules = (schedRes.data || []) as Schedule[];
  return {
    settings: settingsRes.data as BusinessSettings,
    service: serviceRes.data,
    professional: proRes.data,
    durationMinutes: linkRes.data.duration_minutes ?? serviceRes.data.duration_minutes,
    priceCents: linkRes.data.price_cents ?? serviceRes.data.price_cents,
    businessSchedules: schedules.filter((s) => s.professional_id === null),
    professionalSchedules: schedules.filter((s) => s.professional_id === professionalId),
  };
}

/** Intervalos ocupados (agendamentos ativos + bloqueios) de um profissional num dia. */
async function getBusyIntervals(professionalId: string, date: string, tz: string, excludeAppointmentId?: string) {
  const db = createServiceClient();
  // margem de um dia para cobrir qualquer fuso
  const from = zonedToUtc(addDays(date, -1), 0, tz).toISOString();
  const to = zonedToUtc(addDays(date, 2), 0, tz).toISOString();

  let apptQuery = db
    .from("appointments")
    .select("id, starts_at, ends_at")
    .eq("professional_id", professionalId)
    .in("status", ACTIVE_STATUSES)
    .lt("starts_at", to)
    .gt("ends_at", from);
  if (excludeAppointmentId) apptQuery = apptQuery.neq("id", excludeAppointmentId);

  const [appts, blocks] = await Promise.all([
    apptQuery,
    db
      .from("blocked_times")
      .select("starts_at, ends_at")
      .or(`professional_id.is.null,professional_id.eq.${professionalId}`)
      .lt("starts_at", to)
      .gt("ends_at", from),
  ]);
  if (appts.error) throw fromDbError(appts.error);
  if (blocks.error) throw fromDbError(blocks.error);

  const busy: Interval[] = [...(appts.data || []), ...(blocks.data || [])].map((r) => ({
    start: new Date(r.starts_at),
    end: new Date(r.ends_at),
  }));
  return busy;
}

export async function getAvailability(
  ctx: BookingContext,
  date: string,
  opts: { excludeAppointmentId?: string; ignoreAdvanceRules?: boolean; now?: Date } = {},
): Promise<AvailabilityResult> {
  const tz = ctx.settings.timezone;
  const busy = await getBusyIntervals(ctx.professional.id, date, tz, opts.excludeAppointmentId);
  return computeAvailability({
    date,
    timezone: tz,
    businessSchedules: ctx.businessSchedules,
    professionalSchedules: ctx.professionalSchedules,
    durationMinutes: ctx.durationMinutes,
    slotIntervalMinutes: ctx.settings.slot_interval_minutes,
    busy,
    now: opts.now ?? new Date(),
    minAdvanceMinutes: opts.ignoreAdvanceRules ? 0 : ctx.settings.min_advance_minutes,
    maxAdvanceDays: opts.ignoreAdvanceRules ? 365 : ctx.settings.max_advance_days,
  });
}

/** Garante que o horário pedido é um horário válido e livre. Retorna início/fim. */
export async function assertSlotAvailable(
  ctx: BookingContext,
  startsAtIso: string,
  opts: { excludeAppointmentId?: string; ignoreAdvanceRules?: boolean } = {},
) {
  const start = new Date(startsAtIso);
  if (Number.isNaN(start.getTime())) throw new ApiError(422, "INVALID_DATE", "Data/hora inválida.");
  const date = toLocalDateString(start, ctx.settings.timezone);
  const availability = await getAvailability(ctx, date, opts);
  const slot = availability.slots.find((s) => new Date(s.starts_at).getTime() === start.getTime());
  if (!slot) throw new ApiError(422, "INVALID_SLOT", "Horário fora do expediente ou da grade de horários.");
  if (!slot.available) throw new ApiError(409, "SLOT_TAKEN", "Este horário não está mais disponível. Escolha outro horário.");
  return { start, end: new Date(start.getTime() + ctx.durationMinutes * 60_000) };
}

export async function createAppointment(input: {
  ctx: BookingContext;
  startsAt: string;
  customerName: string;
  customerPhone: string;
  customerNotes: string | null;
  status: "pending" | "confirmed";
  source: "site" | "admin" | "whatsapp";
  ignoreAdvanceRules?: boolean;
}) {
  const { start, end } = await assertSlotAvailable(input.ctx, input.startsAt, {
    ignoreAdvanceRules: input.ignoreAdvanceRules,
  });
  const { token, hash } = generateManageToken();
  const db = createServiceClient();
  const { data: id, error } = await db.rpc("book_appointment", {
    p_customer_name: input.customerName,
    p_customer_phone: input.customerPhone,
    p_professional_id: input.ctx.professional.id,
    p_service_id: input.ctx.service.id,
    p_starts_at: start.toISOString(),
    p_ends_at: end.toISOString(),
    p_price_cents: input.ctx.priceCents,
    p_status: input.status,
    p_source: input.source,
    p_customer_notes: input.customerNotes ?? "",
    p_manage_token_hash: hash,
  });
  if (error) throw fromDbError(error);
  return { id: id as string, token, startsAt: start.toISOString(), endsAt: end.toISOString() };
}

/** Busca um agendamento pelo token de gerenciamento do cliente. */
export async function getAppointmentByToken(token: string) {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) throw new ApiError(404, "NOT_FOUND", "Agendamento não encontrado.");
  const db = createServiceClient();
  const { data, error } = await db
    .from("appointments")
    .select(
      "id, starts_at, ends_at, status, price_cents, customer_notes, created_at, professional_id, service_id, customers(name, phone), professionals(name, slug), services(name, duration_minutes)",
    )
    .eq("manage_token_hash", hashToken(token))
    .maybeSingle();
  if (error) throw fromDbError(error);
  if (!data) throw new ApiError(404, "NOT_FOUND", "Agendamento não encontrado.");
  return data as unknown as PublicAppointment;
}

export type PublicAppointment = {
  id: string;
  starts_at: string;
  ends_at: string;
  status: "pending" | "confirmed" | "completed" | "cancelled" | "no_show";
  price_cents: number | null;
  customer_notes: string | null;
  created_at: string;
  professional_id: string;
  service_id: string;
  customers: { name: string; phone: string };
  professionals: { name: string; slug: string };
  services: { name: string; duration_minutes: number };
};

/** Regras para o cliente cancelar/reagendar. */
export function customerChangePolicy(appt: Pick<PublicAppointment, "status" | "starts_at">, settings: BusinessSettings) {
  const active = appt.status === "pending" || appt.status === "confirmed";
  const hoursLeft = (new Date(appt.starts_at).getTime() - Date.now()) / 3_600_000;
  const withinWindow = hoursLeft >= settings.cancel_min_hours;
  return {
    canCancel: active && withinWindow && settings.allow_customer_cancel,
    canReschedule: active && withinWindow && settings.allow_customer_reschedule && settings.booking_enabled,
    minHours: settings.cancel_min_hours,
  };
}
