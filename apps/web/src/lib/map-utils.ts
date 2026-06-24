import L from 'leaflet';
import iconRetinaUrl from 'leaflet/dist/images/marker-icon-2x.png';
import iconUrl from 'leaflet/dist/images/marker-icon.png';
import shadowUrl from 'leaflet/dist/images/marker-shadow.png';
import { DEFAULT_AVG_SPEED_KMH } from '@reparo/shared';

export const defaultMapCenter: [number, number] = [-23.5505, -46.6333];
export const defaultMapZoom = 13;

const defaultIcon = L.icon({
  iconUrl,
  iconRetinaUrl,
  shadowUrl,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

let iconsFixed = false;

export function fixLeafletIcons() {
  if (iconsFixed) return;
  L.Marker.prototype.options.icon = defaultIcon;
  iconsFixed = true;
}

export function createColoredIcon(color: string): L.DivIcon {
  return L.divIcon({
    className: '',
    html: `<div style="background:${color};width:14px;height:14px;border-radius:50%;border:2px solid #fff;box-shadow:0 0 6px rgba(0,0,0,0.5)"></div>`,
    iconSize: [14, 14],
    iconAnchor: [7, 7],
  });
}

export function createPinIcon(fill: string): L.DivIcon {
  return L.divIcon({
    className: '',
    html: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 36" width="28" height="42" style="display:block;filter:drop-shadow(0 2px 4px rgba(0,0,0,.45))"><path d="M12 0C5.373 0 0 5.373 0 12c0 8.25 12 24 12 24s12-15.75 12-24C24 5.373 18.627 0 12 0z" fill="${fill}" stroke="#ffffff" stroke-width="1.5"/><circle cx="12" cy="12" r="4.5" fill="#0E1117"/></svg>`,
    iconSize: [28, 42],
    iconAnchor: [14, 42],
    popupAnchor: [0, -38],
  });
}

export const providerOnlinePinIcon = createPinIcon('#FBBF24');
export const providerOfflinePinIcon = createPinIcon('#6b7280');
export const clientPinIcon = createPinIcon('#38bdf8');
export const requestPinIcon = createPinIcon('#fb923c');

export const providerIcon = providerOnlinePinIcon;
export const clientIcon = clientPinIcon;
export const requestIcon = requestPinIcon;

export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const toRad = (value: number) => (value * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function distanceToEtaMinutes(distanceKm: number, avgSpeedKmh = DEFAULT_AVG_SPEED_KMH): number {
  return Math.max(1, Math.round((distanceKm / avgSpeedKmh) * 60));
}

export function formatEtaLabel(distanceKm: number): string {
  const minutes = distanceToEtaMinutes(distanceKm);
  return `~${minutes} min`;
}

export function escapeMapPopupText(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export const osmTileUrl = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
export const osmAttribution = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
