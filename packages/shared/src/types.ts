export type AppRole = 'admin' | 'provider' | 'client';

export type ServiceRequestStatus =
  | 'aguardando'
  | 'aceito'
  | 'a_caminho'
  | 'em_andamento'
  | 'concluido'
  | 'cancelado';

export interface Profile {
  id: string;
  email: string | null;
  full_name: string | null;
  avatar_url: string | null;
  role: AppRole;
  created_at: string;
  updated_at: string;
}

export interface ServiceGroup {
  id: string;
  slug: string;
  label: string;
  icon_key: string | null;
  sort_order: number;
  is_active: boolean;
}

export interface Profession {
  id: string;
  group_id: string;
  slug: string;
  name: string;
  description: string | null;
  icon_key: string | null;
  sort_order: number;
  is_active: boolean;
}

export interface SubService {
  id: string;
  profession_id: string;
  slug: string;
  name: string;
  sort_order: number;
  is_active: boolean;
}

export interface Provider {
  id: string;
  user_id: string;
  name: string;
  phone: string | null;
  email: string | null;
  photo_url: string | null;
  bio: string | null;
  address: string | null;
  neighborhood: string | null;
  city: string | null;
  state: string | null;
  latitude: number | null;
  longitude: number | null;
  is_online: boolean;
  is_approved: boolean;
  is_blocked: boolean;
  rejection_reason: string | null;
  rating: number;
  total_reviews: number;
  created_at: string;
  updated_at: string;
}

export interface Client {
  id: string;
  user_id: string;
  name: string;
  phone: string | null;
  photo_url: string | null;
  addresses: ClientAddress[];
  created_at: string;
  updated_at: string;
}

export interface ClientAddress {
  label?: string;
  address: string;
  neighborhood: string;
  city: string;
  state: string;
  latitude?: number;
  longitude?: number;
}

export interface ServiceRequest {
  id: string;
  client_id: string;
  provider_id: string | null;
  profession_id: string;
  sub_service_id: string | null;
  status: ServiceRequestStatus;
  description: string | null;
  address: string | null;
  neighborhood: string | null;
  city: string | null;
  state: string | null;
  latitude: number | null;
  longitude: number | null;
  decline_reason: string | null;
  created_at: string;
  updated_at: string;
}

export interface ChatMessage {
  id: string;
  request_id: string;
  sender_id: string;
  sender_role: AppRole;
  sender_name: string | null;
  text: string;
  created_at: string;
}

export interface NearbyProvider {
  id: string;
  name: string;
  photo_url: string | null;
  rating: number;
  total_reviews: number;
  latitude: number;
  longitude: number;
  distance_km: number;
  is_online: boolean;
}

export const SERVICE_REQUEST_STATUS_LABELS: Record<ServiceRequestStatus, string> = {
  aguardando: 'Aguardando',
  aceito: 'Aceito',
  a_caminho: 'A caminho',
  em_andamento: 'Em execução',
  concluido: 'Concluído',
  cancelado: 'Cancelado',
};

export const SERVICE_REQUEST_STATUS_COLORS: Record<ServiceRequestStatus, string> = {
  aguardando: 'text-amber-400',
  aceito: 'text-sky-400',
  a_caminho: 'text-orange-400',
  em_andamento: 'text-primary',
  concluido: 'text-green-400',
  cancelado: 'text-destructive',
};

export const DEFAULT_SEARCH_RADIUS_KM = 15;
