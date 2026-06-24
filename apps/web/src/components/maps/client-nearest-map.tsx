import { useEffect, useMemo, useState } from 'react';
import type { ServiceArea } from '@reparo/shared';
import { DEFAULT_SEARCH_RADIUS_KM } from '@reparo/shared';
import { supabase } from '@reparo/supabase';
import { BaseMap } from '@/components/maps/base-map';
import { ProviderMarker } from '@/components/maps/provider-marker';
import { ClientMarker } from '@/components/maps/client-marker';
import { ConnectionPolyline } from '@/components/maps/connection-polyline';
import { AreaOverlay } from '@/components/maps/area-overlay';
import { listActiveServiceAreas } from '@/features/admin/service-areas-api';
import { formatEtaLabel } from '@/lib/map-utils';
import { buildNearestFitPoints } from '@/lib/map-fit-utils';
import { getApproximateLocation, getCurrentPosition } from '@/lib/geolocation';
import {
  fetchMapProviders,
  filterProvidersNear,
  type MapProviderPoint,
} from '@/features/maps/provider-map-data';
import { loadCalibratedLocation, BOA_ESPERANCA_MG_CENTER } from '@/features/maps/map-calibration-storage';
import { formatDistance } from '@/lib/utils';

const CLIENT_LOCATION_KEY = 'reparo_client_last_location';
const MAX_FIT_PROVIDERS = 5;

interface ClientNearestProviderMapProps {
  height?: string;
}

export function ClientNearestProviderMap({ height = '280px' }: ClientNearestProviderMapProps) {
  const [clientPos, setClientPos] = useState<{ lat: number; lng: number } | null>(null);
  const [nearbyProviders, setNearbyProviders] = useState<Array<MapProviderPoint & { distance_km: number }>>([]);
  const [areas, setAreas] = useState<ServiceArea[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadProviders = async (lat: number, lng: number) => {
    const [allOnline, areasData] = await Promise.all([
      fetchMapProviders({ mode: 'online-only' }),
      listActiveServiceAreas(),
    ]);

    const nearby = filterProvidersNear(allOnline, lat, lng, DEFAULT_SEARCH_RADIUS_KM).map((provider) => ({
      ...provider,
      subtitle: formatEtaLabel(provider.distance_km),
    }));

    setNearbyProviders(nearby);
    setAreas(areasData);
  };

  useEffect(() => {
    const init = async () => {
      setLoading(true);
      setError('');

      try {
        const calibrated = loadCalibratedLocation();
        if (calibrated) {
          setClientPos({ lat: calibrated.lat, lng: calibrated.lng });
          await loadProviders(calibrated.lat, calibrated.lng);
          return;
        }

        const saved = sessionStorage.getItem(CLIENT_LOCATION_KEY);
        let lat: number;
        let lng: number;

        if (saved) {
          const parsed = JSON.parse(saved) as { lat: number; lng: number };
          lat = parsed.lat;
          lng = parsed.lng;
        } else {
          try {
            const pos = await getCurrentPosition({ strategy: 'ip-first' });
            lat = pos.lat;
            lng = pos.lng;
          } catch {
            const approx = await getApproximateLocation().catch(() => BOA_ESPERANCA_MG_CENTER);
            lat = approx.lat;
            lng = approx.lng;
          }
          sessionStorage.setItem(CLIENT_LOCATION_KEY, JSON.stringify({ lat, lng }));
        }

        setClientPos({ lat, lng });
        await loadProviders(lat, lng);
      } catch {
        setError('Não foi possível carregar sua localização para exibir prestadores no mapa.');
      } finally {
        setLoading(false);
      }
    };

    void init();
  }, []);

  useEffect(() => {
    if (!clientPos) return;

    const channel = supabase
      .channel('client-nearest-providers-map')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'providers' }, () => {
        void loadProviders(clientPos.lat, clientPos.lng);
      })
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [clientPos?.lat, clientPos?.lng]);

  const fitPoints = useMemo(() => {
    if (!clientPos) return undefined;
    return buildNearestFitPoints(clientPos, nearbyProviders, MAX_FIT_PROVIDERS);
  }, [clientPos, nearbyProviders]);

  if (loading) {
    return (
      <div
        className="flex items-center justify-center rounded-xl border border-border/60 bg-muted/20 text-sm text-muted-foreground"
        style={{ height }}
      >
        Carregando mapa...
      </div>
    );
  }

  if (error || !clientPos) {
    return (
      <div
        className="flex items-center justify-center rounded-xl border border-border/60 bg-muted/20 p-4 text-center text-sm text-muted-foreground"
        style={{ height }}
      >
        {error || 'Não foi possível carregar sua localização.'}
      </div>
    );
  }

  const nearest = nearbyProviders[0] ?? null;

  return (
    <div className="space-y-2">
      <div className="relative">
        <BaseMap height={height} fitPoints={fitPoints} fitMaxZoom={nearbyProviders.length > 0 ? 14 : 13}>
          <AreaOverlay areas={areas} />
          <ClientMarker lat={clientPos.lat} lng={clientPos.lng} label="Você" />
          {nearbyProviders.map((provider) => (
            <ProviderMarker
              key={provider.id}
              lat={provider.lat}
              lng={provider.lng}
              name={provider.name}
              subtitle={provider.subtitle}
              isOnline
            />
          ))}
          {nearest && (
            <ConnectionPolyline
              from={[clientPos.lat, clientPos.lng]}
              to={[nearest.lat, nearest.lng]}
            />
          )}
        </BaseMap>
        <div className="absolute bottom-3 left-3 rounded-lg border border-amber-400/30 bg-zinc-950/90 px-3 py-2 text-sm backdrop-blur">
          {nearest ? (
            <span>
              {nearbyProviders.length} prestador(es) online · mais próximo:{' '}
              <strong className="text-primary">{formatEtaLabel(nearest.distance_km)}</strong>
              {' '}({formatDistance(nearest.distance_km)})
            </span>
          ) : (
            <span className="text-muted-foreground">Nenhum prestador online por perto agora</span>
          )}
        </div>
      </div>
    </div>
  );
}
