import { ApiError, assertUuid, ok, readJson, route, fromDbError } from "@/lib/api";
import { getStaff, requireManager } from "@/lib/auth";
import { createPublicClient } from "@/lib/supabase/server";
import { professionalSchema } from "@/lib/validation";
import { PROFESSIONAL_SELECT, replaceProfessionalServices, replaceSchedules } from "@/lib/admin-ops";
import { removeImage, storagePathFromUrl } from "@/lib/upload";
import { revalidateSite } from "@/lib/revalidate";

type Ctx = { params: Promise<{ id: string }> };

/** GET /api/professionals/:id */
export const GET = route<Ctx>(async (req, { params }) => {
  const { id } = await params;
  assertUuid(id);
  const staff = await getStaff(req);
  const db = staff ? staff.db : createPublicClient();
  const { data, error } = await db.from("professionals").select(PROFESSIONAL_SELECT).eq("id", id).maybeSingle();
  if (error) throw fromDbError(error);
  if (!data) throw new ApiError(404, "NOT_FOUND", "Profissional não encontrado.");
  return ok(data);
});

/** PUT /api/professionals/:id — atualização parcial; "services"/"schedules" substituem a lista. */
export const PUT = route<Ctx>(async (req, { params }) => {
  const { id } = await params;
  assertUuid(id);
  const staff = await requireManager(req);
  const body = professionalSchema.partial().parse(await readJson(req));
  const { services, schedules, ...fields } = body;

  const current = await staff.db.from("professionals").select("id, photo_url").eq("id", id).maybeSingle();
  if (current.error) throw fromDbError(current.error);
  if (!current.data) throw new ApiError(404, "NOT_FOUND", "Profissional não encontrado.");

  if (Object.keys(fields).length) {
    const { error } = await staff.db.from("professionals").update(fields).eq("id", id);
    if (error) throw fromDbError(error);
    if ("photo_url" in fields && current.data.photo_url && current.data.photo_url !== fields.photo_url) {
      await removeImage(staff.db, storagePathFromUrl(current.data.photo_url));
    }
  }
  if (services) await replaceProfessionalServices(staff.db, id, services);
  if (schedules) await replaceSchedules(staff.db, id, schedules);

  const { data, error } = await staff.db.from("professionals").select(PROFESSIONAL_SELECT).eq("id", id).single();
  if (error) throw fromDbError(error);
  revalidateSite();
  return ok(data);
});

/**
 * DELETE /api/professionals/:id — remove o profissional.
 * Se houver histórico de agendamentos, retorna 409: desative-o em vez de excluir.
 */
export const DELETE = route<Ctx>(async (req, { params }) => {
  const { id } = await params;
  assertUuid(id);
  const staff = await requireManager(req);
  const { data, error } = await staff.db.from("professionals").delete().eq("id", id).select("id, photo_url").maybeSingle();
  if (error) {
    if (error.code === "23503") {
      throw new ApiError(409, "HAS_APPOINTMENTS", "Este profissional possui agendamentos no histórico ou um acesso ao painel vinculado. Desative-o em vez de excluir.");
    }
    throw fromDbError(error);
  }
  if (!data) throw new ApiError(404, "NOT_FOUND", "Profissional não encontrado.");
  await removeImage(staff.db, storagePathFromUrl(data.photo_url));
  revalidateSite();
  return ok({ id });
});
