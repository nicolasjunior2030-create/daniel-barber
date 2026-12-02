import { Header } from "@/components/site/Header";
import { Intro, IntroGate } from "@/components/site/Intro";
import { Hero } from "@/components/site/Hero";
import { Manifesto } from "@/components/site/Manifesto";
import { Services } from "@/components/site/Services";
import { Professionals } from "@/components/site/Professionals";
import { Gallery } from "@/components/site/Gallery";
import { Visit } from "@/components/site/Visit";
import { FinalCta } from "@/components/site/FinalCta";
import { Footer } from "@/components/site/Footer";
import { FloatingActions } from "@/components/site/FloatingActions";
import { MotionProvider } from "@/components/site/MotionProvider";
import { fullAddress, getSiteData, mapsQuery } from "@/lib/data";
import { jsonLdScript, localBusinessJsonLd } from "@/lib/seo";

// Página estática regenerada a cada 5 min e imediatamente após alterações no painel.
export const revalidate = 300;

export default async function HomePage() {
  const { settings, hours, services, professionals, gallery } = await getSiteData();

  return (
    <MotionProvider>
      <IntroGate />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(localBusinessJsonLd(settings, hours)) }} />
      <Intro />
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-full focus:bg-gold focus:px-4 focus:py-2 focus:text-ink">
        Pular para o conteúdo
      </a>
      <Header whatsapp={settings.whatsapp} businessName={settings.business_name} />
      <main id="conteudo">
        <Hero settings={settings} hours={hours} />
        <Manifesto settings={settings} />
        <Services services={services} whatsapp={settings.whatsapp} businessName={settings.business_name} />
        <Professionals
          professionals={professionals}
          services={services}
          shopHours={hours}
          whatsapp={settings.whatsapp}
          businessName={settings.business_name}
        />
        <Gallery items={gallery} instagram={settings.instagram} />
        <Visit settings={settings} hours={hours} mapsQuery={mapsQuery(settings)} address={fullAddress(settings)} />
        <FinalCta whatsapp={settings.whatsapp} businessName={settings.business_name} tagline={settings.tagline} />
      </main>
      <Footer settings={settings} />
      <FloatingActions whatsapp={settings.whatsapp} businessName={settings.business_name} />
    </MotionProvider>
  );
}
