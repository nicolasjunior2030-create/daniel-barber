"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CalendarDays } from "lucide-react";
import { WhatsAppIcon } from "@/components/ui/icons";
import { waLink, waMessages } from "@/lib/whatsapp";

/** Botão flutuante do WhatsApp e barra fixa de agendamento no celular. */
export function FloatingActions({ whatsapp, businessName, showBookBar = true }: { whatsapp: string; businessName: string; showBookBar?: boolean }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > window.innerHeight * 0.6);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <>
      <motion.a
        href={waLink(whatsapp, waMessages.contact(businessName))}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Falar com a barbearia no WhatsApp"
        className="fixed bottom-24 right-4 z-40 grid size-14 place-items-center rounded-full bg-[#1f9d55] text-white shadow-[0_12px_40px_-8px_rgba(31,157,85,0.6)] sm:bottom-6 sm:right-6"
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ delay: 2.5, type: "spring", stiffness: 260, damping: 18 }}
        whileHover={{ scale: 1.08 }}
        whileTap={{ scale: 0.94 }}
      >
        <WhatsAppIcon className="size-7" />
      </motion.a>

      {showBookBar && (
        <AnimatePresence>
          {visible && (
            <motion.div
              className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-ink/85 p-3 backdrop-blur-xl sm:hidden"
              style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            >
              <Link
                href="/agendar"
                className="flex w-full items-center justify-center gap-2 rounded-full bg-gold py-3.5 text-[0.72rem] font-semibold uppercase tracking-[0.22em] text-ink active:scale-[0.98]"
              >
                <CalendarDays className="size-4" /> Agendar horário
              </Link>
            </motion.div>
          )}
        </AnimatePresence>
      )}
    </>
  );
}
