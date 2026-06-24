import { useState } from 'react';
import { MapPin, Navigation, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { geocodeAddressDetails, getCurrentPosition, getGeolocationErrorMessage } from '@/lib/geolocation';
import {
  type CalibratedMapLocation,
  saveCalibratedLocation,
} from '@/features/maps/map-calibration-storage';

interface MapLocationCalibrationBarProps {
  location: CalibratedMapLocation | null;
  defaultQuery?: string;
  onLocationChange: (location: CalibratedMapLocation) => void;
  onNotice?: (message: string) => void;
  onError?: (message: string) => void;
}

export function MapLocationCalibrationBar({
  location,
  defaultQuery = 'Boa Esperança, MG',
  onLocationChange,
  onNotice,
  onError,
}: MapLocationCalibrationBarProps) {
  const [query, setQuery] = useState(defaultQuery);
  const [loading, setLoading] = useState(false);

  const handleSearch = async () => {
    if (!query.trim()) return;
    setLoading(true);
    onError?.('');
    try {
      const result = await geocodeAddressDetails(`${query.trim()}, Brasil`);
      if (!result?.lat || !result.lng) {
        onError?.('Não encontramos esse local. Tente: Boa Esperança, MG');
        return;
      }

      const calibrated: CalibratedMapLocation = {
        lat: result.lat,
        lng: result.lng,
        label: [result.city, result.state].filter(Boolean).join(', ') || query.trim(),
      };
      onLocationChange(calibrated);
      saveCalibratedLocation(calibrated);
      onNotice?.(`Mapa centralizado em ${calibrated.label}. Arraste o pino azul para afinar.`);
    } catch {
      onError?.('Erro ao buscar o endereço. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  const handleGps = async () => {
    setLoading(true);
    onError?.('');
    try {
      const pos = await getCurrentPosition({ strategy: 'gps-first' });
      const calibrated: CalibratedMapLocation = {
        lat: pos.lat,
        lng: pos.lng,
        label: pos.approximate ? 'GPS aproximado' : 'GPS preciso',
      };
      onLocationChange(calibrated);
      saveCalibratedLocation(calibrated);
      onNotice?.(
        pos.approximate
          ? 'Localização por GPS aproximada. Arraste o pino azul se precisar corrigir.'
          : 'GPS calibrado! Arraste o pino azul se quiser ajustar fino.',
      );
    } catch (error) {
      onError?.(getGeolocationErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  const handleSave = () => {
    if (!location) return;
    saveCalibratedLocation(location);
    onNotice?.(`Posição salva: ${location.label} (${location.lat.toFixed(5)}, ${location.lng.toFixed(5)})`);
  };

  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground">
        Calibre sua posição: busque a cidade, use o GPS ou arraste o <strong className="text-sky-400">pino azul</strong> no mapa.
      </p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          placeholder="Cidade, bairro ou endereço"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void handleSearch();
          }}
        />
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="secondary" onClick={() => void handleSearch()} disabled={loading}>
            <MapPin className="h-4 w-4" strokeWidth={2.25} />
            Buscar
          </Button>
          <Button type="button" variant="outline" onClick={() => void handleGps()} disabled={loading}>
            <Navigation className="h-4 w-4" strokeWidth={2.25} />
            GPS
          </Button>
          <Button type="button" onClick={handleSave} disabled={!location}>
            <Save className="h-4 w-4" strokeWidth={2.25} />
            Salvar
          </Button>
        </div>
      </div>
      {location && (
        <p className="text-xs text-muted-foreground">
          Pino azul: {location.label} · {location.lat.toFixed(5)}, {location.lng.toFixed(5)}
        </p>
      )}
    </div>
  );
}
