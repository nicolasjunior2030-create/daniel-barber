import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/admin/LoginForm";
import { Logo } from "@/components/ui/Logo";

export const metadata: Metadata = { title: "Entrar — Painel", robots: { index: false, follow: false } };

export default function LoginPage() {
  return (
    <main className="grain relative grid min-h-svh place-items-center overflow-hidden px-5">
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,rgba(198,164,103,0.16),transparent_60%)]" />
      <div className="w-full max-w-sm">
        <Logo className="mb-10" />
        <h1 className="font-display text-5xl">Painel da equipe</h1>
        <p className="mt-2 text-sm text-mist">Acesso restrito a usuários autorizados.</p>
        <Suspense>
          <LoginForm />
        </Suspense>
      </div>
    </main>
  );
}
