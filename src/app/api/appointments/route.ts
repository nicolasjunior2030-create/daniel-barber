import { ApiError, ok, readJson, route, fromDbError } from "@/lib/api";
import { getStaff, requireStaff } from "@/lib/auth";
import { createAppointment, getBookingContext } from "@/lib/booking";
import { rateLimit } from "@/lib/rate-limit";
import { adminBookingSchema, bookingSchema, dateStr, uuid } from "@/lib/validation";
import { publicEnv } from "@/lib/env";
import { formatDateTime, zonedToUtc, addDays } from "@/lib/time";
import { STATUS_LABELS } from "@/lib/format";
import { waLink, waMessages } from "@/lib/whatsapp";
import { APPOINTMENT_SELECT } from "@/lib/admin-ops";

/**
 * GET /api/appointments — lista agendamentos (equipe).
 * Filtros: from, to (AAAA-MM-DD), status (lista separada por vírgula),
 * professional_id, customer_id, q (nome/telefone do cliente), limit.
 * Barbeiros veem apenas a própria agenda (garantido pela RLS).
 */
export const GET = route(async (req) => {
  const staff = await requireStaff(req);
  const sp = new URL(req.url).searchParams;
  const { data: settings } = await staff.db.from("business_settings").select("timezone").eq("id", 1).single();
  const tz = settings?.timezone || "America/Fortaleza";

  const q = sp.get("q")?.trim().slice(0, 60);
  let query = staff.db
    .from("appointments")
    .select(q ? APPOINTMENT_SELECT.replace("customers(", "customers!inner(") : APPOINTMENT_SELECT)
    .order("starts_at", { ascending: sp.get("order") !== "desc" })
    .limit(Math.min(Number(sp.get("limit")) || 300, 1000));

  const from = sp.get("from");
  const to = sp.get("to");
  if (from) query = query.gte("starts_at", zonedToUtc(dateStr.parse(from), 0, tz).toISOString());
  if (to) query = query.lt("starts_at", zonedToUtc(addDays(dateStr.parse(to), 1), 0, tz).toISOString());

  const status = sp.get("status");
  if (status) {
    const list = status.split(",").filter((s) => ["pending", "confirmed", "completed", "cancelled", "no_show"].includes(s));
    if (list.length) query = query.in("status", list);
  }
  const pid = sp.get("professional_id");
  if (pid) query = query.eq("professional_id", uuid.parse(pid));
  const cid = sp.get("customer_id");
  if (cid) query = query.eq("customer_id", uuid.parse(cid));
  if (q) {
    const safe = q.replace(/[%_,().*\\]/g, " ").trim();
    const digits = safe.replace(/\D/g, "");
    const filters = [`name.ilike.%${safe}%`];
    if (digits.length >= 3) filters.push(`phone.ilike.%${digits}%`);
    query = query.or(filters.join(","), { referencedTable: "customers" });
  }

  const { data, error } = await query;
  if (error) throw fromDbError(error);
  return ok(data);
});

/**
 * POST /api/appointments — cria um agendamento.
 *  - Público (site): limitado por IP, status conforme "auto_confirm".
 *  - Equipe autenticada: pode registrar agendamentos de balcão/WhatsApp.
 */
export const POST = route(async (req) => {
  const raw = await readJson(req, 8 * 1024);
  const staff = await getStaff(req);

  if (staff) {
    const body = adminBookingSchema.parse(raw);
    const authed = await requireStaff(req); // valida origem (CSRF)
    if (authed.role === "barber" && body.professional_id !== authed.professionalId) {
      throw new ApiError(403, "FORBIDDEN", "Você só pode agendar na sua própria agenda.");
    }
    const ctx = await getBookingContext(body.service_id, body.professional_id);
    const created = await createAppointment({
      ctx,
      startsAt: body.starts_at,
      customerName: body.customer_name,
      customerPhone: body.customer_phone,
      customerNotes: body.customer_notes,
      status: body.status,
      source: body.source,
      ignoreAdvanceRules: true,
    });
    return ok({ id: created.id, status: body.status, starts_at: created.startsAt, ends_at: created.endsAt }, 201);
  }

  await rateLimit(req, "booking", 6, 600);
  const body = bookingSchema.parse(raw);
  if (body.website) throw new ApiError(400, "REJECTED", "Requisição recusada.");

  const ctx = await getBookingContext(body.service_id, body.professional_id);
  if (!ctx.settings.booking_enabled) {
    throw new ApiError(503, "BOOKING_DISABLED", "O agendamento online está temporariamente indisponível. Fale conosco pelo WhatsApp.");
  }
  const status = ctx.settings.auto_confirm ? "confirmed" : "pending";
  const created = await createAppointment({
    ctx,
    startsAt: body.starts_at,
    customerName: body.customer_name,
    customerPhone: body.customer_phone,
    customerNotes: body.customer_notes,
    status,
    source: "site",
  });

  const code = created.id.slice(0, 8).toUpperCase();
  const when = formatDateTime(created.startsAt, ctx.settings.timezone);
  const manageUrl = `${publicEnv.siteUrl}/agendamento/${created.token}`;
  const message =
    waMessages.appointment({
      business: ctx.settings.business_name,
      customer: body.customer_name,
      service: ctx.service.name,
      professional: ctx.professional.name,
      when,
      status: STATUS_LABELS[status],
      code,
    }) + `\n\nGerenciar: ${manageUrl}`;

  return ok(
    {
      id: created.id,
      code,
      status,
      starts_at: created.startsAt,
      ends_at: created.endsAt,
      service: ctx.service.name,
      professional: ctx.professional.name,
      price_cents: ctx.priceCents,
      manage_token: created.token,
      manage_url: manageUrl,
      whatsapp_url: ctx.settings.whatsapp ? waLink(ctx.settings.whatsapp, message) : null,
    },
    201,
  );
});
