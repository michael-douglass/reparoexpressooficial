import { useMemo, useRef } from 'react';
import { Marker, Popup } from 'react-leaflet';
import type { Marker as LeafletMarker } from 'leaflet';
import { createPinIcon } from '@/lib/map-utils';
import type { CalibratedMapLocation } from '@/features/maps/map-calibration-storage';

interface MapCalibrationMarkerProps {
  location: CalibratedMapLocation | null;
  onLocationChange: (location: CalibratedMapLocation) => void;
}

export function MapCalibrationMarker({ location, onLocationChange }: MapCalibrationMarkerProps) {
  const markerRef = useRef<LeafletMarker>(null);

  const eventHandlers = useMemo(
    () => ({
      dragend() {
        const marker = markerRef.current;
        if (!marker || !location) return;
        const { lat, lng } = marker.getLatLng();
        onLocationChange({ ...location, lat, lng });
      },
    }),
    [location, onLocationChange],
  );

  if (!location) return null;

  return (
    <Marker
      ref={markerRef}
      draggable
      position={[location.lat, location.lng]}
      icon={createPinIcon('#3b82f6')}
      eventHandlers={eventHandlers}
    >
      <Popup>
        Sua posição
        <br />
        Arraste para calibrar
      </Popup>
    </Marker>
  );
}

interface MapCalibrationLayerProps {
  location: CalibratedMapLocation | null;
  onLocationChange: (location: CalibratedMapLocation) => void;
}

export function MapCalibrationLayer({
  location,
  onLocationChange,
}: MapCalibrationLayerProps) {
  return (
    <MapCalibrationMarker location={location} onLocationChange={onLocationChange} />
  );
}
