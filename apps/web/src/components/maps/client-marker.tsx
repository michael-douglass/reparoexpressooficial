import { Marker, Popup } from 'react-leaflet';
import { clientPinIcon, requestPinIcon, escapeMapPopupText } from '@/lib/map-utils';

interface ClientMarkerProps {
  lat: number;
  lng: number;
  label: string;
  subtitle?: string;
  variant?: 'client' | 'request';
}

export function ClientMarker({ lat, lng, label, subtitle, variant = 'client' }: ClientMarkerProps) {
  return (
    <Marker position={[lat, lng]} icon={variant === 'request' ? requestPinIcon : clientPinIcon}>
      <Popup>
        <strong>{escapeMapPopupText(label)}</strong>
        {subtitle && (
          <>
            <br />
            {escapeMapPopupText(subtitle)}
          </>
        )}
      </Popup>
    </Marker>
  );
}
