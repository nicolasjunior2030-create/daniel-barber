-- =====================================================================
-- Daniel Barber — esquema principal
-- Tabelas, relacionamentos, índices, validações e regras de integridade.
-- =====================================================================

create extension if not exists btree_gist with schema extensions;
create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------
do $$ begin
  create type public.appointment_status as enum ('pending', 'confirmed', 'completed', 'cancelled', 'no_show');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.admin_role as enum ('owner', 'manager', 'barber');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.gallery_category as enum ('degrade', 'social', 'tesoura', 'barba', 'infantil', 'outros');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------
-- Função utilitária para updated_at
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- business_settings (linha única, id = 1)
-- ---------------------------------------------------------------------
create table if not exists public.business_settings (
  id                    smallint primary key default 1 check (id = 1),
  business_name         text not null default 'Daniel Barber' check (char_length(business_name) between 2 and 80),
  tagline               text not null default 'Seu estilo. Nossa assinatura.' check (char_length(tagline) <= 120),
  about_text            text check (char_length(about_text) <= 2000),
  address_street        text not null default '' check (char_length(address_street) <= 160),
  address_reference     text check (char_length(address_reference) <= 160),
  address_district      text check (char_length(address_district) <= 80),
  address_city          text not null default '' check (char_length(address_city) <= 80),
  address_state         text not null default '' check (char_length(address_state) <= 2),
  address_postal_code   text check (address_postal_code is null or address_postal_code ~ '^[0-9]{5}-?[0-9]{3}$'),
  latitude              numeric(9, 6),
  longitude             numeric(9, 6),
  whatsapp              text not null default '' check (whatsapp = '' or whatsapp ~ '^[0-9]{10,15}$'),
  phone                 text check (phone is null or phone ~ '^[0-9]{10,15}$'),
  email                 text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  instagram             text check (instagram is null or instagram ~ '^[A-Za-z0-9._]{1,30}$'),
  hero_image_url        text check (char_length(hero_image_url) <= 500),
  about_image_url       text check (char_length(about_image_url) <= 500),
  timezone              text not null default 'America/Fortaleza',
  -- regras de agendamento
  slot_interval_minutes integer not null default 15 check (slot_interval_minutes in (5, 10, 15, 20, 30, 60)),
  min_advance_minutes   integer not null default 60 check (min_advance_minutes between 0 and 10080),
  max_advance_days      integer not null default 30 check (max_advance_days between 1 and 365),
  cancel_min_hours      integer not null default 2 check (cancel_min_hours between 0 and 168),
  allow_customer_cancel boolean not null default true,
  allow_customer_reschedule boolean not null default true,
  auto_confirm          boolean not null default true,
  booking_enabled       boolean not null default true,
  updated_at            timestamptz not null default now()
);

