"use client";

export class ClientApiError extends Error {
  constructor(message: string, public code?: string, public status?: number, public details?: unknown) {
    super(message);
  }
}

/** Chamada à API interna com tratamento padronizado de erros. */
export async function api<T = unknown>(
  url: string,
  opts: { method?: string; body?: unknown; form?: FormData } = {},
): Promise<T> {
  const init: RequestInit = { method: opts.method || "GET", cache: "no-store", credentials: "same-origin" };
  if (opts.form) init.body = opts.form;
  else if (opts.body !== undefined) {
    init.body = JSON.stringify(opts.body);
    init.headers = { "Content-Type": "application/json" };
  }
  const res = await fetch(url, init);
  let json: { ok: boolean; data?: T; error?: { code: string; message: string; details?: unknown } };
  try {
    json = await res.json();
  } catch {
    throw new ClientApiError("Resposta inválida do servidor.", "BAD_RESPONSE", res.status);
  }
  if (res.status === 401 && typeof window !== "undefined") {
    window.location.assign(new URL(`/admin/login?next=${encodeURIComponent(window.location.pathname)}`, window.location.origin).href);
  }
  if (!json.ok) {
    const details = Array.isArray(json.error?.details)
      ? (json.error!.details as { path: string; message: string }[]).map((d) => `${d.path ? d.path + ": " : ""}${d.message}`).join(" · ")
      : "";
    throw new ClientApiError(
      [json.error?.message || "Erro inesperado.", details].filter(Boolean).join(" "),
      json.error?.code,
      res.status,
      json.error?.details,
    );
  }
  return json.data as T;
}
