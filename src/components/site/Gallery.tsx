"use client";
import Image from "next/image";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { Reveal, SectionHeading } from "@/components/ui/Reveal";
import { cn } from "@/components/ui/cn";
import { GALLERY_CATEGORIES } from "@/lib/format";
import type { GalleryItem } from "@/lib/types";

const label = (c: string) => GALLERY_CATEGORIES.find((x) => x.value === c)?.label ?? c;

export function Gallery({ items, instagram }: { items: GalleryItem[]; instagram: string | null }) {
  const [filter, setFilter] = useState<string>("todos");
  const [index, setIndex] = useState<number | null>(null);

  const available = useMemo(() => GALLERY_CATEGORIES.filter((c) => items.some((i) => i.category === c.value)), [items]);
  const visible = useMemo(() => (filter === "todos" ? items : items.filter((i) => i.category === filter)), [items, filter]);
  const current = index !== null ? visible[index] : null;

  const go = useCallback(
    (dir: number) => setIndex((i) => (i === null ? i : (i + dir + visible.length) % visible.length)),
    [visible.length],
  );

  useEffect(() => {
    if (index === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIndex(null);
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [index, go]);

  return (
    <section id="galeria" aria-labelledby="galeria-title" className="relative py-24 sm:py-36">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHeading
          id="galeria-title"
          eyebrow="Galeria"
          title="Trabalhos"
          italic="assinados."
          description="Resultados reais, feitos aqui na cadeira da Daniel Barber."
        />

        {items.length === 0 ? (
          <Reveal className="mt-16 grid gap-4 sm:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="relative flex aspect-[4/5] items-end overflow-hidden rounded-2xl border border-white/5 bg-[linear-gradient(160deg,#17171a,#0f0f11)] p-6"
              >
                <span className="absolute right-6 top-6 font-display text-6xl italic text-white/[0.05]">0{i + 1}</span>
                {i === 1 && (
                  <p className="text-sm text-mist">
                    Nossa galeria de resultados está sendo montada com fotos reais dos atendimentos.
                    {instagram && (
                      <>
                        {" "}
                        Acompanhe também no{" "}
                        <a className="text-gold underline-offset-4 hover:underline" href={`https://instagram.com/${instagram}`} target="_blank" rel="noopener noreferrer">
                          @{instagram}
                        </a>
                        .
                      </>
                    )}
                  </p>
                )}
              </div>
            ))}
          </Reveal>
        ) : (
          <>
            <Reveal className="no-scrollbar -mx-5 mt-12 flex gap-2 overflow-x-auto px-5 sm:mx-0 sm:flex-wrap sm:px-0" role="tablist" aria-label="Filtrar por categoria">
              <LayoutGroup id="gallery-filter">
                {[{ value: "todos", label: "Todos" }, ...available].map((c) => {
                  const active = filter === c.value;
                  return (
                    <button
                      key={c.value}
                      role="tab"
                      aria-selected={active}
                      onClick={() => setFilter(c.value)}
                      className={cn(
                        "relative shrink-0 rounded-full px-5 py-2.5 text-[0.68rem] uppercase tracking-[0.2em] transition-colors",
                        active ? "text-ink" : "text-silver hover:text-bone",
                      )}
                    >
                      {active && (
                        <motion.span layoutId="pill" className="absolute inset-0 rounded-full bg-gold" transition={{ type: "spring", stiffness: 380, damping: 32 }} />
                      )}
                      {!active && <span className="absolute inset-0 rounded-full border border-white/15" />}
                      <span className="relative">{c.label}</span>
                    </button>
                  );
                })}
              </LayoutGroup>
            </Reveal>

            <motion.ul layout className="mt-10 columns-2 gap-3 sm:gap-4 lg:columns-3 [&>li]:mb-3 sm:[&>li]:mb-4">
              <AnimatePresence mode="popLayout">
                {visible.map((item, i) => (
                  <motion.li
                    layout
                    key={item.id}
                    initial={{ opacity: 0, scale: 0.94 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.94 }}
                    transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                    className="break-inside-avoid"
                  >
                    <button
                      type="button"
                      onClick={() => setIndex(i)}
                      className="group relative block w-full overflow-hidden rounded-xl border border-white/5 bg-graphite"
                      aria-label={`Ampliar foto${item.title ? `: ${item.title}` : ""}`}
                    >
                      <Image
                        src={item.image_url}
                        alt={item.title || `${label(item.category)} — trabalho da Daniel Barber`}
                        width={item.width || 800}
                        height={item.height || 1000}
                        sizes="(min-width:1024px) 30vw, 50vw"
                        loading="lazy"
                        className="h-auto w-full transition-transform duration-[1.2s] ease-[var(--ease-cinema)] group-hover:scale-105"
                      />
                      <span className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-ink/85 via-transparent to-transparent p-4 text-left opacity-0 transition-opacity duration-500 group-hover:opacity-100 group-focus-visible:opacity-100">
                        <span className="eyebrow">{label(item.category)}</span>
                        {item.title && <span className="mt-1 font-display text-xl text-bone">{item.title}</span>}
                      </span>
                    </button>
                  </motion.li>
                ))}
              </AnimatePresence>
            </motion.ul>
          </>
        )}
      </div>

      <AnimatePresence>
        {current && index !== null && (
          <motion.div
            className="fixed inset-0 z-[80] flex items-center justify-center bg-ink/95 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIndex(null)}
            role="dialog"
            aria-modal="true"
            aria-label="Visualização ampliada"
          >
            <button className="absolute right-4 top-4 z-10 grid size-11 place-items-center rounded-full border border-white/15" aria-label="Fechar" onClick={() => setIndex(null)}>
              <X className="size-5" />
            </button>
            {visible.length > 1 && (
              <>
                <button
                  className="absolute left-3 top-1/2 z-10 grid size-11 -translate-y-1/2 place-items-center rounded-full border border-white/15 bg-ink/50 sm:left-6"
                  aria-label="Anterior"
                  onClick={(e) => {
                    e.stopPropagation();
                    go(-1);
                  }}
                >
                  <ChevronLeft className="size-5" />
                </button>
                <button
                  className="absolute right-3 top-1/2 z-10 grid size-11 -translate-y-1/2 place-items-center rounded-full border border-white/15 bg-ink/50 sm:right-6"
                  aria-label="Próxima"
                  onClick={(e) => {
                    e.stopPropagation();
                    go(1);
                  }}
                >
                  <ChevronRight className="size-5" />
                </button>
              </>
            )}
            <AnimatePresence mode="wait">
              <motion.figure
                key={current.id}
                className="relative flex max-h-[88svh] w-[92vw] max-w-5xl flex-col items-center"
                initial={{ opacity: 0, scale: 0.96, filter: "blur(6px)" }}
                animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                onClick={(e) => e.stopPropagation()}
                drag="x"
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.2}
                onDragEnd={(_, info) => {
                  if (info.offset.x < -80) go(1);
                  if (info.offset.x > 80) go(-1);
                }}
              >
                <div className="relative h-[75svh] w-full">
                  <Image src={current.image_url} alt={current.title || label(current.category)} fill sizes="92vw" className="object-contain" />
                </div>
                <figcaption className="mt-4 text-center">
                  <span className="eyebrow">{label(current.category)}</span>
                  {current.title && <p className="mt-1 font-display text-2xl">{current.title}</p>}
                  {current.description && <p className="mt-1 text-sm text-mist">{current.description}</p>}
                  <p className="mt-2 text-xs text-mist">
                    {index + 1} / {visible.length}
                  </p>
                </figcaption>
              </motion.figure>
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
