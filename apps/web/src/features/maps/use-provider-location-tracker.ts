import { useCallback, useRef, useState } from 'react';
import { PROVIDER_LOCATION_UPDATE_INTERVAL_MS } from '@reparo/shared';
import { supabase } from '@reparo/supabase';
import { getCurrentPosition } from '@/lib/geolocation';

interface UseProviderLocationTrackerOptions {
  providerId: string | null;
  isApproved: boolean;
  onLocationUpdate?: (lat: number, lng: number) => void;
  onError?: (message: string) => void;
}

export function useProviderLocationTracker({
  providerId,
  isApproved,
  onLocationUpdate,
  onError,
}: UseProviderLocationTrackerOptions) {
  const [currentPosition, setCurrentPosition] = useState<{ lat: number; lng: number } | null>(null);
  const [isTracking, setIsTracking] = useState(false);
  const watchIdRef = useRef<number | null>(null);
  const lastUpdateRef = useRef(0);

  const updateLocation = useCallback(
    async (lat: number, lng: number, force = false) => {
      if (!providerId) return;

      const now = Date.now();
      if (!force && now - lastUpdateRef.current < PROVIDER_LOCATION_UPDATE_INTERVAL_MS) return;
      lastUpdateRef.current = now;

      const { error } = await supabase
        .from('providers')
        .update({
          current_latitude: lat,
          current_longitude: lng,
          location_updated_at: new Date().toISOString(),
        })
        .eq('id', providerId);

      if (error) {
        onError?.(error.message);
        return;
      }

      setCurrentPosition({ lat, lng });
      onLocationUpdate?.(lat, lng);
    },
    [providerId, onLocationUpdate, onError],
  );

  const clearLocation = useCallback(async () => {
    if (!providerId) return;

    await supabase
      .from('providers')
      .update({
        current_latitude: null,
        current_longitude: null,
        location_updated_at: null,
      })
      .eq('id', providerId);

    setCurrentPosition(null);
  }, [providerId]);

  const stopTracking = useCallback(() => {
    if (watchIdRef.current != null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setIsTracking(false);
  }, []);

  const startTracking = useCallback(async () => {
    if (!providerId || !isApproved) return false;
    if (watchIdRef.current != null) return true;

    try {
      const initial = await getCurrentPosition();
      await updateLocation(initial.lat, initial.lng, true);
      setIsTracking(true);

      watchIdRef.current = navigator.geolocation.watchPosition(
        (position) => {
          void updateLocation(position.coords.latitude, position.coords.longitude);
        },
        () => {
          onError?.('Não foi possível acompanhar sua localização. Verifique as permissões do GPS.');
        },
        { enableHighAccuracy: true, maximumAge: 10000, timeout: 15000 },
      );

      return true;
    } catch {
      onError?.('Permita o acesso à localização para ficar online.');
      return false;
    }
  }, [providerId, isApproved, updateLocation, onError]);

  return {
    currentPosition,
    isTracking,
    startTracking,
    stopTracking,
    clearLocation,
  };
}
