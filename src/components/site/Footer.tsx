import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import { WhatsAppIcon } from "@/components/ui/icons";
import { formatPhone } from "@/lib/format";
import { waLink, waMessages } from "@/lib/whatsapp";
import type { BusinessSettings } from "@/lib/types";

export function Footer({ settings }: { settings: BusinessSettings }) {
  const year = new Date().getFullYear();
  return (
    <footer className="border-t border-white/5 bg-ink pb-28 pt-16 sm:pb-12">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 sm:px-8 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-5 max-w-sm font-display text-xl italic text-silver">{settings.tagline}</p>
        </div>
        <div className="text-sm text-mist">
          <p className="text-[0.66rem] uppercase tracking-[0.28em] text-silver">Endereço</p>
          <p className="mt-3 leading-relaxed">
            {settings.address_street}
            {settings.address_reference && <><br />{settings.address_reference}</>}
            <br />
            {[settings.address_district, `${settings.address_city} - ${settings.address_state}`].filter(Boolean).join(", ")}
          </p>
        </div>
        <div className="text-sm text-mist">
          <p className="text-[0.66rem] uppercase tracking-[0.28em] text-silver">Contato</p>
          <a className="mt-3 inline-flex items-center gap-2 hover:text-gold" href={waLink(settings.whatsapp, waMessages.contact(settings.business_name))} target="_blank" rel="noopener noreferrer">
            <WhatsAppIcon className="size-4" /> {formatPhone(settings.whatsapp)}
          </a>
          <nav aria-label="Rodapé" className="mt-4 flex flex-col gap-2">
            <Link href="/agendar" className="hover:text-gold">Agendar horário</Link>
            <Link href="/#servicos" className="hover:text-gold">Serviços</Link>
            <Link href="/#galeria" className="hover:text-gold">Galeria</Link>
          </nav>
        </div>
      </div>
      <div className="mx-auto mt-14 flex max-w-7xl flex-col justify-between gap-3 border-t border-white/5 px-5 pt-6 text-xs text-mist/70 sm:flex-row sm:px-8">
        <p>© {year} {settings.business_name}. Todos os direitos reservados.</p>
        <Link href="/admin" className="hover:text-gold" rel="nofollow">Área da equipe</Link>
      </div>
    </footer>
  );
}
