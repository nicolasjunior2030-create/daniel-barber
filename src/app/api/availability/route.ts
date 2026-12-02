import { ok, route } from "@/lib/api";
import { getAvailability, getBookingContext } from "@/lib/booking";
import { rateLimit } from "@/lib/rate-limit";
import { availabilityQuery } from "@/lib/validation";

/**
 * GET /api/availability?date=AAAA-MM-DD&professional_id=&service_id=
 * Retorna a grade de horários do dia com a indicação de disponibilidade.
 * Não expõe dados de clientes.
 */
export const GET = route(async (req) => {
  await rateLimit(req, "availability", 120, 60);
  const params = Object.fromEntries(new URL(req.url).searchParams);
  const q = availabilityQuery.parse(params);
  const ctx = await getBookingContext(q.service_id, q.professional_id);
  const result = await getAvailability(ctx, q.date);
  return ok({
    ...result,
    timezone: ctx.settings.timezone,
    duration_minutes: ctx.durationMinutes,
    price_cents: ctx.priceCents,
    booking_enabled: ctx.settings.booking_enabled,
  });
});
