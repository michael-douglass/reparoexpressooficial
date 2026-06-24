import { useMemo } from 'react';
import { BaseMap } from '@/components/maps/base-map';
import { ClientMarker } from '@/components/maps/client-marker';
import { ProviderMarker } from '@/components/maps/provider-marker';
import type { NearbyProvider } from '@reparo/shared';
import { buildNearestFitPoints } from '@/lib/map-fit-utils';
import { formatDistance } from '@/lib/utils';

interface SearchProvidersMapProps {
  clientLat: number;
  clientLng: number;
  providers: NearbyProvider[];
  height?: string;
}

export function SearchProvidersMap({
  clientLat,
  clientLng,
  providers,
  height = '280px',
}: SearchProvidersMapProps) {
  const fitPoints = useMemo(
    () =>
      buildNearestFitPoints(
        { lat: clientLat, lng: clientLng },
        providers.map((provider) => ({ lat: provider.latitude, lng: provider.longitude })),
        5,
      ),
    [clientLat, clientLng, providers],
  );

  return (
    <BaseMap height={height} fitPoints={fitPoints} fitMaxZoom={14}>
      <ClientMarker lat={clientLat} lng={clientLng} label="Você" />
      {providers.map((provider) => (
        <ProviderMarker
          key={provider.id}
          lat={provider.latitude}
          lng={provider.longitude}
          name={provider.name}
          subtitle={`${formatDistance(provider.distance_km)} · online`}
          isOnline
        />
      ))}
    </BaseMap>
  );
}
