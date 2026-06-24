import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useMap } from 'react-leaflet';
import L from 'leaflet';
import { Navigation } from 'lucide-react';
import { getApproximateLocation, getGeolocationErrorMessage } from '@/lib/geolocation';
import { createPinIcon } from '@/lib/map-utils';
import { cn } from '@/lib/utils';

interface MapLocateControlProps {
  className?: string;
  onError?: (message: string) => void;
  onNotice?: (message: string) => void;
}

export function MapLocateControl({ className, onError, onNotice }: MapLocateControlProps) {
  const map = useMap();
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const [loading, setLoading] = useState(false);
  const markerRef = useRef<L.Marker | null>(null);

  useEffect(() => {
    setContainer(map.getContainer());
    return () => {
      if (markerRef.current) {
        map.removeLayer(markerRef.current);
        markerRef.current = null;
      }
    };
  }, [map]);

  const locate = async () => {
    setLoading(true);
    try {
      // Somente IP: não chama navigator.geolocation (evita erro 403 do Google no Chrome)
      const pos = await getApproximateLocation();
      map.flyTo([pos.lat, pos.lng], 12, { duration: 0.8 });

      if (markerRef.current) {
        map.removeLayer(markerRef.current);
      }
      markerRef.current = L.marker([pos.lat, pos.lng], {
        icon: createPinIcon('#fb923c'),
      }).addTo(map);
      markerRef.current.bindPopup('Sua região aproximada (por IP)').openPopup();
      onNotice?.(
        'Centralizamos pela sua região (internet). Ajuste o desenho no mapa se precisar de mais precisão.',
      );
    } catch (error) {
      onError?.(getGeolocationErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  if (!container) return null;

  return createPortal(
    <button
      type="button"
      onClick={() => void locate()}
      disabled={loading}
      aria-label="Centralizar na minha região"
      title="Minha região (aproximada)"
      className={cn(
        'absolute bottom-4 right-3 z-[1000] flex h-10 w-10 items-center justify-center rounded-lg border border-border/60 bg-zinc-950/95 text-primary shadow-lg transition-colors hover:border-primary/40 hover:bg-zinc-900 disabled:opacity-60',
        className,
      )}
    >
      <Navigation className={cn('h-4 w-4', loading && 'animate-pulse')} strokeWidth={2.25} />
    </button>,
    container,
  );
}
