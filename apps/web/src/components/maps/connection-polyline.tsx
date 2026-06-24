import { Polyline } from 'react-leaflet';

interface ConnectionPolylineProps {
  from: [number, number];
  to: [number, number];
}

export function ConnectionPolyline({ from, to }: ConnectionPolylineProps) {
  return (
    <Polyline
      positions={[from, to]}
      pathOptions={{ color: '#FBBF24', weight: 2, dashArray: '8 8', opacity: 0.7 }}
    />
  );
}
