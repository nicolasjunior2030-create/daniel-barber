import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageShell } from "@/components/site/PageShell";
import { ManageBooking } from "@/components/booking/ManageBooking";
import { customerChangePolicy, getAppointmentByToken } from "@/lib/booking";
import { getSiteData } from "@/lib/data";
import { createServiceClient } from "@/lib/supabase/admin";
import type { Schedule } from "@/lib/types";

export const metadata: Metadata = {
  title: "Meu agendamento",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function ManagePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const appt = await getAppointmentByToken(token).catch(() => null);
  if (!appt) notFound();

  const { settings, hours } = await getSiteData();
  const { data: proSchedules } = await createServiceClient().from("schedules").select("*").eq("professional_id", appt.professional_id);
  const policy = customerChangePolicy(appt, settings);

  return (
    <PageShell settings={settings}>
      <ManageBooking
        token={token}
        initial={{
          id: appt.id,
          code: appt.id.slice(0, 8).toUpperCase(),
          status: appt.status,
          starts_at: appt.starts_at,
          ends_at: appt.ends_at,
          price_cents: appt.price_cents,
          customer_name: appt.customers.name,
          service: { id: appt.service_id, name: appt.services.name, duration_minutes: appt.services.duration_minutes },
          professional: { id: appt.professional_id, name: appt.professionals.name },
          can_cancel: policy.canCancel,
          can_reschedule: policy.canReschedule,
          cancel_min_hours: policy.minHours,
        }}
        businessHours={hours}
        professionalSchedules={(proSchedules || []) as Schedule[]}
        timezone={settings.timezone}
        maxAdvanceDays={settings.max_advance_days}
        whatsapp={settings.whatsapp}
        businessName={settings.business_name}
      />
    </PageShell>
  );
}
