import { ok, route } from "@/lib/api";
import { createSessionClient } from "@/lib/supabase/server";

/** POST /api/auth/logout — encerra a sessão. */
export const POST = route(async () => {
  const db = await createSessionClient();
  await db.auth.signOut();
  return ok({ signed_out: true });
});
