import { ApiError, assertUuid, ok, readJson, route, fromDbError } from "@/lib/api";
import { requireStaff } from "@/lib/auth";
import { assertSlotAvailable, getBookingContext } from "@/lib/booking";
import { APPOINTMENT_SELECT } from "@/lib/admin-ops";
import { appointmentUpdateSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };

/** GET /api/appointments/:id (equipe) */
export const GET = route<Ctx>(async (req, { params }) => {
  const { id } = await params;
  assertUuid(id);
  const staff = await requireStaff(req);
  const { data, error } = await staff.db.from("appointments").select(APPOINTMENT_SELECT).eq("id", id).maybeSingle();
  if (error) throw fromDbError(error);
  if (!data) throw new ApiError(404, "NOT_FOUND", "Agendamento não encontrado.");
  return ok(data);
});

/**
 * PUT /api/appointments/:id — confirmar, concluir, cancelar, registrar pagamento
 * ou reagendar (troca de data/hora, profissional ou serviço com nova checagem de conflito).
 */
export const PUT = route<Ctx>(async (req, { params }) => {
  const { id } = await params;
  assertUuid(id);
  const staff = await requireStaff(req);
  const body = appointmentUpdateSchema.parse(await readJson(req));

  const { data: current, error: curErr } = await staff.db
    .from("appointments")
    .select("id, professional_id, service_id, starts_at, status")
    .eq("id", id)
    .maybeSingle();
  if (curErr) throw fromDbError(curErr);
  if (!current) throw new ApiError(404, "NOT_FOUND", "Agendamento não encontrado.");

  if (staff.role === "barber" && body.professional_id && body.professional_id !== staff.professionalId) {
    throw new ApiError(403, "FORBIDDEN", "Você não pode transferir agendamentos para outro profissional.");
  }

  const update: Record<string, unknown> = { ...body };

  const professionalId = body.professional_id ?? current.professional_id;
  const serviceId = body.service_id ?? current.service_id;
  const startsAt = body.starts_at ?? current.starts_at;
  const timingChanged =
    professionalId !== current.professional_id ||
    serviceId !== current.service_id ||
    new Date(startsAt).getTime() !== new Date(current.starts_at).getTime();
  const willBeActive = ["pending", "confirmed"].includes(body.status ?? current.status);

  if (timingChanged) {
    const ctx = await getBookingContext(serviceId, professionalId);
    if (willBeActive) {
      const { start, end } = await assertSlotAvailable(ctx, startsAt, { excludeAppointmentId: id, ignoreAdvanceRules: true });
      update.starts_at = start.toISOString();
      update.ends_at = end.toISOString();
    } else {
      update.ends_at = new Date(new Date(startsAt).getTime() + ctx.durationMinutes * 60_000).toISOString();
    }
    if (serviceId !== current.service_id && body.price_cents === undefined) update.price_cents = ctx.priceCents;
  }

  if (body.status && body.status !== current.status) {
    if (body.status === "cancelled") update.cancelled_at = new Date().toISOString();
    if (body.status === "confirmed") update.confirmed_at = new Date().toISOString();
    if (body.status !== "cancelled") {
      update.cancelled_at = null;
      if (body.cancel_reason === undefined) update.cancel_reason = null;
    }
  }

  const { data, error } = await staff.db.from("appointments").update(update).eq("id", id).select(APPOINTMENT_SELECT).maybeSingle();
  if (error) throw fromDbError(error);
  if (!data) throw new ApiError(404, "NOT_FOUND", "Agendamento não encontrado.");
  return ok(data);
});

/**
 * DELETE /api/appointments/:id — cancela o agendamento (mantém histórico).
 * ?permanent=true remove definitivamente (somente gerente/dono).
 */
export const DELETE = route<Ctx>(async (req, { params }) => {
  const { id } = await params;
  assertUuid(id);
  const permanent = new URL(req.url).searchParams.get("permanent") === "true";
  const staff = await requireStaff(req, permanent ? "manager" : "barber");

  if (permanent) {
    const { data, error } = await staff.db.from("appointments").delete().eq("id", id).select("id").maybeSingle();
    if (error) throw fromDbError(error);
    if (!data) throw new ApiError(404, "NOT_FOUND", "Agendamento não encontrado.");
    return ok({ id, deleted: true });
  }

  const { data, error } = await staff.db
    .from("appointments")
    .update({ status: "cancelled", cancelled_at: new Date().toISOString(), cancel_reason: "Cancelado pela barbearia" })
    .eq("id", id)
    .in("status", ["pending", "confirmed"])
    .select("id, status")
    .maybeSingle();
  if (error) throw fromDbError(error);
  if (!data) throw new ApiError(409, "NOT_CANCELLABLE", "Agendamento inexistente ou que não pode mais ser cancelado.");
  return ok(data);
});
