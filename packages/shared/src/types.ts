export type AppRole = 'admin' | 'provider' | 'client';

export const APP_ROLE_LABELS: Record<AppRole, string> = {
  admin: 'Administrador',
  provider: 'Prestador',
  client: 'Cliente',
};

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

export type ProviderApprovalRequestType = 'initial' | 'update';

export const PROVIDER_APPROVAL_REQUEST_LABELS: Record<ProviderApprovalRequestType, string> = {
  initial: 'Novo cadastro',
  update: 'Alteração de cadastro',
};

export interface ProviderPendingProfileData {
  name: string;
  phone: string | null;
  bio: string | null;
  address: string | null;
  neighborhood: string | null;
  city: string | null;
  state: string | null;
  latitude: number | null;
  longitude: number | null;
  profession_ids: string[];
  sub_service_ids: string[];
  photo_url?: string | null;
}

export interface AdminRegistrationProviderPendingProfile {
  name: string;
  phone: string | null;
  bio: string | null;
  address: string | null;
  neighborhood: string | null;
  city: string | null;
  state: string | null;
  professions: string[];
  subServices: string[];
  photo_url?: string | null;
}

export interface AdminRegistrationProviderInfo {
  phone: string | null;
  bio: string | null;
  address: string | null;
  neighborhood: string | null;
  city: string | null;
  state: string | null;
  is_approved: boolean;
  is_online: boolean;
  is_blocked: boolean;
  rating: number;
  total_reviews: number;
  rejection_reason: string | null;
  approval_request_type: ProviderApprovalRequestType | null;
  approval_requested_at: string | null;
  pendingProfile: AdminRegistrationProviderPendingProfile | null;
  professions: string[];
  subServices: string[];
}

export interface AdminRegistrationClientInfo {
  phone: string | null;
  addresses: ClientAddress[];
}

export interface AdminRegistration extends Profile {
  providerInfo?: AdminRegistrationProviderInfo;
  clientInfo?: AdminRegistrationClientInfo;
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
  current_latitude: number | null;
  current_longitude: number | null;
  location_updated_at: string | null;
  is_online: boolean;
  is_approved: boolean;
  is_blocked: boolean;
  rejection_reason: string | null;
  approval_request_type: ProviderApprovalRequestType | null;
  approval_requested_at: string | null;
  pending_profile_data: ProviderPendingProfileData | null;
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
export const DEFAULT_AVG_SPEED_KMH = 25;
export const PROVIDER_LOCATION_UPDATE_INTERVAL_MS = 30000;

export type ServiceAreaShapeType = 'circle' | 'polygon' | 'marker';

export interface ServiceArea {
  id: string;
  name: string;
  shape_type: ServiceAreaShapeType;
  center_lat: number | null;
  center_lng: number | null;
  radius_m: number | null;
  coordinates: [number, number][] | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface NearestProvider extends NearbyProvider {}

export interface NearbyOpenRequest {
  id: string;
  description: string | null;
  neighborhood: string | null;
  city: string | null;
  latitude: number;
  longitude: number;
  distance_km: number;
  profession_name: string;
  created_at: string;
}

export interface ProviderOnlineLocation {
  id: string;
  name: string;
  photo_url: string | null;
  rating: number;
  total_reviews: number;
  latitude: number;
  longitude: number;
  is_online: boolean;
  location_updated_at: string | null;
}
