import "server-only";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { ApiError } from "@/lib/api";
import { publicEnv } from "@/lib/env";
import { createBearerClient, createSessionClient } from "@/lib/supabase/server";
import type { AdminRole } from "@/lib/types";

export type StaffContext = {
  user: User;
  role: AdminRole;
  name: string;
  professionalId: string | null;
  /** Cliente com o JWT do usuário: todas as operações passam pela RLS. */
  db: SupabaseClient;
  viaBearer: boolean;
};

/**
 * Proteção CSRF para requisições autenticadas por cookie:
 * a origem precisa ser o próprio site.
 */
function assertSameOrigin(req: Request) {
  const method = req.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return;
  const origin = req.headers.get("origin");
  if (!origin) throw new ApiError(403, "INVALID_ORIGIN", "Origem da requisição não permitida.");
  const allowed = new Set<string>([publicEnv.siteUrl]);
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  if (host) {
    const proto = req.headers.get("x-forwarded-proto") || new URL(req.url).protocol.replace(":", "");
    allowed.add(`${proto}://${host}`);
  }
  if (!allowed.has(origin)) throw new ApiError(403, "INVALID_ORIGIN", "Origem da requisição não permitida.");
}

/** Retorna o contexto do usuário da equipe, ou null se não autenticado. */
export async function getStaff(req?: Request): Promise<StaffContext | null> {
  const authHeader = req?.headers.get("authorization");
  const bearer = authHeader?.toLowerCase().startsWith("bearer ") ? authHeader.slice(7).trim() : null;

  const db = bearer ? createBearerClient(bearer) : await createSessionClient();
  // getUser valida o JWT junto ao servidor de autenticação (não confia apenas no cookie).
  const { data, error } = bearer ? await db.auth.getUser(bearer) : await db.auth.getUser();
  if (error || !data.user) return null;

  const { data: admin } = await db
    .from("admin_users")
    .select("role, name, professional_id, is_active")
    .eq("user_id", data.user.id)
    .maybeSingle();
  if (!admin || !admin.is_active) return null;

  return {
    user: data.user,
    role: admin.role as AdminRole,
    name: admin.name,
    professionalId: admin.professional_id,
    db,
    viaBearer: Boolean(bearer),
  };
}

const RANK: Record<AdminRole, number> = { barber: 1, manager: 2, owner: 3 };

/** Exige usuário autenticado com função mínima. Lança 401/403. */
export async function requireStaff(req: Request, minRole: AdminRole = "barber"): Promise<StaffContext> {
  const staff = await getStaff(req);
  if (!staff) throw new ApiError(401, "UNAUTHENTICATED", "Faça login para continuar.");
  if (!staff.viaBearer) assertSameOrigin(req);
  if (RANK[staff.role] < RANK[minRole]) {
    throw new ApiError(403, "FORBIDDEN", "Você não tem permissão para esta operação.");
  }
  return staff;
}

export const requireManager = (req: Request) => requireStaff(req, "manager");
export const requireOwner = (req: Request) => requireStaff(req, "owner");
