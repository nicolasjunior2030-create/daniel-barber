import "server-only";
import { createHash } from "node:crypto";
import { createServiceClient } from "@/lib/supabase/admin";
import { ApiError } from "@/lib/api";

export function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return req.headers.get("x-real-ip") || "unknown";
}

/**
 * Limita requisições por IP usando uma janela fixa armazenada no Postgres
 * (funciona em ambientes serverless com várias instâncias).
 * O IP é armazenado apenas como hash.
 */
export async function rateLimit(req: Request, bucket: string, limit: number, windowSeconds: number) {
  const ipHash = createHash("sha256").update(clientIp(req)).digest("hex").slice(0, 32);
  const key = `${bucket}:${ipHash}`;
  try {
    const { data, error } = await createServiceClient().rpc("rate_limit_hit", {
      p_key: key,
      p_limit: limit,
      p_window_seconds: windowSeconds,
    });
    if (error) throw error;
    if (data === false) {
      throw new ApiError(429, "RATE_LIMITED", "Muitas tentativas. Aguarde alguns minutos e tente novamente.");
    }
  } catch (err) {
    if (err instanceof ApiError) throw err;
    // Falha do limitador não deve derrubar o serviço; registra e segue.
    console.error("[rate-limit]", err);
  }
}
