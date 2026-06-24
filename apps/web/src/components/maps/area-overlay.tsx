import { Circle, Polygon } from 'react-leaflet';
import type { ServiceArea } from '@reparo/shared';

interface AreaOverlayProps {
  areas: ServiceArea[];
}

export function AreaOverlay({ areas }: AreaOverlayProps) {
  return (
    <>
      {areas.map((area) => {
        if (area.shape_type === 'circle' && area.center_lat != null && area.center_lng != null && area.radius_m) {
          return (
            <Circle
              key={area.id}
              center={[area.center_lat, area.center_lng]}
              radius={area.radius_m}
              pathOptions={{ color: '#FBBF24', fillColor: '#FBBF24', fillOpacity: 0.1, weight: 2 }}
            />
          );
        }
        if (area.shape_type === 'polygon' && area.coordinates && area.coordinates.length >= 3) {
          return (
            <Polygon
              key={area.id}
              positions={area.coordinates}
              pathOptions={{ color: '#FBBF24', fillColor: '#FBBF24', fillOpacity: 0.1, weight: 2 }}
            />
          );
        }
        return null;
      })}
    </>
  );
}
