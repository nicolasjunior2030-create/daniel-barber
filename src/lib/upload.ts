import "server-only";
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ApiError, fromDbError } from "@/lib/api";

const MAX_BYTES = 5 * 1024 * 1024;

/** Detecta o tipo real do arquivo pelos "magic bytes" (não confia na extensão/MIME enviados). */
function sniffImage(buf: Uint8Array): { mime: string; ext: string } | null {
  const b = buf;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { mime: "image/jpeg", ext: "jpg" };
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { mime: "image/png", ext: "png" };
  const ascii = (from: number, to: number) => String.fromCharCode(...b.slice(from, to));
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return { mime: "image/webp", ext: "webp" };
  if (ascii(4, 8) === "ftyp" && /avif|avis/.test(ascii(8, 12))) return { mime: "image/avif", ext: "avif" };
  return null;
}

export async function readImageFromForm(form: FormData, field = "file") {
  const file = form.get(field);
  if (!(file instanceof File)) throw new ApiError(422, "FILE_REQUIRED", "Selecione uma imagem.");
  if (file.size === 0) throw new ApiError(422, "FILE_EMPTY", "Arquivo vazio.");
  if (file.size > MAX_BYTES) throw new ApiError(413, "FILE_TOO_LARGE", "A imagem deve ter no máximo 5 MB.");
  const buf = new Uint8Array(await file.arrayBuffer());
  const kind = sniffImage(buf);
  if (!kind) throw new ApiError(415, "INVALID_IMAGE", "Formato não suportado. Envie JPG, PNG, WebP ou AVIF.");
  return { buf, ...kind };
}

export async function uploadImage(db: SupabaseClient, folder: "professionals" | "gallery" | "site", image: { buf: Uint8Array; mime: string; ext: string }) {
  const path = `${folder}/${randomUUID()}.${image.ext}`;
  const { error } = await db.storage.from("media").upload(path, image.buf, {
    contentType: image.mime,
    cacheControl: "31536000",
    upsert: false,
  });
  if (error) {
    console.error("[upload]", error);
    throw new ApiError(500, "UPLOAD_FAILED", "Não foi possível enviar a imagem.");
  }
  const { data } = db.storage.from("media").getPublicUrl(path);
  return { path, url: data.publicUrl };
}

export async function removeImage(db: SupabaseClient, path: string | null | undefined) {
  if (!path) return;
  const { error } = await db.storage.from("media").remove([path]);
  if (error) console.error("[upload:remove]", fromDbError(error as never));
}

/** Extrai o caminho no bucket a partir da URL pública do Supabase Storage. */
export function storagePathFromUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const m = url.match(/\/storage\/v1\/object\/public\/media\/(.+)$/);
  return m ? decodeURIComponent(m[1]) : null;
}
