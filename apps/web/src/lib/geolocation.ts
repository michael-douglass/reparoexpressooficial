export interface ParsedAddress {
  address: string;
  neighborhood: string;
  city: string;
  state: string;
  lat?: number;
  lng?: number;
}

const NOMINATIM_HEADERS = { 'Accept-Language': 'pt-BR', 'User-Agent': 'ReparoExpresso/1.0' };

function parseNominatimAddress(
  address: Record<string, string> | undefined,
  lat?: number,
  lng?: number,
): ParsedAddress | null {
  if (!address) return null;

  const isoState = address['ISO3166-2-lvl4'];
  const state = isoState?.startsWith('BR-') ? isoState.slice(3).toUpperCase() : '';
  const street = [address.road, address.house_number].filter(Boolean).join(', ');

  return {
    address: street || address.pedestrian || address.residential || '',
    neighborhood:
      address.suburb ??
      address.neighbourhood ??
      address.quarter ??
      address.city_district ??
      '',
    city: address.city ?? address.town ?? address.municipality ?? address.village ?? '',
    state,
    lat,
    lng,
  };
}

export function formatCep(value: string) {
  const digits = value.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 5) return digits;
  return `${digits.slice(0, 5)}-${digits.slice(5)}`;
}

export async function lookupCep(cep: string): Promise<ParsedAddress | null> {
  const digits = cep.replace(/\D/g, '');
  if (digits.length !== 8) return null;

  try {
    const response = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
    const data = (await response.json()) as {
      erro?: boolean;
      logradouro?: string;
      bairro?: string;
      localidade?: string;
      uf?: string;
    };

    if (data.erro || !data.localidade || !data.uf) return null;

    return {
      address: data.logradouro ?? '',
      neighborhood: data.bairro ?? '',
      city: data.localidade,
      state: data.uf.toUpperCase(),
    };
  } catch {
    return null;
  }
}

export async function geocodeAddress(query: string): Promise<{ lat: number; lng: number } | null> {
  const details = await geocodeAddressDetails(query);
  if (!details?.lat || !details.lng) return null;
  return { lat: details.lat, lng: details.lng };
}

export async function geocodeAddressDetails(query: string): Promise<ParsedAddress | null> {
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=1&countrycodes=br&addressdetails=1`;
    const response = await fetch(url, { headers: NOMINATIM_HEADERS });
    const data = (await response.json()) as {
      lat: string;
      lon: string;
      address?: Record<string, string>;
    }[];

    if (!data[0]) return null;

    return (
      parseNominatimAddress(data[0].address, parseFloat(data[0].lat), parseFloat(data[0].lon)) ?? null
    );
  } catch {
    return null;
  }
}

export async function reverseGeocode(lat: number, lng: number): Promise<ParsedAddress | null> {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&addressdetails=1`;
    const response = await fetch(url, { headers: NOMINATIM_HEADERS });
    const data = (await response.json()) as {
      lat?: string;
      lon?: string;
      address?: Record<string, string>;
    };

    return (
      parseNominatimAddress(
        data.address,
        data.lat ? parseFloat(data.lat) : lat,
        data.lon ? parseFloat(data.lon) : lng,
      ) ?? null
    );
  } catch {
    return null;
  }
}

export async function fillAddressFromLocation(): Promise<ParsedAddress> {
  const coords = await getCurrentPosition();
  const parsed = await reverseGeocode(coords.lat, coords.lng);
  if (!parsed) {
    throw new Error('Não foi possível identificar o endereço pela localização.');
  }

  return {
    ...parsed,
    lat: parsed.lat ?? coords.lat,
    lng: parsed.lng ?? coords.lng,
  };
}

export interface GeoPosition {
  lat: number;
  lng: number;
  approximate?: boolean;
}

export type GeolocationFailureCode =
  | 'UNSUPPORTED'
  | 'PERMISSION_DENIED'
  | 'UNAVAILABLE'
  | 'TIMEOUT';

export class GeolocationError extends Error {
  code: GeolocationFailureCode;

  constructor(code: GeolocationFailureCode, message: string) {
    super(message);
    this.name = 'GeolocationError';
    this.code = code;
  }
}

export function getGeolocationErrorMessage(error: unknown): string {
  if (error instanceof GeolocationError) {
    switch (error.code) {
      case 'PERMISSION_DENIED':
        return 'Permita o acesso à localização nas configurações do navegador.';
      case 'TIMEOUT':
        return 'A localização demorou demais. Tente novamente ou use uma conexão com GPS ativo.';
      case 'UNAVAILABLE':
        return 'Não foi possível detectar sua posição. Usamos localização aproximada quando disponível.';
      default:
        return 'Geolocalização não suportada neste dispositivo.';
    }
  }

  return 'Não foi possível obter sua localização.';
}

