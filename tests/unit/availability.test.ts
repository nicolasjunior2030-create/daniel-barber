import { describe, expect, it } from "vitest";
import { computeAvailability, resolveDayWindow } from "@/lib/availability";
import { zonedToUtc, toLocalDateString, addDays, weekdayOf } from "@/lib/time";
import type { Schedule } from "@/lib/types";

const TZ = "America/Fortaleza";
const day = (weekday: number, open: string | null, close: string | null, extra: Partial<Schedule> = {}): Schedule => ({
  professional_id: null,
  weekday,
  is_open: Boolean(open),
  open_time: open,
  close_time: close,
  break_start: null,
  break_end: null,
  note: null,
  ...extra,
});
const SHOP = [day(0, null, null), ...[1, 2, 3, 4].map((d) => day(d, "08:00", "19:00")), day(5, "08:00", "20:30"), day(6, "08:00", "20:30")];

// 2026-12-07 é segunda-feira
const MONDAY = "2026-12-07";
const NOW = zonedToUtc("2026-12-01", 9 * 60, TZ); // bem antes

const base = {
  date: MONDAY,
  timezone: TZ,
  businessSchedules: SHOP,
  professionalSchedules: [] as Schedule[],
  durationMinutes: 30,
  slotIntervalMinutes: 15,
  busy: [],
  now: NOW,
  minAdvanceMinutes: 60,
  maxAdvanceDays: 30,
};

describe("time utils", () => {
  it("converte horário local de Natal (UTC-3) para UTC", () => {
    expect(zonedToUtc(MONDAY, 8 * 60, TZ).toISOString()).toBe("2026-12-07T11:00:00.000Z");
    expect(toLocalDateString(new Date("2026-12-08T02:30:00Z"), TZ)).toBe("2026-12-07");
    expect(weekdayOf(MONDAY)).toBe(1);
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
});

describe("resolveDayWindow", () => {
  it("domingo fechado", () => {
    expect(resolveDayWindow(0, SHOP, []).window).toBeNull();
  });
  it("interseção com a jornada do profissional", () => {
    const pro = [day(1, "10:00", "22:00", { professional_id: "p", break_start: "12:00", break_end: "13:00" })];
    const { window } = resolveDayWindow(1, SHOP, pro);
    expect(window).toEqual({ open: 600, close: 1140, breaks: [[720, 780]] });
  });
  it("profissional de folga num dia em que a barbearia abre", () => {
    const pro = [day(2, "08:00", "19:00", { professional_id: "p" })];
    expect(resolveDayWindow(1, SHOP, pro).reason).toBe("professional_off");
  });
});

describe("computeAvailability", () => {
  it("gera grade respeitando a duração (último horário termina no fechamento)", () => {
    const r = computeAvailability(base);
    expect(r.open).toBe(true);
    expect(r.slots[0].time).toBe("08:00");
    expect(r.slots.at(-1)!.time).toBe("18:30");
    expect(r.slots.every((s) => s.available)).toBe(true);
  });

  it("sexta vai até 20:30", () => {
    const r = computeAvailability({ ...base, date: "2026-12-11", durationMinutes: 45 });
    expect(r.slots.at(-1)!.time).toBe("19:45");
  });

  it("domingo retorna fechado", () => {
    const r = computeAvailability({ ...base, date: "2026-12-06" });
    expect(r.open).toBe(false);
    expect(r.reason).toBe("closed");
  });

  it("bloqueia horários que sobrepõem um agendamento existente (considerando a duração)", () => {
    const busy = [{ start: zonedToUtc(MONDAY, 10 * 60, TZ), end: zonedToUtc(MONDAY, 10 * 60 + 45, TZ) }];
    const r = computeAvailability({ ...base, busy });
    const get = (t: string) => r.slots.find((s) => s.time === t)!.available;
    expect(get("09:15")).toBe(true); // 09:15–09:45
    expect(get("09:45")).toBe(false); // 09:45–10:15 sobrepõe
    expect(get("10:00")).toBe(false);
    expect(get("10:30")).toBe(false);
    expect(get("10:45")).toBe(true);
  });

  it("omite horários dentro do almoço", () => {
    const pro = SHOP.map((s) => ({ ...s, professional_id: "p", ...(s.is_open ? { break_start: "12:00", break_end: "13:00" } : {}) }));
    const r = computeAvailability({ ...base, professionalSchedules: pro });
    const times = r.slots.map((s) => s.time);
    expect(times).toContain("11:30");
    expect(times).not.toContain("11:45"); // 11:45–12:15 invade o almoço
    expect(times).not.toContain("12:30");
    expect(times).toContain("13:00");
  });

  it("respeita antecedência mínima", () => {
    const now = zonedToUtc(MONDAY, 10 * 60, TZ);
    const r = computeAvailability({ ...base, now });
    expect(r.slots.find((s) => s.time === "10:45")!.available).toBe(false);
    expect(r.slots.find((s) => s.time === "11:00")!.available).toBe(true);
  });

  it("rejeita datas passadas e além do limite", () => {
    expect(computeAvailability({ ...base, date: "2026-11-30" }).reason).toBe("past");
    expect(computeAvailability({ ...base, date: "2027-03-01" }).reason).toBe("too_far");
  });
});
