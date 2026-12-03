alter table public.sensora_client_requests
  add column if not exists commercial_read_at timestamptz;

alter table public.sensora_client_requests
  drop constraint if exists sensora_client_requests_request_type_check;
alter table public.sensora_client_requests
  add constraint sensora_client_requests_request_type_check
  check (request_type in ('Cambio a reponedor', 'Añadir ambientador'));

grant update (commercial_read_at) on public.sensora_client_requests to authenticated;

create or replace function public.sensora_create_ambientador_request(requested_details text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  assigned_client public.sensora_clients%rowtype;
  request_id uuid;
  request_details text := pg_catalog.regexp_replace(requested_details, '^[[:space:]]+|[[:space:]]+$', '', 'g');
begin
  if public.sensora_user_role() is distinct from 'cliente' then
    raise exception 'Solo los clientes pueden crear solicitudes.';
  end if;

  if request_details is null or pg_catalog.char_length(request_details) < 3 or pg_catalog.char_length(request_details) > 1000 then
    raise exception 'Describe dónde necesitas el ambientador (máximo 1000 caracteres).';
  end if;

  select * into assigned_client from public.sensora_clients
    where client_user_id = auth.uid();
  if not found then
    raise exception 'No hay una ficha de cliente vinculada a esta cuenta.';
  end if;
  if assigned_client.commercial_user_id is null then
    raise exception 'No tienes un comercial asignado.';
  end if;

  insert into public.sensora_client_requests (client_id, commercial_user_id, request_type, details)
    values (assigned_client.id, assigned_client.commercial_user_id, 'Añadir ambientador', request_details)
    returning id into request_id;
  return request_id;
end;
$$;

revoke all on function public.sensora_create_ambientador_request(text) from public, anon;
grant execute on function public.sensora_create_ambientador_request(text) to authenticated;