create trigger trg_business_settings_updated
  before update on public.business_settings
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- professionals
-- ---------------------------------------------------------------------
create table if not exists public.professionals (
  id             uuid primary key default gen_random_uuid(),
  slug           text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  name           text not null check (char_length(name) between 2 and 80),
  role_title     text check (char_length(role_title) <= 80),
  bio            text check (char_length(bio) <= 1200),
  specialties    text[] not null default '{}' check (cardinality(specialties) <= 12),
  photo_url      text check (char_length(photo_url) <= 500),
  instagram      text check (instagram is null or instagram ~ '^[A-Za-z0-9._]{1,30}$'),
  is_active      boolean not null default true,
  display_order  integer not null default 0,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create index if not exists idx_professionals_active_order on public.professionals (is_active, display_order);

create trigger trg_professionals_updated
  before update on public.professionals
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- services
-- ---------------------------------------------------------------------
create table if not exists public.services (
  id               uuid primary key default gen_random_uuid(),
  name             text not null check (char_length(name) between 2 and 80),
  description      text check (char_length(description) <= 600),
  category         text check (char_length(category) <= 40),
  duration_minutes integer not null check (duration_minutes between 5 and 480),
  -- preço em centavos; nulo = "sob consulta"
  price_cents      integer check (price_cents is null or price_cents between 0 and 10000000),
  is_active        boolean not null default true,
  display_order    integer not null default 0,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index if not exists idx_services_active_order on public.services (is_active, display_order);

create trigger trg_services_updated
  before update on public.services
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- professional_services (N:N) com preço/duração individuais opcionais
-- ---------------------------------------------------------------------
create table if not exists public.professional_services (
  professional_id  uuid not null references public.professionals (id) on delete cascade,
  service_id       uuid not null references public.services (id) on delete cascade,
  price_cents      integer check (price_cents is null or price_cents between 0 and 10000000),
  duration_minutes integer check (duration_minutes is null or duration_minutes between 5 and 480),
  primary key (professional_id, service_id)
);

create index if not exists idx_prof_services_service on public.professional_services (service_id);

-- ---------------------------------------------------------------------
-- schedules
--   professional_id nulo  -> horário de funcionamento da barbearia
--   professional_id preenchido -> jornada individual do profissional
-- weekday: 0 = domingo ... 6 = sábado
-- ---------------------------------------------------------------------
create table if not exists public.schedules (
  id              uuid primary key default gen_random_uuid(),
  professional_id uuid references public.professionals (id) on delete cascade,
  weekday         smallint not null check (weekday between 0 and 6),
  is_open         boolean not null default true,
  open_time       time,
  close_time      time,
  break_start     time,
  break_end       time,
  note            text check (char_length(note) <= 120),
  constraint schedules_open_requires_times check (
    not is_open or (open_time is not null and close_time is not null and open_time < close_time)
  ),
  constraint schedules_break_valid check (
    (break_start is null and break_end is null)
    or (break_start is not null and break_end is not null and break_start < break_end)
  ),
  constraint schedules_break_inside check (
    break_start is null or not is_open or (break_start >= open_time and break_end <= close_time)
  )
);

create unique index if not exists uq_schedules_business_weekday
  on public.schedules (weekday) where professional_id is null;
create unique index if not exists uq_schedules_professional_weekday
  on public.schedules (professional_id, weekday) where professional_id is not null;

-- ---------------------------------------------------------------------
-- customers (dados pessoais — acesso restrito)
-- ---------------------------------------------------------------------
create table if not exists public.customers (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 2 and 80),
  phone       text not null unique check (phone ~ '^[0-9]{10,15}$'),
  email       text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  notes       text check (char_length(notes) <= 1000),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists idx_customers_name on public.customers (lower(name));

create trigger trg_customers_updated
  before update on public.customers
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- appointments
-- ---------------------------------------------------------------------
create table if not exists public.appointments (
  id                  uuid primary key default gen_random_uuid(),
  customer_id         uuid not null references public.customers (id) on delete cascade,
  professional_id     uuid not null references public.professionals (id) on delete restrict,
  service_id          uuid not null references public.services (id) on delete restrict,
  starts_at           timestamptz not null,
  ends_at             timestamptz not null,
  status              public.appointment_status not null default 'pending',
  price_cents         integer check (price_cents is null or price_cents >= 0),
  paid_amount_cents   integer check (paid_amount_cents is null or paid_amount_cents >= 0),
  payment_method      text check (payment_method in ('dinheiro', 'pix', 'credito', 'debito', 'outro')),
  customer_notes      text check (char_length(customer_notes) <= 500),
  internal_notes      text check (char_length(internal_notes) <= 1000),
  source              text not null default 'site' check (source in ('site', 'admin', 'whatsapp')),
  manage_token_hash   text unique,
  cancel_reason       text check (char_length(cancel_reason) <= 300),
  cancelled_at        timestamptz,
  confirmed_at        timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint appointments_time_order check (ends_at > starts_at),
  constraint appointments_max_length check (ends_at - starts_at <= interval '8 hours'),
  -- Garantia definitiva contra dois clientes no mesmo horário com o mesmo profissional,
  -- mesmo em requisições simultâneas.
  constraint appointments_no_overlap exclude using gist (
    professional_id with =,
    tstzrange(starts_at, ends_at, '[)') with &&
  ) where (status in ('pending', 'confirmed'))
);

create index if not exists idx_appointments_prof_start on public.appointments (professional_id, starts_at);
create index if not exists idx_appointments_start on public.appointments (starts_at);
create index if not exists idx_appointments_customer on public.appointments (customer_id, starts_at desc);
create index if not exists idx_appointments_status_start on public.appointments (status, starts_at);
create index if not exists idx_appointments_service on public.appointments (service_id);

create trigger trg_appointments_updated
  before update on public.appointments
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- blocked_times (folgas, feriados, compromissos)
--   professional_id nulo -> bloqueio da barbearia inteira
-- ---------------------------------------------------------------------
create table if not exists public.blocked_times (
  id              uuid primary key default gen_random_uuid(),
  professional_id uuid references public.professionals (id) on delete cascade,
  starts_at       timestamptz not null,
  ends_at         timestamptz not null,
  reason          text check (char_length(reason) <= 200),
  created_by      uuid references auth.users (id) on delete set null,
  created_at      timestamptz not null default now(),
  constraint blocked_times_order check (ends_at > starts_at)
);

create index if not exists idx_blocked_times_range on public.blocked_times using gist (tstzrange(starts_at, ends_at, '[)'));
create index if not exists idx_blocked_times_prof on public.blocked_times (professional_id, starts_at);

-- ---------------------------------------------------------------------
-- gallery
-- ---------------------------------------------------------------------
create table if not exists public.gallery (
  id              uuid primary key default gen_random_uuid(),
  image_url       text not null check (char_length(image_url) <= 500),
  storage_path    text check (char_length(storage_path) <= 300),
  title           text check (char_length(title) <= 120),
  description     text check (char_length(description) <= 500),
  category        public.gallery_category not null default 'outros',
  professional_id uuid references public.professionals (id) on delete set null,
  width           integer check (width is null or width > 0),
  height          integer check (height is null or height > 0),
  is_published    boolean not null default true,
  display_order   integer not null default 0,
  created_at      timestamptz not null default now()
);

create index if not exists idx_gallery_published on public.gallery (is_published, category, display_order, created_at desc);

-- ---------------------------------------------------------------------
-- admin_users (vincula usuários do Supabase Auth a uma função)
-- ---------------------------------------------------------------------
create table if not exists public.admin_users (
  user_id         uuid primary key references auth.users (id) on delete cascade,
  name            text not null check (char_length(name) between 2 and 80),
  role            public.admin_role not null default 'manager',
  -- restrict: um profissional com acesso ao painel não pode ser excluído sem antes remover o acesso
  professional_id uuid references public.professionals (id) on delete restrict,
  is_active       boolean not null default true,
  created_at      timestamptz not null default now(),
  constraint admin_users_barber_has_professional check (role <> 'barber' or professional_id is not null)
);

-- ---------------------------------------------------------------------
-- rate_limits (janela fixa; acessada apenas pelo servidor via service_role)
-- ---------------------------------------------------------------------
create table if not exists public.rate_limits (
  key          text not null,
  window_start timestamptz not null,
  hits         integer not null default 0,
  primary key (key, window_start)
);

create index if not exists idx_rate_limits_window on public.rate_limits (window_start);
