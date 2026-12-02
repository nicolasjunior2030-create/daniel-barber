/** "45,90" -> 4590 ; "" -> null */
export function parseMoney(v: string): number | null {
  const s = v.trim();
  if (!s) return null;
  const n = Number(s.replace(/\s|R\$/g, "").replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : NaN;
}
export function moneyInput(cents: number | null | undefined): string {
  return cents == null ? "" : (cents / 100).toFixed(2).replace(".", ",");
}
