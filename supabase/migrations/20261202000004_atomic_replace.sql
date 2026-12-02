-- Substituições atômicas (numa única transação) da grade semanal e dos
-- serviços de um profissional. SECURITY INVOKER: a RLS do usuário continua valendo.

create or replace function public.replace_schedules(p_professional_id uuid, p_days jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if p_professional_id is null then
    delete from public.schedules where professional_id is null;
  else
    delete from public.schedules where professional_id = p_professional_id;
  end if;

  insert into public.schedules (professional_id, weekday, is_open, open_time, close_time, break_start, break_end, note)
  select p_professional_id, d.weekday, d.is_open, d.open_time, d.close_time, d.break_start, d.break_end, d.note
  from jsonb_to_recordset(coalesce(p_days, '[]'::jsonb)) as d(
    weekday smallint, is_open boolean, open_time time, close_time time,
    break_start time, break_end time, note text
  );
end;
$$;

create or replace function public.replace_professional_services(p_professional_id uuid, p_services jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  delete from public.professional_services where professional_id = p_professional_id;

  insert into public.professional_services (professional_id, service_id, price_cents, duration_minutes)
  select p_professional_id, s.service_id, s.price_cents, s.duration_minutes
  from jsonb_to_recordset(coalesce(p_services, '[]'::jsonb)) as s(
    service_id uuid, price_cents integer, duration_minutes integer
  );
end;
$$;

revoke execute on function public.replace_schedules(uuid, jsonb) from public, anon;
revoke execute on function public.replace_professional_services(uuid, jsonb) from public, anon;
grant execute on function public.replace_schedules(uuid, jsonb) to authenticated;
grant execute on function public.replace_professional_services(uuid, jsonb) to authenticated;
