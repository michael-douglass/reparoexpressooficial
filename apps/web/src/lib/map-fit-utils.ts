import type { MapProviderPoint } from '@/features/maps/provider-map-data';
import { haversineKm } from '@/lib/map-utils';

export type MapFitPoint = [number, number];

export interface MapFitAnchor {
  lat: number;
  lng: number;
}

export interface MapFitTarget {
  lat: number;
  lng: number;
}

/** Monta pontos para o mapa enquadrar você + os prestadores/alvos mais próximos */
export function buildNearestFitPoints(
  anchor: MapFitAnchor,
  targets: MapFitTarget[],
  maxTargets = 5,
): MapFitPoint[] {
  if (targets.length === 0) {
    return [[anchor.lat, anchor.lng]];
  }

  const nearest = [...targets]
    .sort(
      (a, b) =>
        haversineKm(anchor.lat, anchor.lng, a.lat, a.lng) -
        haversineKm(anchor.lat, anchor.lng, b.lat, b.lng),
    )
    .slice(0, maxTargets);

  return [[anchor.lat, anchor.lng], ...nearest.map((target) => [target.lat, target.lng] as MapFitPoint)];
}

export function buildProviderFitPoints(
  anchor: MapFitAnchor,
  providers: MapProviderPoint[],
  maxProviders = 5,
): MapFitPoint[] {
  return buildNearestFitPoints(anchor, providers, maxProviders);
}

export function serializeFitPoints(points: MapFitPoint[]): string {
  return points.map(([lat, lng]) => `${lat.toFixed(6)},${lng.toFixed(6)}`).join('|');
}
