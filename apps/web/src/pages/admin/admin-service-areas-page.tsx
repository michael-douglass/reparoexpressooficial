import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ServiceArea } from '@reparo/shared';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { BaseMap } from '@/components/maps/base-map';
import { AreaOverlay } from '@/components/maps/area-overlay';
import { ServiceAreaDrawer, type DrawnServiceArea } from '@/components/maps/service-area-drawer';
import { ProviderMarker } from '@/components/maps/provider-marker';
import { useMapProviders } from '@/components/maps/providers-map-layer';
import { MapCalibrationLayer } from '@/components/maps/map-calibration-layer';
import { MapLocationCalibrationBar } from '@/components/maps/map-location-calibration-bar';
import { buildProviderFitPoints } from '@/lib/map-fit-utils';
import { filterProvidersNear } from '@/features/maps/provider-map-data';
import {
  BOA_ESPERANCA_MG_CENTER,
  loadCalibratedLocation,
  saveCalibratedLocation,
  type CalibratedMapLocation,
} from '@/features/maps/map-calibration-storage';
import { geocodeAddressDetails } from '@/lib/geolocation';
import {
  createServiceArea,
  deleteServiceArea,
  listServiceAreas,
  toggleServiceAreaActive,
} from '@/features/admin/service-areas-api';

export function AdminServiceAreasPage() {
  const [areas, setAreas] = useState<ServiceArea[]>([]);
  const [pendingShape, setPendingShape] = useState<DrawnServiceArea | null>(null);
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [message, setMessage] = useState('');
  const [calibration, setCalibration] = useState<CalibratedMapLocation | null>(null);
  const mapProviders = useMapProviders('all-approved');

  const fitPoints = useMemo(() => {
    if (!calibration) return undefined;
    const nearest = filterProvidersNear(mapProviders, calibration.lat, calibration.lng);
    return buildProviderFitPoints(calibration, nearest, 5);
  }, [calibration, mapProviders]);

  const handleCalibrationChange = useCallback((location: CalibratedMapLocation) => {
    setCalibration(location);
    saveCalibratedLocation(location);
  }, []);

  useEffect(() => {
    const initCalibration = async () => {
      const saved = loadCalibratedLocation();
      if (saved) {
        setCalibration(saved);
        return;
      }

      const geocoded = await geocodeAddressDetails('Boa Esperança, Minas Gerais, Brasil');
      if (geocoded?.lat && geocoded.lng) {
        const initial: CalibratedMapLocation = {
          lat: geocoded.lat,
          lng: geocoded.lng,
          label: 'Boa Esperança, MG',
        };
        setCalibration(initial);
        setNotice('Mapa iniciado em Boa Esperança. Arraste o pino azul ou use Buscar/GPS para calibrar.');
        return;
      }

      setCalibration(BOA_ESPERANCA_MG_CENTER);
      setNotice('Mapa iniciado em Boa Esperança. Arraste o pino azul para calibrar sua posição.');
    };

    void initCalibration();
  }, []);

  const load = useCallback(async () => {
    const data = await listServiceAreas();
    setAreas(data);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleDrawn = useCallback((shape: DrawnServiceArea) => {
    setPendingShape(shape);
    setMessage('Forma desenhada! Informe um nome e clique em Salvar área.');
    setError('');
  }, []);

  const handleSave = async () => {
    if (!pendingShape || !name.trim()) {
      setError('Desenhe uma área no mapa e informe um nome.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      await createServiceArea(name.trim(), pendingShape);
      setName('');
      setPendingShape(null);
      setMessage('Área salva com sucesso.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar área.');
    } finally {
      setLoading(false);
    }
  };

  const handleToggle = async (id: string, isActive: boolean) => {
    await toggleServiceAreaActive(id, !isActive);
    await load();
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Excluir esta área de atuação?')) return;
    await deleteServiceArea(id);
    await load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl uppercase tracking-widest">Áreas de atuação</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Desenhe círculos, polígonos ou marcadores no mapa para definir onde a plataforma atende.
        </p>
      </div>

      <Card className="card-section">
        <CardHeader>
          <CardTitle className="text-sm">Desenhar nova área</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-xs text-muted-foreground">
            Pinos âmbar = prestadores online; cinza = offline. Pino azul = sua posição calibrada (arraste para ajustar).
          </p>

          <MapLocationCalibrationBar
            location={calibration}
            defaultQuery="Boa Esperança, MG"
            onLocationChange={handleCalibrationChange}
            onNotice={(text) => {
              setNotice(text);
              if (text) setError('');
            }}
            onError={(text) => {
              setError(text);
              if (text) setNotice('');
            }}
          />

          <BaseMap height="420px" fitPoints={fitPoints} fitMaxZoom={14}>
            <AreaOverlay areas={areas.filter((area) => area.is_active)} />
            {mapProviders.map((provider) => (
              <ProviderMarker
                key={provider.id}
                lat={provider.lat}
                lng={provider.lng}
                name={provider.name}
                subtitle={provider.subtitle}
                isOnline={provider.isOnline}
              />
            ))}
            <MapCalibrationLayer
              location={calibration}
              onLocationChange={handleCalibrationChange}
            />
            <ServiceAreaDrawer onCreated={handleDrawn} />
          </BaseMap>

          <div className="flex flex-col gap-3 sm:flex-row">
            <Input
              placeholder="Nome da área (ex: Zona Sul SP)"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <Button onClick={handleSave} disabled={loading || !pendingShape}>
              Salvar área
            </Button>
          </div>

          {pendingShape && (
            <p className="text-xs text-primary">
              Forma pronta: {pendingShape.shape_type}
              {pendingShape.radius_m ? ` · raio ${pendingShape.radius_m} m` : ''}
            </p>
          )}
          {message && <p className="text-sm text-primary">{message}</p>}
          {notice && <p className="text-sm text-amber-400">{notice}</p>}
          {error && <p className="text-sm text-destructive">{error}</p>}
        </CardContent>
      </Card>

      <Card className="card-section">
        <CardHeader>
          <CardTitle className="text-sm">Áreas cadastradas</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {areas.length === 0 && (
            <p className="text-sm text-muted-foreground">Nenhuma área cadastrada ainda.</p>
          )}
          {areas.map((area) => (
            <div
              key={area.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/60 p-3"
            >
              <div>
                <p className="font-medium">{area.name}</p>
                <div className="mt-1 flex flex-wrap gap-2">
                  <Badge variant="secondary">{area.shape_type}</Badge>
                  <Badge variant={area.is_active ? 'default' : 'outline'}>
                    {area.is_active ? 'Ativa' : 'Inativa'}
                  </Badge>
                </div>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => handleToggle(area.id, area.is_active)}>
                  {area.is_active ? 'Desativar' : 'Ativar'}
                </Button>
                <Button size="sm" variant="destructive" onClick={() => handleDelete(area.id)}>
                  Excluir
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
