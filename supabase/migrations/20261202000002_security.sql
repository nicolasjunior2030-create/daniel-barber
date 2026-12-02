-- =====================================================================
-- Daniel Barber — segurança: funções de permissão, RLS, políticas,
-- funções transacionais e storage.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Funções de permissão (SECURITY DEFINER para evitar recursão em RLS)
-- ---------------------------------------------------------------------
create or replace function public.current_admin_role()
returns public.admin_role
language sql
stable
security definer
set search_path = ''
as $$
  select role from public.admin_users
  where user_id = (select auth.uid()) and is_active
$$;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admin_users where user_id = (select auth.uid()) and is_active)
$$;

create or replace function public.is_manager()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admin_users
    where user_id = (select auth.uid()) and is_active and role in ('owner', 'manager')
  )
$$;

create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admin_users
    where user_id = (select auth.uid()) and is_active and role = 'owner'
  )
$$;

create or replace function public.staff_professional_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select professional_id from public.admin_users
  where user_id = (select auth.uid()) and is_active
$$;

revoke execute on function public.current_admin_role() from public, anon;
revoke execute on function public.is_staff() from public, anon;
revoke execute on function public.is_manager() from public, anon;
revoke execute on function public.is_owner() from public, anon;
revoke execute on function public.staff_professional_id() from public, anon;
grant execute on function public.current_admin_role() to authenticated;
grant execute on function public.is_staff() to authenticated;
grant execute on function public.is_manager() to authenticated;
grant execute on function public.is_owner() to authenticated;
grant execute on function public.staff_professional_id() to authenticated;

-- ---------------------------------------------------------------------
-- Habilitar RLS em todas as tabelas
-- ---------------------------------------------------------------------
alter table public.business_settings     enable row level security;
alter table public.professionals         enable row level security;
alter table public.services              enable row level security;
alter table public.professional_services enable row level security;
alter table public.schedules             enable row level security;
alter table public.customers             enable row level security;
alter table public.appointments          enable row level security;
alter table public.blocked_times         enable row level security;
alter table public.gallery               enable row level security;
alter table public.admin_users           enable row level security;
alter table public.rate_limits           enable row level security;

-- ---------------------------------------------------------------------
-- business_settings: leitura pública, edição por gerentes
-- ---------------------------------------------------------------------
create policy settings_public_read on public.business_settings
  for select to anon, authenticated using (true);
create policy settings_manager_update on public.business_settings
  for update to authenticated using ((select public.is_manager())) with check ((select public.is_manager()));

-- ---------------------------------------------------------------------
-- professionals
-- ---------------------------------------------------------------------
create policy professionals_anon_read on public.professionals
  for select to anon using (is_active);
create policy professionals_auth_read on public.professionals
  for select to authenticated using (is_active or (select public.is_staff()));
create policy professionals_manager_insert on public.professionals
  for insert to authenticated with check ((select public.is_manager()));
create policy professionals_manager_update on public.professionals
  for update to authenticated using ((select public.is_manager())) with check ((select public.is_manager()));
create policy professionals_manager_delete on public.professionals
  for delete to authenticated using ((select public.is_manager()));

-- ---------------------------------------------------------------------
-- services
-- ---------------------------------------------------------------------
create policy services_anon_read on public.services
  for select to anon using (is_active);
create policy services_auth_read on public.services
  for select to authenticated using (is_active or (select public.is_staff()));
create policy services_manager_insert on public.services
  for insert to authenticated with check ((select public.is_manager()));
create policy services_manager_update on public.services
  for update to authenticated using ((select public.is_manager())) with check ((select public.is_manager()));
create policy services_manager_delete on public.services
  for delete to authenticated using ((select public.is_manager()));

-- ---------------------------------------------------------------------
-- professional_services
-- ---------------------------------------------------------------------
create policy prof_services_public_read on public.professional_services
  for select to anon, authenticated using (true);
