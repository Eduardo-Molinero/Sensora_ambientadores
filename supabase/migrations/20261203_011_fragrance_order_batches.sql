create table if not exists public.sensora_fragrance_order_batches (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.sensora_clients (id),
  commercial_user_id uuid not null references public.sensora_profiles (user_id),
  installation_id uuid references public.sensora_installations (id),
  placement_details text,
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create table if not exists public.sensora_fragrance_order_items (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.sensora_fragrance_order_batches (id) on delete cascade,
  fragrance_name text not null references public.sensora_fragrance_stock (name),
  quantity integer not null check (quantity between 1 and 99),
  unique (batch_id, fragrance_name)
);

create index if not exists sensora_fragrance_order_batches_commercial_idx
  on public.sensora_fragrance_order_batches (commercial_user_id, created_at desc);
create index if not exists sensora_fragrance_order_items_batch_idx
  on public.sensora_fragrance_order_items (batch_id);

alter table public.sensora_fragrance_order_batches enable row level security;
alter table public.sensora_fragrance_order_items enable row level security;
grant select, delete on public.sensora_fragrance_order_batches to authenticated;
grant update (read_at) on public.sensora_fragrance_order_batches to authenticated;
grant select on public.sensora_fragrance_order_items to authenticated;

create policy sensora_fragrance_order_batches_read on public.sensora_fragrance_order_batches
  for select to authenticated using (
    (select public.sensora_is_admin())
    or commercial_user_id = (select auth.uid())
    or exists (
      select 1 from public.sensora_clients as client
      where client.id = sensora_fragrance_order_batches.client_id
        and client.client_user_id = (select auth.uid())
    )
  );

create policy sensora_fragrance_order_batches_update_read on public.sensora_fragrance_order_batches
  for update to authenticated
  using ((select public.sensora_is_admin()) or commercial_user_id = (select auth.uid()))
  with check ((select public.sensora_is_admin()) or commercial_user_id = (select auth.uid()));

create policy sensora_fragrance_order_batches_commercial_delete on public.sensora_fragrance_order_batches
  for delete to authenticated using (commercial_user_id = (select auth.uid()));

create policy sensora_fragrance_order_items_read on public.sensora_fragrance_order_items
  for select to authenticated using (
    exists (
      select 1 from public.sensora_fragrance_order_batches as batch
      where batch.id = sensora_fragrance_order_items.batch_id
        and (
          (select public.sensora_is_admin())
          or batch.commercial_user_id = (select auth.uid())
          or exists (
            select 1 from public.sensora_clients as client
            where client.id = batch.client_id and client.client_user_id = (select auth.uid())
          )
        )
    )
  );

insert into public.sensora_fragrance_order_batches
  (id, client_id, commercial_user_id, installation_id, placement_details, created_at, read_at)
select id, client_id, commercial_user_id, installation_id, placement_details, created_at, read_at
from public.sensora_fragrance_orders
on conflict (id) do nothing;

insert into public.sensora_fragrance_order_items (batch_id, fragrance_name, quantity)
select id, fragrance_name, 1 from public.sensora_fragrance_orders
on conflict (batch_id, fragrance_name) do nothing;

create or replace function public.sensora_order_fragrance_batch(
  requested_items jsonb,
  requested_installation_id uuid,
  requested_placement_details text
)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  assigned_client public.sensora_clients%rowtype;
  requested_item jsonb;
  item_name text;
  item_quantity integer;
  batch_id uuid;
  placement text := pg_catalog.btrim(requested_placement_details, E' \t\n\r\f');
begin
  if public.sensora_user_role() is distinct from 'cliente' then
    raise exception 'Solo los clientes pueden pedir aromas.';
  end if;

  if placement is null or placement = '' or pg_catalog.char_length(placement) > 500 then
    raise exception 'Indica dónde colocar el ambientador (máximo 500 caracteres).';
  end if;
  if requested_items is null or pg_catalog.jsonb_typeof(requested_items) is distinct from 'array' then
    raise exception 'La cesta debe incluir entre 1 y 20 aromas.';
  end if;
  if pg_catalog.jsonb_array_length(requested_items) < 1 or pg_catalog.jsonb_array_length(requested_items) > 20 then
    raise exception 'La cesta debe incluir entre 1 y 20 aromas.';
  end if;
  if exists (
    select item.value->>'name'
    from pg_catalog.jsonb_array_elements(requested_items) as item(value)
    group by item.value->>'name' having pg_catalog.count(*) > 1
  ) then
    raise exception 'Cada aroma solo puede aparecer una vez en la cesta.';
  end if;

  select * into assigned_client from public.sensora_clients
    where client_user_id = auth.uid();
  if not found or assigned_client.commercial_user_id is null then
    raise exception 'No tienes un comercial asignado.';
  end if;
  if requested_installation_id is not null and not exists (
    select 1 from public.sensora_installations
    where id = requested_installation_id and client_id = assigned_client.id
  ) then
    raise exception 'Selecciona una instalación que pertenezca a tu cuenta.';
  end if;

  for requested_item in
    select item.value from pg_catalog.jsonb_array_elements(requested_items) as item(value)
    order by item.value->>'name'
  loop
    item_name := requested_item->>'name';
    if item_name is null or item_name = '' or coalesce(requested_item->>'quantity', '') !~ '^[1-9][0-9]?$' then
      raise exception 'La cesta contiene un aroma o una cantidad no válidos.';
    end if;
    item_quantity := (requested_item->>'quantity')::integer;
    if not exists (select 1 from public.sensora_fragrance_stock where name = item_name and quantity >= item_quantity) then
      raise exception 'Stock insuficiente: %.', item_name;
    end if;
  end loop;

  insert into public.sensora_fragrance_order_batches
    (client_id, commercial_user_id, installation_id, placement_details)
  values (assigned_client.id, assigned_client.commercial_user_id, requested_installation_id, placement)
  returning id into batch_id;

  for requested_item in
    select item.value from pg_catalog.jsonb_array_elements(requested_items) as item(value)
    order by item.value->>'name'
  loop
    item_name := requested_item->>'name';
    item_quantity := (requested_item->>'quantity')::integer;
    update public.sensora_fragrance_stock
      set quantity = quantity - item_quantity
      where name = item_name and quantity >= item_quantity;
    if not found then
      raise exception 'Stock insuficiente: %.', item_name;
    end if;
    insert into public.sensora_fragrance_order_items (batch_id, fragrance_name, quantity)
      values (batch_id, item_name, item_quantity);
  end loop;

  return batch_id;
end;
$$;

revoke all on function public.sensora_order_fragrance_batch(jsonb, uuid, text) from public, anon;
grant execute on function public.sensora_order_fragrance_batch(jsonb, uuid, text) to authenticated;

create or replace function public.sensora_order_fragrance(
  requested_name text,
  requested_installation_id uuid,
  requested_placement_details text
)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.sensora_order_fragrance_batch(
    pg_catalog.jsonb_build_array(pg_catalog.jsonb_build_object('name', requested_name, 'quantity', 1)),
    requested_installation_id,
    requested_placement_details
  );
end;
$$;

revoke all on function public.sensora_order_fragrance(text, uuid, text) from public, anon;
grant execute on function public.sensora_order_fragrance(text, uuid, text) to authenticated;