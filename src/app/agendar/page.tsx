import type { Metadata } from "next";
import { PageShell } from "@/components/site/PageShell";
import { BookingWizard } from "@/components/booking/BookingWizard";
import { getSiteData } from "@/lib/data";

export const metadata: Metadata = {
  title: "Agendar horário",
  description: "Agende seu corte ou barba online na Daniel Barber, em Natal - RN. Escolha o serviço, o profissional e o melhor horário.",
  alternates: { canonical: "/agendar" },
};

export const revalidate = 300;

export default async function AgendarPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [{ settings, hours, services, professionals }, sp] = await Promise.all([getSiteData(), searchParams]);
  const pick = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);
  const bookable = professionals.filter((p) => p.professional_services.length > 0);

  return (
    <PageShell settings={settings}>
      <header className="mb-12 max-w-2xl">
        <p className="eyebrow flex items-center gap-4">
          <span className="hairline block h-px w-10" /> Agendamento online
        </p>
        <h1 className="mt-5 font-display text-5xl font-medium leading-[0.95] sm:text-7xl">
          Reserve seu <em className="text-gold-gradient font-normal">horário.</em>
        </h1>
      </header>
      <BookingWizard
        settings={settings}
        services={services}
        professionals={bookable}
        businessHours={hours}
        initialServiceId={pick(sp.servico)}
        initialProfessionalId={pick(sp.profissional)}
      />
    </PageShell>
  );
}
