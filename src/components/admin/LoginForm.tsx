"use client";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { motion } from "motion/react";
import { Loader2 } from "lucide-react";
import { api } from "./api";
import { inputCls } from "./ui";

export function LoginForm() {
  const sp = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await api("/api/auth/login", { method: "POST", body: { email, password } });
      const next = sp.get("next");
      window.location.assign(new URL(next && next.startsWith("/admin") && !next.startsWith("//") ? next : "/admin", window.location.origin).href);
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
    }
  };

  return (
    <form onSubmit={submit} className="mt-8 space-y-4">
      <label className="block">
        <span className="mb-1.5 block text-[0.66rem] uppercase tracking-[0.18em] text-silver">E-mail</span>
        <input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-[0.66rem] uppercase tracking-[0.18em] text-silver">Senha</span>
        <input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className={inputCls} />
      </label>
      {error && (
        <motion.p initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: [0, -6, 6, -3, 0] }} className="rounded-xl border border-danger/30 bg-danger/5 p-3 text-sm text-danger" role="alert">
          {error}
        </motion.p>
      )}
      <button type="submit" disabled={loading} className="flex w-full items-center justify-center gap-2 rounded-full bg-gold py-3.5 text-xs font-semibold uppercase tracking-[0.22em] text-ink transition hover:bg-gold-soft disabled:opacity-60">
        {loading && <Loader2 className="size-4 animate-spin" />} Entrar
      </button>
    </form>
  );
}
