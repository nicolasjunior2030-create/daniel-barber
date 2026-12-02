import "server-only";
import { NextResponse } from "next/server";
import { ZodError } from "zod";

/** Erro de API com status HTTP e código estável. */
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

const NO_STORE = { "Cache-Control": "no-store" };

export function ok<T>(data: T, status = 200, headers: Record<string, string> = NO_STORE) {
  return NextResponse.json({ ok: true, data }, { status, headers });
}

export function fail(status: number, code: string, message: string, details?: unknown, headers?: Record<string, string>) {
  return NextResponse.json(
    { ok: false, error: { code, message, ...(details !== undefined ? { details } : {}) } },
    { status, headers: { ...NO_STORE, ...headers } },
  );
}

type PgLikeError = { code?: string; message?: string; details?: string };

/** Traduz erros do PostgREST/Postgres em respostas seguras (sem vazar detalhes internos). */
export function fromDbError(error: PgLikeError): ApiError {
  switch (error.code) {
    case "23P01":
      return new ApiError(409, "SLOT_TAKEN", "Este horário acabou de ser reservado. Escolha outro horário.");
    case "23505":
      return new ApiError(409, "DUPLICATE", "Já existe um registro com esses dados.");
    case "23503":
      return new ApiError(409, "IN_USE", "Este registro está vinculado a outros dados e não pode ser alterado/removido.");
    case "23514":
    case "22P02":
    case "22007":
    case "22008":
      return new ApiError(422, "INVALID_DATA", "Dados inválidos.");
    case "42501":
      return new ApiError(403, "FORBIDDEN", "Você não tem permissão para esta operação.");
    case "PGRST116":
      return new ApiError(404, "NOT_FOUND", "Registro não encontrado.");
    default:
      console.error("[db]", error);
      return new ApiError(500, "DB_ERROR", "Erro ao acessar o banco de dados.");
  }
}

type Handler<C> = (req: Request, ctx: C) => Promise<Response>;

/** Envolve um route handler com tratamento padronizado de exceções. */
export function route<C = unknown>(fn: Handler<C>): Handler<C> {
  return async (req, ctx) => {
    try {
      return await fn(req, ctx);
    } catch (err) {
      if (err instanceof ApiError) return fail(err.status, err.code, err.message, err.details);
      if (err instanceof ZodError) {
        return fail(
          422,
          "VALIDATION_ERROR",
          "Verifique os dados enviados.",
          err.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
        );
      }
      console.error("[api]", err);
      return fail(500, "INTERNAL_ERROR", "Erro interno. Tente novamente em instantes.");
    }
  };
}

/** Lê e valida JSON do corpo, limitando o tamanho. */
export async function readJson(req: Request, maxBytes = 64 * 1024): Promise<unknown> {
  const type = req.headers.get("content-type") || "";
  if (!type.includes("application/json")) {
    throw new ApiError(415, "UNSUPPORTED_MEDIA_TYPE", "Envie o corpo como application/json.");
  }
  const text = await req.text();
  if (text.length > maxBytes) throw new ApiError(413, "PAYLOAD_TOO_LARGE", "Requisição muito grande.");
  try {
    return JSON.parse(text);
  } catch {
    throw new ApiError(400, "INVALID_JSON", "JSON inválido.");
  }
}

export function assertUuid(id: string) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    throw new ApiError(404, "NOT_FOUND", "Registro não encontrado.");
  }
}
