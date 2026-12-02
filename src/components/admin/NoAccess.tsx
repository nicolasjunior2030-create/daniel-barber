"use client";
import { api } from "./api";

export function NoAccess() {
  return (
    <main className="grid min-h-svh place-items-center px-6 text-center">
      <div>
        <h1 className="font-display text-4xl">Sem acesso ao painel</h1>
        <p className="mt-3 text-sm text-mist">Seu usuário não está autorizado. Fale com o responsável pela barbearia.</p>
        <button
          className="mt-8 rounded-full border border-gold/50 px-6 py-3 text-xs uppercase tracking-[0.2em] text-gold"
          onClick={async () => {
            await api("/api/auth/logout", { method: "POST" }).catch(() => {});
            window.location.assign(new URL("/admin/login", window.location.origin).href);
          }}
        >
          Sair
        </button>
      </div>
    </main>
  );
}
