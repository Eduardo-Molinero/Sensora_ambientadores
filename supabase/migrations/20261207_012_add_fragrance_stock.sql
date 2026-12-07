create or replace function public.sensora_add_fragrance_stock(
  requested_name text,
  requested_quantity integer
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  updated_quantity integer;
begin
  if not public.sensora_is_admin() then
    raise exception 'Solo los administradores pueden añadir stock.';
  end if;

  if requested_quantity is null or requested_quantity < 1 then
    raise exception 'La cantidad debe ser un entero mayor que cero.';
  end if;

  update public.sensora_fragrance_stock as stock
  set quantity = stock.quantity + requested_quantity
  where stock.name = requested_name
    and stock.quantity <= 2147483647 - requested_quantity
  returning stock.quantity into updated_quantity;

  if not found then
    if not exists (select 1 from public.sensora_fragrance_stock where name = requested_name) then
      raise exception 'El aroma indicado no existe.';
    end if;
    raise exception 'La cantidad supera el límite de stock permitido.';
  end if;

  return updated_quantity;
end;
$$;

revoke all on function public.sensora_add_fragrance_stock(text, integer) from public, anon;
grant execute on function public.sensora_add_fragrance_stock(text, integer) to authenticated;