create policy prof_services_manager_insert on public.professional_services
  for insert to authenticated with check ((select public.is_manager()));
create policy prof_services_manager_update on public.professional_services
  for update to authenticated using ((select public.is_manager())) with check ((select public.is_manager()));
create policy prof_services_manager_delete on public.professional_services
  for delete to authenticated using ((select public.is_manager()));

-- ---------------------------------------------------------------------
-- schedules
-- ---------------------------------------------------------------------
create policy schedules_public_read on public.schedules
  for select to anon, authenticated using (true);
create policy schedules_manager_insert on public.schedules
  for insert to authenticated with check ((select public.is_manager()));
create policy schedules_manager_update on public.schedules
  for update to authenticated using ((select public.is_manager())) with check ((select public.is_manager()));
create policy schedules_manager_delete on public.schedules
  for delete to authenticated using ((select public.is_manager()));

-- ---------------------------------------------------------------------
-- customers: somente equipe
-- ---------------------------------------------------------------------
create policy customers_staff_read on public.customers
  for select to authenticated using ((select public.is_staff()));
create policy customers_manager_insert on public.customers
  for insert to authenticated with check ((select public.is_manager()));
create policy customers_manager_update on public.customers
  for update to authenticated using ((select public.is_manager())) with check ((select public.is_manager()));
create policy customers_manager_delete on public.customers
  for delete to authenticated using ((select public.is_manager()));

-- ---------------------------------------------------------------------
-- appointments: gerentes veem tudo; barbeiros veem apenas a própria agenda
-- ---------------------------------------------------------------------
create policy appointments_staff_read on public.appointments
  for select to authenticated using (
    (select public.is_manager())
    or professional_id = (select public.staff_professional_id())
  );
create policy appointments_manager_insert on public.appointments
  for insert to authenticated with check ((select public.is_manager()));
create policy appointments_staff_update on public.appointments
  for update to authenticated
  using ((select public.is_manager()) or professional_id = (select public.staff_professional_id()))
  with check ((select public.is_manager()) or professional_id = (select public.staff_professional_id()));
create policy appointments_manager_delete on public.appointments
  for delete to authenticated using ((select public.is_manager()));

-- ---------------------------------------------------------------------
-- blocked_times
-- ---------------------------------------------------------------------
create policy blocked_staff_read on public.blocked_times
  for select to authenticated using ((select public.is_staff()));
create policy blocked_staff_insert on public.blocked_times
  for insert to authenticated with check (
    (select public.is_manager())
    or (professional_id is not null and professional_id = (select public.staff_professional_id()))
  );
create policy blocked_staff_delete on public.blocked_times
  for delete to authenticated using (
    (select public.is_manager())
    or (professional_id is not null and professional_id = (select public.staff_professional_id()))
  );

-- ---------------------------------------------------------------------
-- gallery
-- ---------------------------------------------------------------------
create policy gallery_anon_read on public.gallery
  for select to anon using (is_published);
create policy gallery_auth_read on public.gallery
  for select to authenticated using (is_published or (select public.is_staff()));
create policy gallery_manager_insert on public.gallery
  for insert to authenticated with check ((select public.is_manager()));
create policy gallery_manager_update on public.gallery
  for update to authenticated using ((select public.is_manager())) with check ((select public.is_manager()));
create policy gallery_manager_delete on public.gallery
  for delete to authenticated using ((select public.is_manager()));

-- ---------------------------------------------------------------------
-- admin_users: cada usuário vê o próprio registro; dono gerencia todos
-- ---------------------------------------------------------------------
create policy admin_users_self_read on public.admin_users
  for select to authenticated using (user_id = (select auth.uid()) or (select public.is_manager()));
create policy admin_users_owner_insert on public.admin_users
  for insert to authenticated with check ((select public.is_owner()));
create policy admin_users_owner_update on public.admin_users
  for update to authenticated using ((select public.is_owner())) with check ((select public.is_owner()));
