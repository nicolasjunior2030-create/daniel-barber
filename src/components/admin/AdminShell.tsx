"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CalendarDays, Clock3, ExternalLink, Image as ImageIcon, LayoutDashboard, LogOut, Menu, Scissors, Settings, UserRound, Users, X } from "lucide-react";
import { Logo } from "@/components/ui/Logo";
import { cn } from "@/components/ui/cn";
import type { AdminRole } from "@/lib/types";
import { api } from "./api";
import { ToastProvider } from "./ui";

export type Me = { name: string; role: AdminRole; email: string; professionalId: string | null };
const MeCtx = createContext<{ me: Me; timezone: string }>({ me: { name: "", role: "barber", email: "", professionalId: null }, timezone: "America/Fortaleza" });
export const useMe = () => useContext(MeCtx);
export const isManager = (r: AdminRole) => r === "owner" || r === "manager";

const NAV = [
  { href: "/admin", label: "Visão geral", icon: LayoutDashboard, manager: false },
  { href: "/admin/agendamentos", label: "Agendamentos", icon: CalendarDays, manager: false },
  { href: "/admin/profissionais", label: "Profissionais", icon: UserRound, manager: true },
  { href: "/admin/servicos", label: "Serviços", icon: Scissors, manager: true },
  { href: "/admin/horarios", label: "Horários e bloqueios", icon: Clock3, manager: false },
  { href: "/admin/clientes", label: "Clientes", icon: Users, manager: false },
  { href: "/admin/galeria", label: "Galeria", icon: ImageIcon, manager: true },
  { href: "/admin/configuracoes", label: "Empresa", icon: Settings, manager: true },
];

const ROLE_LABEL: Record<AdminRole, string> = { owner: "Proprietário", manager: "Gerente", barber: "Barbeiro" };

export function AdminShell({ me, timezone, children }: { me: Me; timezone: string; children: React.ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [lastPath, setLastPath] = useState(path);
  if (path !== lastPath) {
    setLastPath(path);
    setOpen(false);
  }
  const items = NAV.filter((n) => !n.manager || isManager(me.role));

  const logout = async () => {
    await api("/api/auth/logout", { method: "POST" }).catch(() => {});
    window.location.assign(new URL("/admin/login", window.location.origin).href);
  };

  const nav = (
    <nav className="flex flex-1 flex-col gap-1" aria-label="Painel">
      {items.map((n) => {
        const active = n.href === "/admin" ? path === "/admin" : path.startsWith(n.href);
        return (
          <Link
            key={n.href}
            href={n.href}
            className={cn("relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm transition-colors", active ? "text-ink" : "text-silver hover:bg-white/5 hover:text-bone")}
          >
            {active && <motion.span layoutId="nav-active" className="absolute inset-0 rounded-xl bg-gold" transition={{ type: "spring", stiffness: 400, damping: 34 }} />}
            <n.icon className="relative size-4" />
            <span className="relative">{n.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  const footer = (
    <div className="mt-6 border-t border-white/5 pt-5">
      <p className="truncate text-sm text-bone">{me.name}</p>
      <p className="truncate text-xs text-mist">
        {ROLE_LABEL[me.role]} · {me.email}
      </p>
      <div className="mt-4 flex gap-2">
        <Link href="/" target="_blank" className="flex flex-1 items-center justify-center gap-1.5 rounded-full border border-white/10 py-2 text-[0.65rem] uppercase tracking-[0.15em] text-silver hover:border-gold">
          <ExternalLink className="size-3.5" /> Site
        </Link>
        <button type="button" onClick={logout} className="flex flex-1 items-center justify-center gap-1.5 rounded-full border border-white/10 py-2 text-[0.65rem] uppercase tracking-[0.15em] text-silver hover:border-danger hover:text-danger">
          <LogOut className="size-3.5" /> Sair
        </button>
      </div>
    </div>
  );

  return (
    <MeCtx.Provider value={{ me, timezone }}>
      <ToastProvider>
        <div className="min-h-svh bg-ink lg:grid lg:grid-cols-[260px_1fr]">
          <aside className="sticky top-0 hidden h-svh flex-col border-r border-white/5 bg-coal p-5 lg:flex">
            <Link href="/admin" className="mb-8">
              <Logo />
            </Link>
            {nav}
            {footer}
          </aside>

          <header className="sticky top-0 z-40 flex items-center justify-between border-b border-white/5 bg-ink/85 px-4 py-3 backdrop-blur-xl lg:hidden">
            <Logo compact />
            <span className="text-sm text-silver">Painel</span>
            <button type="button" onClick={() => setOpen(true)} className="grid size-10 place-items-center rounded-full border border-white/10" aria-label="Abrir menu">
              <Menu className="size-5" />
            </button>
          </header>

          <AnimatePresence>
            {open && (
              <motion.div className="fixed inset-0 z-50 bg-ink/70 backdrop-blur-sm lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)}>
                <motion.aside
                  className="flex h-full w-[82vw] max-w-xs flex-col bg-coal p-5"
                  initial={{ x: "-100%" }}
                  animate={{ x: 0 }}
                  exit={{ x: "-100%" }}
                  transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="mb-8 flex items-center justify-between">
                    <Logo />
                    <button type="button" onClick={() => setOpen(false)} aria-label="Fechar menu" className="grid size-9 place-items-center rounded-full border border-white/10">
                      <X className="size-4" />
                    </button>
                  </div>
                  {nav}
                  {footer}
                </motion.aside>
              </motion.div>
            )}
          </AnimatePresence>

          <main className="min-w-0 px-4 py-6 sm:px-8 sm:py-10">
            <motion.div key={path} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
              {children}
            </motion.div>
          </main>
        </div>
      </ToastProvider>
    </MeCtx.Provider>
  );
}
