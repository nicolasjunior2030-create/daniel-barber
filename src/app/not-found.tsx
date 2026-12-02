import Link from "next/link";
import { Logo } from "@/components/ui/Logo";

export default function NotFound() {
  return (
    <main className="grid min-h-svh place-items-center px-6 text-center">
      <div>
        <Logo className="justify-center" />
        <p className="mt-12 font-display text-8xl italic text-gold-gradient">404</p>
        <h1 className="mt-4 font-display text-3xl">Página não encontrada</h1>
        <p className="mt-3 text-mist">O link pode ter expirado ou estar incorreto.</p>
        <Link href="/" className="mt-8 inline-block rounded-full border border-gold/50 px-6 py-3 text-xs uppercase tracking-[0.22em] text-gold hover:bg-gold hover:text-ink">
          Voltar ao início
        </Link>
      </div>
    </main>
  );
}
