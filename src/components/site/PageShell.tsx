import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { FloatingActions } from "@/components/site/FloatingActions";
import { MotionProvider } from "@/components/site/MotionProvider";
import type { BusinessSettings } from "@/lib/types";

/** Estrutura das páginas internas (agendamento, gerenciar agendamento). */
export function PageShell({ settings, children }: { settings: BusinessSettings; children: React.ReactNode }) {
  return (
    <MotionProvider>
      <Header whatsapp={settings.whatsapp} businessName={settings.business_name} />
      <main id="conteudo" className="relative min-h-[80svh] overflow-hidden pb-24 pt-32 sm:pt-40">
        <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[60vh] bg-[radial-gradient(ellipse_at_top,rgba(198,164,103,0.12),transparent_60%)]" />
        <div className="mx-auto max-w-6xl px-5 sm:px-8">{children}</div>
      </main>
      <Footer settings={settings} />
      <FloatingActions whatsapp={settings.whatsapp} businessName={settings.business_name} showBookBar={false} />
    </MotionProvider>
  );
}
