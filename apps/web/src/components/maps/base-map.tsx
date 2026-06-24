import { useEffect, useState } from 'react';
import { MapContainer, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import type { LatLngExpression } from 'leaflet';
import { cn } from '@/lib/utils';
import { defaultMapCenter, defaultMapZoom, osmAttribution, osmTileUrl } from '@/lib/map-utils';
import { serializeFitPoints, type MapFitPoint } from '@/lib/map-fit-utils';

interface MapBoundsFitterProps {
  points: MapFitPoint[];
  maxZoom?: number;
  padding?: [number, number];
}

function MapBoundsFitter({ points, maxZoom = 15, padding = [48, 48] }: MapBoundsFitterProps) {
  const map = useMap();
  const pointsKey = serializeFitPoints(points);

  useEffect(() => {
    if (points.length === 0) return;

    if (points.length === 1) {
      map.setView(points[0], Math.min(defaultMapZoom, maxZoom));
      return;
    }

    const bounds = L.latLngBounds(points.map(([lat, lng]) => L.latLng(lat, lng)));
    map.fitBounds(bounds, { padding, maxZoom });
  }, [map, pointsKey, maxZoom, padding, points]);

  return null;
}

interface BaseMapProps {
  center?: LatLngExpression;
  zoom?: number;
  className?: string;
  height?: string;
  fitPoints?: MapFitPoint[];
  fitMaxZoom?: number;
  children?: React.ReactNode;
  scrollWheelZoom?: boolean;
}

export function BaseMap({
  center = defaultMapCenter,
  zoom = defaultMapZoom,
  className,
  height = '280px',
  fitPoints,
  fitMaxZoom = 15,
  children,
  scrollWheelZoom = true,
}: BaseMapProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div
        className={cn('flex items-center justify-center rounded-xl border border-border/60 bg-muted/20 text-sm text-muted-foreground', className)}
        style={{ height }}
      >
        Carregando mapa...
      </div>
    );
  }

  return (
    <div className={cn('overflow-hidden rounded-xl border border-border/60', className)} style={{ height }}>
      <MapContainer
        center={center}
        zoom={zoom}
        scrollWheelZoom={scrollWheelZoom}
        className="h-full w-full"
        style={{ background: '#0E1117' }}
      >
        <TileLayer url={osmTileUrl} attribution={osmAttribution} />
        {fitPoints && fitPoints.length > 0 && (
          <MapBoundsFitter points={fitPoints} maxZoom={fitMaxZoom} />
        )}
        {children}
      </MapContainer>
    </div>
  );
}
