export interface CalibratedMapLocation {
  lat: number;
  lng: number;
  label: string;
}

const STORAGE_KEY = 'reparo_map_calibrated_location';

export function loadCalibratedLocation(): CalibratedMapLocation | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CalibratedMapLocation;
    if (typeof parsed.lat !== 'number' || typeof parsed.lng !== 'number') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveCalibratedLocation(location: CalibratedMapLocation): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(location));
}

export function clearCalibratedLocation(): void {
  localStorage.removeItem(STORAGE_KEY);
}

/** Centro de Boa Esperança, MG (referência para calibração inicial) */
export const BOA_ESPERANCA_MG_CENTER: CalibratedMapLocation = {
  lat: -21.0931,
  lng: -45.5619,
  label: 'Boa Esperança, MG',
};
