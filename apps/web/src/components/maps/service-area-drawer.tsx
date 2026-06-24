import { useEffect, useRef } from 'react';
import { useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet-draw';
import type { ServiceAreaShapeType } from '@reparo/shared';

export interface DrawnServiceArea {
  shape_type: ServiceAreaShapeType;
  center_lat?: number;
  center_lng?: number;
  radius_m?: number;
  coordinates?: [number, number][];
}

interface ServiceAreaDrawerProps {
  onCreated: (shape: DrawnServiceArea) => void;
}

export function ServiceAreaDrawer({ onCreated }: ServiceAreaDrawerProps) {
  const map = useMap();
  const onCreatedRef = useRef(onCreated);
  onCreatedRef.current = onCreated;

  useEffect(() => {
    const drawnItems = new L.FeatureGroup();
    map.addLayer(drawnItems);

    const drawControl = new L.Control.Draw({
      edit: { featureGroup: drawnItems },
      draw: {
        polygon: { allowIntersection: false, showArea: true },
        circle: {},
        marker: {},
        polyline: false,
        rectangle: false,
        circlemarker: false,
      },
    });
    map.addControl(drawControl);

    const handleCreated = (event: L.LeafletEvent) => {
      const created = event as L.DrawEvents.Created;
      const layer = created.layer;
      drawnItems.addLayer(layer);

      if (layer instanceof L.Circle) {
        const center = layer.getLatLng();
        onCreatedRef.current({
          shape_type: 'circle',
          center_lat: center.lat,
          center_lng: center.lng,
          radius_m: Math.round(layer.getRadius()),
        });
        return;
      }

      if (layer instanceof L.Polygon) {
        const ring = layer.getLatLngs()[0] as L.LatLng[];
        onCreatedRef.current({
          shape_type: 'polygon',
          coordinates: ring.map((point) => [point.lat, point.lng] as [number, number]),
        });
        return;
      }

      if (layer instanceof L.Marker) {
        const center = layer.getLatLng();
        onCreatedRef.current({
          shape_type: 'marker',
          center_lat: center.lat,
          center_lng: center.lng,
        });
      }
    };

    map.on(L.Draw.Event.CREATED, handleCreated);

    return () => {
      map.off(L.Draw.Event.CREATED, handleCreated);
      map.removeControl(drawControl);
      map.removeLayer(drawnItems);
    };
  }, [map]);

  return null;
}
