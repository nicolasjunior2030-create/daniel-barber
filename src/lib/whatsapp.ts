/** Gera links wa.me com mensagens pré-preenchidas. */
export function waLink(phone: string, message?: string): string {
  const num = (phone || "").replace(/\D/g, "");
  const base = `https://wa.me/${num}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

export const waMessages = {
  booking: (business: string) =>
    `Olá, ${business}! Gostaria de agendar um horário. Poderia me informar a disponibilidade?`,
  question: (business: string) => `Olá, ${business}! Tenho uma dúvida:`,
  contact: (business: string) => `Olá, ${business}! Vim pelo site e gostaria de falar com vocês.`,
  serviceInterest: (business: string, service: string, professional?: string) =>
    `Olá, ${business}! Tenho interesse no serviço "${service}"${professional ? ` com ${professional}` : ""}. Poderia me passar mais informações?`,
  /** Mensagem com os dados de um agendamento já registrado no sistema. */
  appointment: (p: {
    business: string;
    customer: string;
    service: string;
    professional: string;
    when: string;
    status: string;
    code: string;
  }) =>
    [
      `Olá, ${p.business}! Fiz um agendamento pelo site:`,
      ``,
      `• Cliente: ${p.customer}`,
      `• Serviço: ${p.service}`,
      `• Profissional: ${p.professional}`,
      `• Data e hora: ${p.when}`,
      `• Situação no sistema: ${p.status}`,
      `• Código: ${p.code}`,
    ].join("\n"),
};
