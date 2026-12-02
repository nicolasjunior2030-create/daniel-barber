import { cn } from "./cn";

export function Logo({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-3", className)} aria-label="Daniel Barber">
      <span className="relative grid size-10 place-items-center rounded-full border border-gold/60">
        <span className="absolute inset-[3px] rounded-full border border-gold/20" />
        <span className="font-display text-[1.05rem] italic leading-none text-gold-soft">DB</span>
      </span>
      {!compact && (
        <span className="flex flex-col leading-none">
          <span className="font-display text-[1.35rem] font-semibold tracking-[0.14em] text-bone">DANIEL</span>
          <span className="mt-1 text-[0.58rem] font-semibold tracking-[0.62em] text-gold">BARBER</span>
        </span>
      )}
    </span>
  );
}
