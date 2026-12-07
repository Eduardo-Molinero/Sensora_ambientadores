import { supabase } from './supabase';

export interface FragranceStock {
  name: string;
  quantity: number;
}

export interface FragranceOrder {
  id: string;
  client_id: string;
  created_at: string;
  read_at: string | null;
  placement_details: string | null;
  items: { fragrance_name: string; quantity: number }[];
  sensora_clients: {
    name: string;
    company_name: string;
    contact_name: string;
    email: string;
    phone: string;
    city: string;
    status: string;
  } | null;
  sensora_installations: {
    location_name: string;
    floor_number: string;
    room_number: string;
    product_name: string;
    scent: string;
    status: string;
  } | null;
}

const fragranceOrderFields = 'id, client_id, created_at, read_at, placement_details, items:sensora_fragrance_order_items(fragrance_name, quantity), sensora_clients(name, company_name, contact_name, email, phone, city, status), sensora_installations(location_name, floor_number, room_number, product_name, scent, status)';

export const loadFragranceStock = async (): Promise<FragranceStock[]> => {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.');
  const { data, error } = await supabase.from('sensora_fragrance_stock').select('name, quantity');
  if (error) throw new Error('No se pudo consultar el stock de aromas.');
  return data ?? [];
};

export const addFragranceStock = async (name: string, quantity: number): Promise<void> => {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.');
  const { error } = await supabase.rpc('sensora_add_fragrance_stock', {
    requested_name: name,
    requested_quantity: quantity,
  });
  if (error) {
    if (error.message.includes('límite')) throw new Error('La cantidad supera el límite de stock permitido.');
    if (error.message.includes('no existe')) throw new Error('Este aroma no está registrado en el stock.');
    throw new Error('No se pudieron añadir las unidades al stock.');
  }
};

export const orderFragrances = async (
  items: { name: string; quantity: number }[],
  placementDetails: string,
): Promise<void> => {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.');
  const { error } = await supabase.rpc('sensora_order_fragrance_batch', {
    requested_items: items,
    requested_installation_id: null,
    requested_placement_details: placementDetails.trim(),
  });
  if (error) {
    if (error.message.includes('Stock insuficiente')) throw new Error(error.message.replace(/^.*Stock insuficiente:\s*/, 'Stock insuficiente: '));
    if (error.message.includes('comercial asignado')) throw new Error('No tienes un comercial asignado.');
    if (error.message.includes('dónde colocar')) throw new Error('Indica dónde colocar el ambientador.');
    if (error.message.includes('instalación')) throw new Error('La instalación seleccionada ya no está disponible.');
    throw new Error('No se pudo realizar el pedido. Comprueba el stock e inténtalo de nuevo.');
  }
};

export const loadFragranceOrders = async (): Promise<FragranceOrder[]> => {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.');
  const { data, error } = await supabase.from('sensora_fragrance_order_batches')
    .select(fragranceOrderFields)
    .order('created_at', { ascending: false })
    .overrideTypes<FragranceOrder[], { merge: false }>();
  if (error) throw new Error('No se pudieron cargar las notificaciones.');
  return data ?? [];
};

export const loadFragranceOrder = async (id: string): Promise<FragranceOrder | null> => {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.');
  const { data, error } = await supabase.from('sensora_fragrance_order_batches')
    .select(fragranceOrderFields).eq('id', id).maybeSingle()
    .overrideTypes<FragranceOrder | null, { merge: false }>();
  if (error) throw new Error('No se pudo cargar el pedido.');
  return data;
};

export const markFragranceOrdersRead = async (orderIds: string[]): Promise<void> => {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.');
  const { error } = await supabase.from('sensora_fragrance_order_batches')
    .update({ read_at: new Date().toISOString() }).in('id', orderIds).is('read_at', null);
  if (error) throw new Error('No se pudieron marcar las notificaciones como leídas.');
};

export const deleteFragranceOrder = async (id: string): Promise<void> => {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.');
  const { data, error } = await supabase.from('sensora_fragrance_order_batches')
    .delete().eq('id', id).select('id').maybeSingle();
  if (error || !data) throw new Error('No se pudo eliminar la notificación.');
};