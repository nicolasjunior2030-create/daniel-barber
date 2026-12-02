-- =====================================================================
-- Daniel Barber — dados reais iniciais fornecidos pela empresa.
-- Nenhum profissional, serviço ou preço é criado aqui: esses dados
-- devem ser cadastrados pelo painel administrativo.
-- =====================================================================

insert into public.business_settings (
  id, business_name, tagline, address_street, address_reference, address_district,
  address_city, address_state, whatsapp, timezone
) values (
  1, 'Daniel Barber', 'Seu estilo. Nossa assinatura.', 'Rua Trairi, 433', 'Em frente ao Nordestão',
  'Cidade Alta', 'Natal', 'RN', '5584988050331', 'America/Fortaleza'
)
on conflict (id) do nothing;

-- Horário de funcionamento da barbearia (professional_id nulo)
insert into public.schedules (professional_id, weekday, is_open, open_time, close_time, note) values
  (null, 0, false, null,    null,    'Não confirmado'),
  (null, 1, true,  '08:00', '19:00', null),
  (null, 2, true,  '08:00', '19:00', null),
  (null, 3, true,  '08:00', '19:00', null),
  (null, 4, true,  '08:00', '19:00', null),
  (null, 5, true,  '08:00', '20:30', null),
  (null, 6, true,  '08:00', '20:30', null)
on conflict do nothing;
