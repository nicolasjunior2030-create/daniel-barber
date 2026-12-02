import { ApiError, ok, route, fromDbError } from "@/lib/api";
import { getStaff, requireManager } from "@/lib/auth";
import { createPublicClient } from "@/lib/supabase/server";
import { galleryCategory, optionalText, uuid } from "@/lib/validation";
import { readImageFromForm, removeImage, uploadImage } from "@/lib/upload";
import { revalidateSite } from "@/lib/revalidate";

/** GET /api/gallery[?category=][&all=1] — fotos publicadas (equipe: todas com all=1). */
export const GET = route(async (req) => {
  const sp = new URL(req.url).searchParams;
  const staff = sp.get("all") === "1" ? await getStaff(req) : null;
  const db = staff ? staff.db : createPublicClient();
  let q = db.from("gallery").select("*").order("display_order").order("created_at", { ascending: false }).limit(200);
  if (!staff) q = q.eq("is_published", true);
  const cat = sp.get("category");
  if (cat) q = q.eq("category", galleryCategory.parse(cat));
  const { data, error } = await q;
  if (error) throw fromDbError(error);
  return ok(data);
});

/**
 * POST /api/gallery — multipart/form-data:
 * file (imagem), category, title?, description?, professional_id?, width?, height?
 */
export const POST = route(async (req) => {
  const staff = await requireManager(req);
  if (!(req.headers.get("content-type") || "").includes("multipart/form-data")) {
    throw new ApiError(415, "UNSUPPORTED_MEDIA_TYPE", "Envie como multipart/form-data.");
  }
  const form = await req.formData();
  const image = await readImageFromForm(form);
  const str = (k: string) => (typeof form.get(k) === "string" ? (form.get(k) as string) : null);
  const meta = {
    category: galleryCategory.parse(str("category") || "outros"),
    title: optionalText(120).parse(str("title")),
    description: optionalText(500).parse(str("description")),
    professional_id: str("professional_id") ? uuid.parse(str("professional_id")) : null,
    width: Number(str("width")) > 0 ? Math.round(Number(str("width"))) : null,
    height: Number(str("height")) > 0 ? Math.round(Number(str("height"))) : null,
  };

  const uploaded = await uploadImage(staff.db, "gallery", image);
  const { data, error } = await staff.db
    .from("gallery")
    .insert({ ...meta, image_url: uploaded.url, storage_path: uploaded.path })
    .select("*")
    .single();
  if (error) {
    await removeImage(staff.db, uploaded.path);
    throw fromDbError(error);
  }
  revalidateSite();
  return ok(data, 201);
});
