/** Estilos de botão compartilhados (links e botões). */
export const btn = {
  base:
    "group relative inline-flex items-center justify-center gap-2.5 overflow-hidden rounded-full px-7 py-3.5 text-[0.72rem] font-semibold uppercase tracking-[0.16em] sm:tracking-[0.22em] transition-[transform,background-color,color,border-color,box-shadow] duration-500 ease-[var(--ease-cinema)] active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50",
  gold:
    "bg-gold text-ink shadow-[0_10px_40px_-12px_rgba(198,164,103,0.55)] hover:bg-gold-soft hover:shadow-[0_18px_50px_-12px_rgba(198,164,103,0.75)]",
  ghost: "border border-bone/25 text-bone hover:border-gold hover:text-gold-soft",
  dark: "border border-line bg-graphite text-bone hover:border-gold/60",
  sm: "px-5 py-2.5 text-[0.66rem]",
};

/** Brilho que atravessa o botão no hover. */
export const shine =
  "pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/40 to-transparent opacity-0 transition-all duration-700 group-hover:left-[120%] group-hover:opacity-100";