function readNavigatorPosition(options: PositionOptions): Promise<GeoPosition> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      (err) => {
        const code: GeolocationFailureCode =
          err.code === err.PERMISSION_DENIED
            ? 'PERMISSION_DENIED'
            : err.code === err.TIMEOUT
              ? 'TIMEOUT'
              : 'UNAVAILABLE';
        reject(new GeolocationError(code, err.message));
      },
      options,
    );
  });
}

export type GeolocationStrategy =
  /** GPS primeiro; IP só se falhar (prestador, cliente) */
  | 'gps-first'
  /** IP primeiro; evita erro 403 do Google no desktop (mapa admin) */
  | 'ip-first'
  /** Somente IP; nunca chama navigator.geolocation */
  | 'ip-only';

interface GetCurrentPositionOptions {
  strategy?: GeolocationStrategy;
}

async function readGpsPosition(): Promise<GeoPosition> {
  if (!navigator.geolocation) {
    throw new GeolocationError('UNSUPPORTED', 'Geolocalização não suportada');
  }

  const attempts: PositionOptions[] = [
    { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 },
    { enableHighAccuracy: false, timeout: 15000, maximumAge: 300000 },
  ];

  let lastError: GeolocationError | null = null;

  for (const attempt of attempts) {
    try {
      return await readNavigatorPosition(attempt);
    } catch (error) {
      if (error instanceof GeolocationError) {
        lastError = error;
        if (error.code === 'PERMISSION_DENIED') break;
      }
    }
  }

  throw lastError ?? new GeolocationError('UNAVAILABLE', 'Posição indisponível');
}

export async function getCurrentPosition(
  options: GetCurrentPositionOptions = {},
): Promise<GeoPosition> {
  const { strategy = 'gps-first' } = options;

  if (strategy === 'ip-only' || strategy === 'ip-first') {
    const approx = await getApproximatePositionByIp();
    if (approx) return approx;
    if (strategy === 'ip-only') {
      throw new GeolocationError(
        'UNAVAILABLE',
        'Não foi possível obter sua localização aproximada pela internet.',
      );
    }
  }

  try {
    return await readGpsPosition();
  } catch (gpsError) {
    if (strategy === 'gps-first') {
      const approx = await getApproximatePositionByIp();
      if (approx) return approx;
    }
    throw gpsError;
  }
}

export async function getApproximateLocation(): Promise<GeoPosition> {
  const approx = await getApproximatePositionByIp();
  if (!approx) {
    throw new GeolocationError(
      'UNAVAILABLE',
      'Não foi possível obter sua localização aproximada pela internet.',
    );
  }
  return approx;
}

async function fetchWithTimeout(url: string, timeoutMs = 8000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function getApproximatePositionByIp(): Promise<GeoPosition | null> {
  const providers: Array<() => Promise<GeoPosition | null>> = [
    async () => {
      const response = await fetchWithTimeout('https://ipwho.is/');
      if (!response.ok) return null;
      const data = (await response.json()) as {
        success?: boolean;
        latitude?: number;
        longitude?: number;
      };
      if (!data.success || data.latitude == null || data.longitude == null) return null;
      return { lat: data.latitude, lng: data.longitude, approximate: true };
    },
    async () => {
      const response = await fetchWithTimeout('https://ipapi.co/json/');
      if (!response.ok) return null;
      const data = (await response.json()) as { latitude?: number; longitude?: number; error?: boolean };
      if (data.error || data.latitude == null || data.longitude == null) return null;
      return { lat: data.latitude, lng: data.longitude, approximate: true };
    },
    async () => {
      const response = await fetchWithTimeout('https://get.geojs.io/v1/ip/geo.json');
      if (!response.ok) return null;
      const data = (await response.json()) as { latitude?: string; longitude?: string };
      if (!data.latitude || !data.longitude) return null;
      return {
        lat: parseFloat(data.latitude),
        lng: parseFloat(data.longitude),
        approximate: true,
      };
    },
  ];

  for (const provider of providers) {
    try {
      const position = await provider();
      if (position) return position;
    } catch {
      // tenta próximo provedor
    }
  }

  return null;
}

export async function uploadAvatar(userId: string, file: File): Promise<string> {
  const { supabase } = await import('@reparo/supabase');
  const ext = file.name.split('.').pop() ?? 'jpg';
  const path = `${userId}/avatar.${ext}`;
  const { error } = await supabase.storage.from('avatars').upload(path, file, { upsert: true });
  if (error) throw error;
  const { data } = supabase.storage.from('avatars').getPublicUrl(path);
  return data.publicUrl;
}
