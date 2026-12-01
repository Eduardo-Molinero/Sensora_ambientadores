grant delete on public.sensora_fragrance_orders to authenticated;

drop policy if exists sensora_fragrance_orders_commercial_delete on public.sensora_fragrance_orders;
create policy sensora_fragrance_orders_commercial_delete on public.sensora_fragrance_orders
  for delete to authenticated using (commercial_user_id = (select auth.uid()));
