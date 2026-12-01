create table if not exists public.sensora_client_requests (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.sensora_clients (id) on delete cascade,
  commercial_user_id uuid references public.sensora_profiles (user_id) on delete set null,
  installation_id uuid references public.sensora_installations (id) on delete set null,
  request_type text not null default 'Cambio a reponedor'
    check (request_type in ('Cambio a reponedor')),
  details text not null check (char_length(details) between 1 and 1000),
  status text not null default 'PENDIENTE'
    check (status in ('PENDIENTE', 'APROBADA', 'RECHAZADA', 'COMPLETADA')),
  created_at timestamptz not null default now()
);

create index if not exists sensora_client_requests_client_idx
  on public.sensora_client_requests (client_id, created_at desc);
create index if not exists sensora_client_requests_commercial_idx
  on public.sensora_client_requests (commercial_user_id, created_at desc);

alter table public.sensora_client_requests enable row level security;
grant select, delete on public.sensora_client_requests to authenticated;
revoke update on public.sensora_client_requests from authenticated;
grant update (status) on public.sensora_client_requests to authenticated;

create policy sensora_client_requests_read_assigned on public.sensora_client_requests
  for select to authenticated using (
    (select public.sensora_is_admin())
    or commercial_user_id = (select auth.uid())
    or exists (
      select 1 from public.sensora_clients as client
      where client.id = sensora_client_requests.client_id
        and client.client_user_id = (select auth.uid())
    )
  );

create policy sensora_client_requests_commercial_update on public.sensora_client_requests
  for update to authenticated
  using ((select public.sensora_is_admin()) or commercial_user_id = (select auth.uid()))
  with check ((select public.sensora_is_admin()) or commercial_user_id = (select auth.uid()));

create policy sensora_client_requests_client_delete_pending on public.sensora_client_requests
  for delete to authenticated using (
    status = 'PENDIENTE'
    and exists (
      select 1 from public.sensora_clients as client
      where client.id = sensora_client_requests.client_id
        and client.client_user_id = (select auth.uid())
    )
  );

create or replace function public.sensora_create_client_request(
  requested_installation_id uuid,
  requested_details text
)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  assigned_client public.sensora_clients%rowtype;
  request_id uuid;
  request_details text := pg_catalog.regexp_replace(requested_details, '^[[:space:]]+|[[:space:]]+$', '', 'g');
begin
  if public.sensora_user_role() is distinct from 'cliente' then
    raise exception 'Solo los clientes pueden crear solicitudes.';
  end if;

  if request_details is null or request_details = '' or pg_catalog.char_length(request_details) > 1000 then
    raise exception 'Describe la solicitud (máximo 1000 caracteres).';
  end if;

  select * into assigned_client from public.sensora_clients
    where client_user_id = auth.uid();
  if not found then
    raise exception 'No hay una ficha de cliente vinculada a esta cuenta.';
  end if;
  if assigned_client.commercial_user_id is null then
    raise exception 'No tienes un comercial asignado.';
  end if;
  if not exists (
    select 1 from public.sensora_installations as installation
    where installation.id = requested_installation_id
      and installation.client_id = assigned_client.id
  ) then
    raise exception 'La instalación seleccionada no pertenece a tu cuenta.';
  end if;

  insert into public.sensora_client_requests (client_id, commercial_user_id, installation_id, request_type, details)
    values (assigned_client.id, assigned_client.commercial_user_id, requested_installation_id, 'Cambio a reponedor', request_details)
    returning id into request_id;
  return request_id;
end;
$$;

revoke all on function public.sensora_create_client_request(uuid, text) from public, anon;
grant execute on function public.sensora_create_client_request(uuid, text) to authenticated;
