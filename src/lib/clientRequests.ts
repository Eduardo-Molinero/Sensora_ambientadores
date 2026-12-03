import { supabase } from './supabase';

export type ClientRequestStatus = 'PENDIENTE' | 'APROBADA' | 'RECHAZADA' | 'COMPLETADA';

export interface ClientRequestRecord {
  id: string;
  client_id: string;
  commercial_user_id: string | null;
  installation_id: string | null;
  request_type: string;
  details: string;
  status: ClientRequestStatus;
  created_at: string;
  commercial_read_at: string | null;
  sensora_clients: { name: string; company_name: string } | null;
  sensora_installations: {
    location_name: string;
    floor_number: string;
    room_number: string;
    product_name: string;
    scent: string;
  } | null;
}

const requestFields = 'id, client_id, commercial_user_id, installation_id, request_type, details, status, created_at, commercial_read_at, sensora_clients(name, company_name), sensora_installations(location_name, floor_number, room_number, product_name, scent)';

export const loadClientRequests = async (): Promise<ClientRequestRecord[]> => {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.');
  const { data, error } = await supabase.from('sensora_client_requests')
    .select(requestFields).order('created_at', { ascending: false })
    .overrideTypes<ClientRequestRecord[], { merge: false }>();
  if (error) throw new Error('No se pudieron cargar las solicitudes. Comprueba que la migración esté aplicada.');
  return data ?? [];
};

export const createClientRequest = async (installationId: string, details: string): Promise<void> => {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.');
  const { error } = await supabase.rpc('sensora_create_client_request', {
    requested_installation_id: installationId,
    requested_details: details.trim(),
  });
  if (error) {
    if (error.message.includes('comercial asignado')) throw new Error('No tienes un comercial asignado.');
    if (error.message.includes('instalación')) throw new Error('La instalación seleccionada ya no está disponible.');
    if (error.message.includes('Describe')) throw new Error('Describe la solicitud antes de enviarla.');
    throw new Error('No se pudo enviar la solicitud. Inténtalo de nuevo.');
  }
};

export const createAmbientadorRequest = async (details: string): Promise<void> => {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.');
  const { error } = await supabase.rpc('sensora_create_ambientador_request', {
    requested_details: details.trim(),
  });
  if (error) {
    if (error.message.includes('comercial asignado')) throw new Error('No tienes un comercial asignado.');
    if (error.message.includes('Describe')) throw new Error('Indica dónde necesitas el ambientador.');
    throw new Error('No se pudo enviar la solicitud. Inténtalo de nuevo.');
  }
};

export const markClientRequestRead = async (requestId: string): Promise<void> => {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.');
  const { data, error } = await supabase.from('sensora_client_requests')
    .update({ commercial_read_at: new Date().toISOString() }).eq('id', requestId)
    .is('commercial_read_at', null).select('id').maybeSingle();
  if (error || !data) throw new Error('No se pudo marcar la solicitud como leída.');
};

export const deleteClientRequest = async (requestId: string): Promise<void> => {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.');
  const { data, error } = await supabase.from('sensora_client_requests')
    .delete().eq('id', requestId).eq('status', 'PENDIENTE').select('id').maybeSingle();
  if (error || !data) throw new Error('Solo puedes eliminar solicitudes pendientes de tu cuenta.');
};

export const updateClientRequestStatus = async (requestId: string, status: ClientRequestStatus): Promise<void> => {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.');
  const { data, error } = await supabase.from('sensora_client_requests')
    .update({ status }).eq('id', requestId).select('id').maybeSingle();
  if (error || !data) throw new Error('No se pudo actualizar la solicitud asignada.');
};
