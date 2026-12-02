import { ok, route } from "@/lib/api";
import { requireStaff } from "@/lib/auth";

/** GET /api/auth/me — usuário logado e sua função. */
export const GET = route(async (req) => {
  const s = await requireStaff(req);
  return ok({ id: s.user.id, email: s.user.email, name: s.name, role: s.role, professional_id: s.professionalId });
});
