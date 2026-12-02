import { ApiError, ok, route } from "@/lib/api";
import { requireManager } from "@/lib/auth";
import { readImageFromForm, uploadImage } from "@/lib/upload";

/**
 * POST /api/uploads — multipart/form-data: file, folder ("professionals" | "site").
 * Retorna { url, path } da imagem no Supabase Storage.
 */
export const POST = route(async (req) => {
  const staff = await requireManager(req);
  if (!(req.headers.get("content-type") || "").includes("multipart/form-data")) {
    throw new ApiError(415, "UNSUPPORTED_MEDIA_TYPE", "Envie como multipart/form-data.");
  }
  const form = await req.formData();
  const folder = form.get("folder");
  if (folder !== "professionals" && folder !== "site") throw new ApiError(422, "INVALID_FOLDER", "Pasta inválida.");
  const image = await readImageFromForm(form);
  const uploaded = await uploadImage(staff.db, folder, image);
  return ok(uploaded, 201);
});
