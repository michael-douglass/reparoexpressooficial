import type {
  AdminRegistrationProviderPendingProfile,
  ProviderPendingProfileData,
} from '@reparo/shared';

export function buildProviderPendingProfileData(input: {
  name: string;
  phone: string;
  bio: string;
  address: string;
  neighborhood: string;
  city: string;
  state: string;
  latitude: number | null;
  longitude: number | null;
  professionIds: string[];
  subServiceIds: string[];
  photoUrl?: string | null;
}): ProviderPendingProfileData {
  return {
    name: input.name.trim(),
    phone: input.phone.trim() || null,
    bio: input.bio.trim() || null,
    address: input.address.trim() || null,
    neighborhood: input.neighborhood.trim() || null,
    city: input.city.trim() || null,
    state: input.state.trim() || null,
    latitude: input.latitude,
    longitude: input.longitude,
    profession_ids: input.professionIds,
    sub_service_ids: input.subServiceIds,
    ...(input.photoUrl !== undefined ? { photo_url: input.photoUrl } : {}),
  };
}

export function parseProviderPendingProfileData(value: unknown): ProviderPendingProfileData | null {
  if (!value || typeof value !== 'object') return null;

  const data = value as Record<string, unknown>;
  if (typeof data.name !== 'string') return null;

  return {
    name: data.name,
    phone: typeof data.phone === 'string' ? data.phone : null,
    bio: typeof data.bio === 'string' ? data.bio : null,
    address: typeof data.address === 'string' ? data.address : null,
    neighborhood: typeof data.neighborhood === 'string' ? data.neighborhood : null,
    city: typeof data.city === 'string' ? data.city : null,
    state: typeof data.state === 'string' ? data.state : null,
    latitude: typeof data.latitude === 'number' ? data.latitude : null,
    longitude: typeof data.longitude === 'number' ? data.longitude : null,
    profession_ids: Array.isArray(data.profession_ids)
      ? data.profession_ids.filter((id): id is string => typeof id === 'string')
      : [],
    sub_service_ids: Array.isArray(data.sub_service_ids)
      ? data.sub_service_ids.filter((id): id is string => typeof id === 'string')
      : [],
    photo_url: typeof data.photo_url === 'string' ? data.photo_url : null,
  };
}

export function mapPendingProfileForAdmin(
  pending: ProviderPendingProfileData,
  professionNames: Map<string, string>,
  subServiceNames: Map<string, string>,
): AdminRegistrationProviderPendingProfile {
  return {
    name: pending.name,
    phone: pending.phone,
    bio: pending.bio,
    address: pending.address,
    neighborhood: pending.neighborhood,
    city: pending.city,
    state: pending.state,
    photo_url: pending.photo_url ?? null,
    professions: pending.profession_ids
      .map((id) => professionNames.get(id))
      .filter((name): name is string => Boolean(name)),
    subServices: pending.sub_service_ids
      .map((id) => subServiceNames.get(id))
      .filter((name): name is string => Boolean(name)),
  };
}
