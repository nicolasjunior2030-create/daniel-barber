import { ApiError, assertUuid, ok, readJson, route, fromDbError } from "@/lib/api";
import { requireManager } from "@/lib/auth";
import { galleryUpdateSchema } from "@/lib/validation";
import { removeImage } from "@/lib/upload";
import { revalidateSite } from "@/lib/revalidate";

type Ctx = { params: Promise<{ id: string }> };

/** PUT /api/gallery/:id — edita título, categoria, publicação e ordem. */
export const PUT = route<Ctx>(async (req, { params }) => {
  const { id } = await params;
  assertUuid(id);
  const staff = await requireManager(req);
  const body = galleryUpdateSchema.parse(await readJson(req));
  const { data, error } = await staff.db.from("gallery").update(body).eq("id", id).select("*").maybeSingle();
  if (error) throw fromDbError(error);
  if (!data) throw new ApiError(404, "NOT_FOUND", "Foto não encontrada.");
  revalidateSite();
  return ok(data);
});

/** DELETE /api/gallery/:id — remove o registro e o arquivo do Storage. */
export const DELETE = route<Ctx>(async (req, { params }) => {
  const { id } = await params;
  assertUuid(id);
  const staff = await requireManager(req);
  const { data, error } = await staff.db.from("gallery").delete().eq("id", id).select("id, storage_path").maybeSingle();
  if (error) throw fromDbError(error);
  if (!data) throw new ApiError(404, "NOT_FOUND", "Foto não encontrada.");
  await removeImage(staff.db, data.storage_path);
  revalidateSite();
  return ok({ id });
});
