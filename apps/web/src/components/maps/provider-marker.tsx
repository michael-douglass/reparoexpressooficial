import { Marker, Popup } from 'react-leaflet';
import {
  providerOfflinePinIcon,
  providerOnlinePinIcon,
  escapeMapPopupText,
} from '@/lib/map-utils';

interface ProviderMarkerProps {
  lat: number;
  lng: number;
  name: string;
  subtitle?: string;
  isOnline?: boolean;
}

export function ProviderMarker({ lat, lng, name, subtitle, isOnline = true }: ProviderMarkerProps) {
  return (
    <Marker
      position={[lat, lng]}
      icon={isOnline ? providerOnlinePinIcon : providerOfflinePinIcon}
    >
      <Popup>
        <strong>{escapeMapPopupText(name)}</strong>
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
