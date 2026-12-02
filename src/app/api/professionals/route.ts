import { ok, readJson, route, fromDbError } from "@/lib/api";
import { getStaff, requireManager } from "@/lib/auth";
import { createPublicClient } from "@/lib/supabase/server";
import { professionalSchema } from "@/lib/validation";
import { slugify } from "@/lib/format";
import { PROFESSIONAL_SELECT, replaceProfessionalServices, replaceSchedules } from "@/lib/admin-ops";
import { revalidateSite } from "@/lib/revalidate";

/**
 * GET /api/professionals — profissionais ativos com serviços e jornada.
 * ?all=1 (equipe autenticada) inclui inativos.
 */
export const GET = route(async (req) => {
  const all = new URL(req.url).searchParams.get("all") === "1";
  const staff = all ? await getStaff(req) : null;
  const db = staff ? staff.db : createPublicClient();
  let q = db.from("professionals").select(PROFESSIONAL_SELECT).order("display_order").order("name");
  if (!staff) q = q.eq("is_active", true);
  const { data, error } = await q;
  if (error) throw fromDbError(error);
  return ok(data);
});

/** POST /api/professionals — cadastra profissional (gerente/dono). */
export const POST = route(async (req) => {
  const staff = await requireManager(req);
  const body = professionalSchema.parse(await readJson(req));
  const { services, schedules, ...fields } = body;
  const slug = fields.slug || slugify(fields.name) || `profissional-${Date.now()}`;

  const { data, error } = await staff.db.from("professionals").insert({ ...fields, slug }).select("id").single();
  if (error) throw fromDbError(error);

  if (services) await replaceProfessionalServices(staff.db, data.id, services);
  if (schedules) await replaceSchedules(staff.db, data.id, schedules);

  const full = await staff.db.from("professionals").select(PROFESSIONAL_SELECT).eq("id", data.id).single();
  if (full.error) throw fromDbError(full.error);
  revalidateSite();
  return ok(full.data, 201);
});
