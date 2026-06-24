import { DEFAULT_SEARCH_RADIUS_KM } from '@reparo/shared';
import { supabase } from '@reparo/supabase';
import { haversineKm } from '@/lib/map-utils';

export interface MapProviderPoint {
  id: string;
  name: string;
  lat: number;
  lng: number;
  isOnline: boolean;
  rating?: number;
  subtitle?: string;
}

interface ProviderRow {
  id: string;
  name: string;
  rating: number;
  total_reviews: number;
  is_online: boolean;
  latitude: number | null;
  longitude: number | null;
  current_latitude: number | null;
  current_longitude: number | null;
}

export function resolveProviderCoords(provider: Pick<
  ProviderRow,
  'is_online' | 'latitude' | 'longitude' | 'current_latitude' | 'current_longitude'
>): { lat: number; lng: number } | null {
  if (
    provider.is_online &&
    provider.current_latitude != null &&
    provider.current_longitude != null
  ) {
    return { lat: provider.current_latitude, lng: provider.current_longitude };
  }

  if (provider.latitude != null && provider.longitude != null) {
    return { lat: provider.latitude, lng: provider.longitude };
  }

  return null;
}

function toMapProviderPoint(provider: ProviderRow): MapProviderPoint | null {
  const coords = resolveProviderCoords(provider);
  if (!coords) return null;

  return {
    id: provider.id,
    name: provider.name,
    lat: coords.lat,
    lng: coords.lng,
    isOnline: provider.is_online,
    rating: provider.rating,
    subtitle: provider.is_online ? 'Online agora' : 'Offline · endereço cadastrado',
  };
}

export async function fetchMapProviders(options: {
  mode?: 'all-approved' | 'online-only';
} = {}): Promise<MapProviderPoint[]> {
  const { mode = 'all-approved' } = options;

  let query = supabase
    .from('providers')
    .select('id, name, rating, total_reviews, is_online, latitude, longitude, current_latitude, current_longitude')
    .eq('is_approved', true)
    .eq('is_blocked', false);

  if (mode === 'online-only') {
    query = query.eq('is_online', true);
  }

  const { data, error } = await query;
  if (error) throw error;

  return (data as ProviderRow[])
    .map(toMapProviderPoint)
    .filter((provider): provider is MapProviderPoint => provider != null);
}

export function filterProvidersNear(
  providers: MapProviderPoint[],
  lat: number,
  lng: number,
  radiusKm: number = DEFAULT_SEARCH_RADIUS_KM,
): Array<MapProviderPoint & { distance_km: number }> {
  return providers
    .map((provider) => ({
      ...provider,
      distance_km: haversineKm(lat, lng, provider.lat, provider.lng),
    }))
    .filter((provider) => provider.distance_km <= radiusKm)
    .sort((a, b) => a.distance_km - b.distance_km);
}
