import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { MapPin, Navigation, Star } from 'lucide-react';
import type { NearbyProvider, SubService } from '@reparo/shared';
import { DEFAULT_SEARCH_RADIUS_KM } from '@reparo/shared';
import { supabase } from '@reparo/supabase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { geocodeAddress, getCurrentPosition } from '@/lib/geolocation';
import { formatDistance } from '@/lib/utils';
import { SearchProvidersMap } from '@/components/maps/search-providers-map';

export function ClientSearchPage() {
  const [params] = useSearchParams();
  const professionId = params.get('profession') ?? '';
  const professionName = params.get('name') ?? 'Profissional';
  const [neighborhood, setNeighborhood] = useState('');
  const [city, setCity] = useState('São Paulo');
  const [state, setState] = useState('SP');
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);
  const [subServices, setSubServices] = useState<SubService[]>([]);
  const [subServiceId, setSubServiceId] = useState('');
  const [providers, setProviders] = useState<NearbyProvider[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!professionId) return;
    supabase.from('sub_services').select('*').eq('profession_id', professionId).order('sort_order').then(({ data }) => {
      setSubServices((data ?? []) as SubService[]);
    });
  }, [professionId]);

  const search = async (latitude: number, longitude: number) => {
    if (!professionId) {
      setError('Selecione uma profissão no catálogo primeiro.');
      return;
    }
    setLoading(true);
    setError('');
    setLat(latitude);
    setLng(longitude);
    const { data, error: rpcError } = await supabase.rpc('find_nearby_providers', {
      p_lat: latitude,
      p_lng: longitude,
      p_profession_id: professionId,
      p_sub_service_id: subServiceId || undefined,
      p_radius_km: DEFAULT_SEARCH_RADIUS_KM,
    });
    setLoading(false);
    if (rpcError) {
      setError(rpcError.message);
      return;
    }
    setProviders((data ?? []) as NearbyProvider[]);
  };

  const handleGeocode = async () => {
    const query = `${neighborhood}, ${city}, ${state}, Brasil`;
    const coords = await geocodeAddress(query);
    if (!coords) {
      setError('Não encontramos esse endereço. Tente usar o GPS.');
      return;
    }
    await search(coords.lat, coords.lng);
  };

  const handleGPS = async () => {
    try {
      const coords = await getCurrentPosition();
      await search(coords.lat, coords.lng);
    } catch {
      setError('Permita o acesso à localização ou digite seu bairro.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl uppercase tracking-widest">{professionName}</h1>
        <p className="text-sm text-muted-foreground">Prestadores online mais próximos</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Input placeholder="Bairro" value={neighborhood} onChange={(e) => setNeighborhood(e.target.value)} />
        <Input placeholder="Cidade" value={city} onChange={(e) => setCity(e.target.value)} />
        <Input placeholder="UF" value={state} onChange={(e) => setState(e.target.value)} maxLength={2} />
        {subServices.length > 0 && (
          <select
            className="flex h-10 rounded-lg border border-input bg-secondary/40 px-3 text-sm"
            value={subServiceId}
            onChange={(e) => setSubServiceId(e.target.value)}
          >
            <option value="">Todos os sub-serviços</option>
            {subServices.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <Button onClick={handleGeocode} disabled={loading || !neighborhood}>
          <MapPin className="h-4 w-4" strokeWidth={2.25} /> Buscar por bairro
        </Button>
        <Button variant="secondary" onClick={handleGPS} disabled={loading}>
          <Navigation className="h-4 w-4" strokeWidth={2.25} /> Usar minha localização
        </Button>
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}
      {loading && <p className="text-sm text-muted-foreground">Buscando prestadores...</p>}

      {lat != null && lng != null && providers.length > 0 && (
        <SearchProvidersMap clientLat={lat} clientLng={lng} providers={providers} />
      )}

      <div className="space-y-3">
        {providers.map((p) => (
          <Card key={p.id} className="card-section">
            <CardContent className="flex items-center gap-4 p-4">
              <Avatar className="h-14 w-14">
                <AvatarImage src={p.photo_url ?? undefined} />
                <AvatarFallback>{p.name.slice(0, 2)}</AvatarFallback>
              </Avatar>
              <div className="flex-1">
                <p className="font-medium">{p.name}</p>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Star className="h-3 w-3 text-primary" strokeWidth={2.25} />
                  {p.rating} ({p.total_reviews})
                  <Badge>{formatDistance(p.distance_km)}</Badge>
                </div>
              </div>
              <Button asChild size="sm">
                <Link
                  to={`/cliente/solicitar?provider=${p.id}&profession=${professionId}&sub=${subServiceId}&lat=${lat}&lng=${lng}&neighborhood=${encodeURIComponent(neighborhood)}&city=${encodeURIComponent(city)}&state=${state}&name=${encodeURIComponent(p.name)}`}
                >
                  Solicitar
                </Link>
              </Button>
            </CardContent>
          </Card>
        ))}
        {!loading && providers.length === 0 && lat && (
          <p className="text-muted-foreground">Nenhum prestador online encontrado neste raio. Tente outra profissão ou aguarde.</p>
        )}
      </div>
    </div>
  );
}
