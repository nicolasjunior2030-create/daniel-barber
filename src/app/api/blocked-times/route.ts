import { ok, readJson, route, fromDbError, ApiError } from "@/lib/api";
import { requireStaff } from "@/lib/auth";
import { blockedTimeSchema, uuid } from "@/lib/validation";

/** GET /api/blocked-times[?from=ISO][&professional_id=] — bloqueios futuros/ativos (equipe). */
export const GET = route(async (req) => {
  const staff = await requireStaff(req);
  const sp = new URL(req.url).searchParams;
  const from = sp.get("from") ? new Date(sp.get("from")!) : new Date(Date.now() - 86_400_000);
  if (Number.isNaN(from.getTime())) throw new ApiError(422, "INVALID_DATE", "Data inválida.");
  let q = staff.db
    .from("blocked_times")
    .select("*, professionals(name)")
    .gte("ends_at", from.toISOString())
    .order("starts_at")
    .limit(500);
  const pid = sp.get("professional_id");
  if (pid) q = q.eq("professional_id", uuid.parse(pid));
  const { data, error } = await q;
  if (error) throw fromDbError(error);
  return ok(data);
});

/**
 * POST /api/blocked-times — bloqueia um período.
 * professional_id nulo = barbearia inteira (somente gerente/dono).
 * Barbeiros podem bloquear apenas a própria agenda (garantido também pela RLS).
 */
export const POST = route(async (req) => {
  const staff = await requireStaff(req);
  const body = blockedTimeSchema.parse(await readJson(req));
  if (staff.role === "barber" && body.professional_id !== staff.professionalId) {
    throw new ApiError(403, "FORBIDDEN", "Você só pode bloquear a sua própria agenda.");
  }
  const { data, error } = await staff.db
    .from("blocked_times")
    .insert({ ...body, created_by: staff.user.id })
    .select("*, professionals(name)")
    .single();
  if (error) throw fromDbError(error);
  return ok(data, 201);
});