create policy admin_users_owner_delete on public.admin_users
  for delete to authenticated using ((select public.is_owner()));

-- rate_limits: nenhuma política => nenhum acesso para anon/authenticated.

-- Tabelas privadas não ficam acessíveis ao papel anon nem por GRANT.
revoke all on public.customers, public.appointments, public.blocked_times, public.admin_users, public.rate_limits from anon;
revoke all on public.rate_limits from authenticated;

-- ---------------------------------------------------------------------
-- Rate limiting (janela fixa) — chamado somente pelo servidor
-- Retorna true se a requisição pode prosseguir.
-- ---------------------------------------------------------------------
create or replace function public.rate_limit_hit(p_key text, p_limit integer, p_window_seconds integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_window timestamptz;
  v_hits integer;
begin
  v_window := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);

  insert into public.rate_limits as rl (key, window_start, hits)
  values (p_key, v_window, 1)
  on conflict (key, window_start) do update set hits = rl.hits + 1
  returning hits into v_hits;

  -- limpeza oportunista de janelas antigas
  if random() < 0.02 then
    delete from public.rate_limits where window_start < now() - interval '1 day';
  end if;

  return v_hits <= p_limit;
end;
$$;

revoke execute on function public.rate_limit_hit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.rate_limit_hit(text, integer, integer) to service_role;

-- ---------------------------------------------------------------------
-- Criação transacional de agendamento (cliente + agendamento)
-- O conflito de horários é garantido pela constraint de exclusão
-- appointments_no_overlap (erro 23P01).
-- ---------------------------------------------------------------------
create or replace function public.book_appointment(
  p_customer_name     text,
  p_customer_phone    text,
  p_professional_id   uuid,
  p_service_id        uuid,
  p_starts_at         timestamptz,
  p_ends_at           timestamptz,
  p_price_cents       integer,
  p_status            public.appointment_status,
  p_source            text,
  p_customer_notes    text,
  p_manage_token_hash text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_customer_id uuid;
  v_appointment_id uuid;
begin
  insert into public.customers (name, phone)
  values (p_customer_name, p_customer_phone)
  on conflict (phone) do update set name = excluded.name
  returning id into v_customer_id;

  insert into public.appointments (
    customer_id, professional_id, service_id, starts_at, ends_at,
    status, price_cents, source, customer_notes, manage_token_hash, confirmed_at
  ) values (
    v_customer_id, p_professional_id, p_service_id, p_starts_at, p_ends_at,
    p_status, p_price_cents, p_source, nullif(p_customer_notes, ''), p_manage_token_hash,
    case when p_status = 'confirmed' then now() else null end
  )
  returning id into v_appointment_id;

  return v_appointment_id;
end;
$$;

revoke execute on function public.book_appointment(text, text, uuid, uuid, timestamptz, timestamptz, integer, public.appointment_status, text, text, text) from public, anon, authenticated;
grant execute on function public.book_appointment(text, text, uuid, uuid, timestamptz, timestamptz, integer, public.appointment_status, text, text, text) to service_role;

-- ---------------------------------------------------------------------
-- Storage: bucket público de mídia (fotos de profissionais, galeria, site)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Bucket público: as imagens são servidas pela URL pública sem política de SELECT,
-- o que também impede que visitantes listem todos os arquivos do bucket.
-- Gerentes precisam de SELECT para que o Storage consiga substituir/remover arquivos.
create policy media_manager_select on storage.objects
  for select to authenticated using (bucket_id = 'media' and (select public.is_manager()));
create policy media_manager_insert on storage.objects
  for insert to authenticated with check (bucket_id = 'media' and (select public.is_manager()));
create policy media_manager_update on storage.objects
  for update to authenticated using (bucket_id = 'media' and (select public.is_manager()));
create policy media_manager_delete on storage.objects
  for delete to authenticated using (bucket_id = 'media' and (select public.is_manager()));
