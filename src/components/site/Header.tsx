"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Menu, X } from "lucide-react";
import { Logo } from "@/components/ui/Logo";
import { btn, shine } from "@/components/ui/buttons";
import { cn } from "@/components/ui/cn";
import { WhatsAppIcon } from "@/components/ui/icons";
import { waLink, waMessages } from "@/lib/whatsapp";

const NAV = [
  { href: "/#servicos", label: "Serviços" },
  { href: "/#profissionais", label: "Profissionais" },
  { href: "/#galeria", label: "Galeria" },
  { href: "/#visite", label: "Localização" },
];

export function Header({ whatsapp, businessName }: { whatsapp: string; businessName: string }) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <>
      <header
        className={cn(
          "fixed inset-x-0 top-0 z-50 transition-all duration-700 ease-[var(--ease-cinema)]",
          scrolled ? "border-b border-white/5 bg-ink/75 py-3 backdrop-blur-xl" : "py-5 sm:py-7",
        )}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 sm:px-8">
          <Link href="/" aria-label={`${businessName} — início`} className="relative z-10">
            <Logo />
          </Link>

          <nav aria-label="Principal" className="hidden items-center gap-9 lg:flex">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="group relative text-[0.72rem] font-medium uppercase tracking-[0.24em] text-silver transition-colors hover:text-bone"
              >
                {item.label}
                <span className="absolute -bottom-1.5 left-0 h-px w-full origin-right scale-x-0 bg-gold transition-transform duration-500 ease-[var(--ease-cinema)] group-hover:origin-left group-hover:scale-x-100" />
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            <span className="hidden sm:block">
              <Link href="/agendar" className={cn(btn.base, btn.gold, btn.sm)}>
                <span className={shine} />
                Agendar horário
              </Link>
            </span>
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="grid size-11 place-items-center rounded-full border border-white/15 text-bone transition-colors hover:border-gold lg:hidden"
              aria-label="Abrir menu"
              aria-expanded={open}
              aria-controls="mobile-menu"
            >
              <Menu className="size-5" />
            </button>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {open && (
          <motion.div
            id="mobile-menu"
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            className="fixed inset-0 z-[60] flex flex-col bg-ink lg:hidden"
            initial={{ clipPath: "circle(0% at calc(100% - 44px) 44px)" }}
            animate={{ clipPath: "circle(150% at calc(100% - 44px) 44px)" }}
            exit={{ clipPath: "circle(0% at calc(100% - 44px) 44px)" }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="flex items-center justify-between px-5 py-5">
              <Logo />
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="grid size-11 place-items-center rounded-full border border-white/15"
                aria-label="Fechar menu"
              >
                <X className="size-5" />
              </button>
            </div>
            <nav aria-label="Menu móvel" className="flex flex-1 flex-col justify-center gap-2 px-8">
              {[{ href: "/", label: "Início" }, ...NAV].map((item, i) => (
                <motion.div
                  key={item.href}
                  initial={{ opacity: 0, x: -30 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.25 + i * 0.07, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                >
                  <Link
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className="flex items-baseline gap-4 py-2 font-display text-5xl text-bone"
                  >
                    <span className="font-sans text-xs tracking-widest text-gold">0{i + 1}</span>
                    {item.label}
                  </Link>
                </motion.div>
              ))}
            </nav>
            <motion.div
              className="flex flex-col gap-3 px-8 pb-10"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.6, duration: 0.6 }}
            >
              <Link href="/agendar" onClick={() => setOpen(false)} className={cn(btn.base, btn.gold)}>
                Agendar horário
              </Link>
              <a
                href={waLink(whatsapp, waMessages.contact(businessName))}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(btn.base, btn.ghost)}
              >
                <WhatsAppIcon className="size-4" /> Falar no WhatsApp
              </a>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
