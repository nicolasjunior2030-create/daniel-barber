import type { Appointment } from "@/lib/types";

export type AppointmentRow = Appointment & {
  customers: { id: string; name: string; phone: string } | null;
  professionals: { id: string; name: string } | null;
  services: { id: string; name: string; duration_minutes: number } | null;
};

export type Stats = {
  period: { from: string; to: string };
  today: AppointmentRow[];
  upcoming: AppointmentRow[];
  customers_total: number;
  appointments_total: number;
  status_counts: Record<string, number>;
  revenue_cents: number;
  paid_appointments: number;
  top_services: { id: string; name: string; count: number }[];
  by_professional: { id: string; name: string; total: number; completed: number; cancelled: number; revenue_cents: number }[];
};
