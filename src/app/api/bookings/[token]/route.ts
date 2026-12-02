import { ApiError, ok, readJson, route, fromDbError } from "@/lib/api";
import {
  assertSlotAvailable,
  customerChangePolicy,
  getAppointmentByToken,
  getBookingContext,
  getSettings,
} from "@/lib/booking";
import { rateLimit } from "@/lib/rate-limit";
import { createServiceClient } from "@/lib/supabase/admin";
import { rescheduleSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ token: string }> };

function present(appt: Awaited<ReturnType<typeof getAppointmentByToken>>, policy: ReturnType<typeof customerChangePolicy>) {
  return {
    id: appt.id,
    code: appt.id.slice(0, 8).toUpperCase(),
    status: appt.status,
    starts_at: appt.starts_at,
    ends_at: appt.ends_at,
    price_cents: appt.price_cents,
    customer_name: appt.customers.name,
    service: { id: appt.service_id, name: appt.services.name, duration_minutes: appt.services.duration_minutes },
    professional: { id: appt.professional_id, name: appt.professionals.name },
    can_cancel: policy.canCancel,
    can_reschedule: policy.canReschedule,
    cancel_min_hours: policy.minHours,
  };
}

/** GET /api/bookings/:token — consulta do agendamento pelo cliente (link privado). */
export const GET = route<Ctx>(async (req, { params }) => {
  await rateLimit(req, "manage", 60, 600);
  const { token } = await params;
  const [appt, settings] = await Promise.all([getAppointmentByToken(token), getSettings()]);
  return ok(present(appt, customerChangePolicy(appt, settings)));
});

/** PUT /api/bookings/:token — reagendamento pelo cliente { starts_at }. */
export const PUT = route<Ctx>(async (req, { params }) => {
  await rateLimit(req, "manage-write", 10, 600);
  const { token } = await params;
  const body = rescheduleSchema.parse(await readJson(req, 2048));
  const appt = await getAppointmentByToken(token);
  const settings = await getSettings();
  const policy = customerChangePolicy(appt, settings);
  if (!policy.canReschedule) {
    throw new ApiError(409, "RESCHEDULE_NOT_ALLOWED", `Reagendamento online permitido até ${settings.cancel_min_hours}h antes do horário. Fale com a barbearia pelo WhatsApp.`);
  }

  const ctx = await getBookingContext(appt.service_id, appt.professional_id);
  const { start, end } = await assertSlotAvailable(ctx, body.starts_at, { excludeAppointmentId: appt.id });
  const db = createServiceClient();
  const { error } = await db
    .from("appointments")
    .update({
      starts_at: start.toISOString(),
      ends_at: end.toISOString(),
      status: settings.auto_confirm ? "confirmed" : "pending",
      confirmed_at: settings.auto_confirm ? new Date().toISOString() : null,
    })
    .eq("id", appt.id);
  if (error) throw fromDbError(error);

  const updated = await getAppointmentByToken(token);
  return ok(present(updated, customerChangePolicy(updated, settings)));
});

/** DELETE /api/bookings/:token — cancelamento pelo cliente. */
export const DELETE = route<Ctx>(async (req, { params }) => {
  await rateLimit(req, "manage-write", 10, 600);
  const { token } = await params;
  const appt = await getAppointmentByToken(token);
  const settings = await getSettings();
  const policy = customerChangePolicy(appt, settings);
  if (!policy.canCancel) {
    throw new ApiError(409, "CANCEL_NOT_ALLOWED", `Cancelamento online permitido até ${settings.cancel_min_hours}h antes do horário. Fale com a barbearia pelo WhatsApp.`);
  }
  const db = createServiceClient();
  const { error } = await db
    .from("appointments")
    .update({ status: "cancelled", cancelled_at: new Date().toISOString(), cancel_reason: "Cancelado pelo cliente" })
    .eq("id", appt.id)
    .in("status", ["pending", "confirmed"]);
  if (error) throw fromDbError(error);
  const updated = await getAppointmentByToken(token);
  return ok(present(updated, customerChangePolicy(updated, settings)));
});
