import { ApiError, ok, readJson, route } from "@/lib/api";
import { rateLimit } from "@/lib/rate-limit";
import { createSessionClient } from "@/lib/supabase/server";
import { loginSchema } from "@/lib/validation";

/** POST /api/auth/login { email, password } — cria sessão (cookies httpOnly gerenciados pelo Supabase SSR). */
export const POST = route(async (req) => {
  await rateLimit(req, "login", 8, 900);
  const body = loginSchema.parse(await readJson(req, 2048));
  const db = await createSessionClient();
  const { data, error } = await db.auth.signInWithPassword({ email: body.email, password: body.password });
  if (error || !data.user) throw new ApiError(401, "INVALID_CREDENTIALS", "E-mail ou senha incorretos.");

  const { data: admin } = await db.from("admin_users").select("name, role, is_active").eq("user_id", data.user.id).maybeSingle();
  if (!admin || !admin.is_active) {
    await db.auth.signOut();
    throw new ApiError(403, "NOT_STAFF", "Este usuário não tem acesso ao painel.");
  }
  return ok({ name: admin.name, role: admin.role });
});
