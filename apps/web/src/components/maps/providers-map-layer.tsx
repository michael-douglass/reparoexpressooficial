import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@reparo/supabase';
import { ProviderMarker } from '@/components/maps/provider-marker';
import {
  fetchMapProviders,
  type MapProviderPoint,
} from '@/features/maps/provider-map-data';

interface ProvidersMapLayerProps {
  mode?: 'all-approved' | 'online-only';
  realtime?: boolean;
}

export function ProvidersMapLayer({
  mode = 'all-approved',
  realtime = true,
}: ProvidersMapLayerProps) {
  const [providers, setProviders] = useState<MapProviderPoint[]>([]);

  const load = useCallback(async () => {
    const data = await fetchMapProviders({ mode });
    setProviders(data);
  }, [mode]);

  useEffect(() => {
    void load();

    if (!realtime) return;

    const channel = supabase
      .channel(`providers-map-layer-${mode}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'providers' }, load)
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [load, mode, realtime]);

  return (
    <>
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
    </>
  );
}

export function useMapProviders(mode: 'all-approved' | 'online-only' = 'all-approved') {
  const [providers, setProviders] = useState<MapProviderPoint[]>([]);

  const load = useCallback(async () => {
    const data = await fetchMapProviders({ mode });
    setProviders(data);
  }, [mode]);

  useEffect(() => {
    void load();

    const channel = supabase
      .channel(`use-map-providers-${mode}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'providers' }, load)
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [load, mode]);

  return providers;
}
