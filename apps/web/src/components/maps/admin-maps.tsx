import { useEffect, useMemo, useState } from 'react';
import type { ServiceArea } from '@reparo/shared';
import { supabase } from '@reparo/supabase';
import { BaseMap } from '@/components/maps/base-map';
import { ClientMarker } from '@/components/maps/client-marker';
import { ProviderMarker } from '@/components/maps/provider-marker';
import { AreaOverlay } from '@/components/maps/area-overlay';
import { useMapProviders } from '@/components/maps/providers-map-layer';
import { listActiveServiceAreas } from '@/features/admin/service-areas-api';
import { loadCalibratedLocation } from '@/features/maps/map-calibration-storage';
import { buildProviderFitPoints } from '@/lib/map-fit-utils';
import { filterProvidersNear } from '@/features/maps/provider-map-data';

interface AdminProvidersMapProps {
  height?: string;
}

export function AdminProvidersMap({ height = '320px' }: AdminProvidersMapProps) {
  const providers = useMapProviders('all-approved');
  const [areas, setAreas] = useState<ServiceArea[]>([]);
  const calibration = loadCalibratedLocation();

  useEffect(() => {
    void listActiveServiceAreas().then(setAreas);
  }, []);

  const fitPoints = useMemo(() => {
    if (calibration) {
      const nearest = filterProvidersNear(providers, calibration.lat, calibration.lng);
      return buildProviderFitPoints(calibration, nearest, 5);
    }
    if (providers.length === 0) return undefined;
    return providers.slice(0, 5).map((provider) => [provider.lat, provider.lng] as [number, number]);
  }, [calibration, providers]);

  return (
    <div className="space-y-2">
      <BaseMap height={height} fitPoints={fitPoints} fitMaxZoom={14}>
        <AreaOverlay areas={areas} />
        {providers.map((provider) => (
          <ProviderMarker
            key={provider.id}
            lat={provider.lat}
            lng={provider.lng}
            name={provider.name}
            subtitle={provider.subtitle}
            isOnline={provider.isOnline}
          />
        ))}
      </BaseMap>
      <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded-full bg-primary" />
          Online
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded-full bg-zinc-500" />
          Offline
        </span>
        <span>{providers.length} prestador(es) no mapa</span>
      </div>
    </div>
  );
}

interface OpenRequestMarker {
  id: string;
  latitude: number;
  longitude: number;
  neighborhood: string | null;
  profession_name: string;
}

interface AdminClientsMapProps {
  height?: string;
}

export function AdminClientsMap({ height = '320px' }: AdminClientsMapProps) {
  const [requests, setRequests] = useState<OpenRequestMarker[]>([]);
  const [areas, setAreas] = useState<ServiceArea[]>([]);

  const load = async () => {
    const [requestsResult, areasData] = await Promise.all([
      supabase
        .from('service_requests')
        .select('id, latitude, longitude, neighborhood, profession:professions(name)')
        .eq('status', 'aguardando')
        .not('latitude', 'is', null)
        .not('longitude', 'is', null),
      listActiveServiceAreas(),
    ]);

    const mapped = (requestsResult.data ?? []).map((row) => ({
      id: row.id as string,
      latitude: row.latitude as number,
      longitude: row.longitude as number,
      neighborhood: row.neighborhood as string | null,
      profession_name: (row.profession as { name: string } | null)?.name ?? 'Serviço',
    }));

    setRequests(mapped);
    setAreas(areasData);
  };

  useEffect(() => {
    void load();

    const channel = supabase
      .channel('admin-clients-map')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'service_requests' }, load)
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, []);

  const points = requests.map((request) => [request.latitude, request.longitude] as [number, number]);

  return (
    <BaseMap height={height} fitPoints={points.length > 0 ? points : undefined}>
      <AreaOverlay areas={areas} />
      {requests.map((request) => (
        <ClientMarker
          key={request.id}
          lat={request.latitude}
          lng={request.longitude}
          label={request.profession_name}
          subtitle={request.neighborhood ?? undefined}
          variant="request"
        />
      ))}
    </BaseMap>
  );
}
