import { useEffect, useMemo, useState } from 'react';
import { DEFAULT_SEARCH_RADIUS_KM } from '@reparo/shared';
import type { NearbyOpenRequest, ServiceArea } from '@reparo/shared';
import { supabase } from '@reparo/supabase';
import { BaseMap } from '@/components/maps/base-map';
import { ClientMarker } from '@/components/maps/client-marker';
import { ProviderMarker } from '@/components/maps/provider-marker';
import { AreaOverlay } from '@/components/maps/area-overlay';
import { listActiveServiceAreas } from '@/features/admin/service-areas-api';
import { formatDistance } from '@/lib/utils';
import { buildNearestFitPoints } from '@/lib/map-fit-utils';

const MAX_FIT_REQUESTS = 5;

interface ProviderNearbyRequestsMapProps {
  lat: number;
  lng: number;
  professionIds: string[];
  height?: string;
}

export function ProviderNearbyRequestsMap({
  lat,
  lng,
  professionIds,
  height = '320px',
}: ProviderNearbyRequestsMapProps) {
  const [requests, setRequests] = useState<NearbyOpenRequest[]>([]);
  const [areas, setAreas] = useState<ServiceArea[]>([]);

  const load = async () => {
    const [rpcResult, areasData] = await Promise.all([
      supabase.rpc('find_nearby_open_requests', {
        p_lat: lat,
        p_lng: lng,
        p_radius_km: DEFAULT_SEARCH_RADIUS_KM,
        p_profession_ids: professionIds,
      }),
      listActiveServiceAreas(),
    ]);

    setRequests((rpcResult.data ?? []) as NearbyOpenRequest[]);
    setAreas(areasData);
  };

  useEffect(() => {
    void load();

    const channel = supabase
      .channel('provider-nearby-requests')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'service_requests' }, load)
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [lat, lng, professionIds.join(',')]);

  const fitPoints = useMemo(
    () =>
      buildNearestFitPoints(
        { lat, lng },
        requests.map((request) => ({ lat: request.latitude, lng: request.longitude })),
        MAX_FIT_REQUESTS,
      ),
    [lat, lng, requests],
  );

  return (
    <BaseMap height={height} fitPoints={fitPoints} fitMaxZoom={14}>
      <AreaOverlay areas={areas} />
      <ProviderMarker lat={lat} lng={lng} name="Você" subtitle="Sua posição atual" />
      {requests.map((request) => (
        <ClientMarker
          key={request.id}
          lat={request.latitude}
          lng={request.longitude}
          label={request.profession_name}
          subtitle={`${request.neighborhood ?? request.city ?? ''} · ${formatDistance(request.distance_km)}`}
          variant="request"
        />
      ))}
    </BaseMap>
  );
}
