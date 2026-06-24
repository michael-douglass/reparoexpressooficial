import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Provider, ServiceRequest, ServiceRequestStatus } from '@reparo/shared';
import { SERVICE_REQUEST_STATUS_LABELS, SERVICE_REQUEST_STATUS_COLORS } from '@reparo/shared';
import { supabase } from '@reparo/supabase';
import { useAuth } from '@/features/auth/auth-context';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { ProviderNearbyRequestsMap } from '@/components/maps/provider-nearby-map';
import { useProviderLocationTracker } from '@/features/maps/use-provider-location-tracker';

interface ProviderQualificationProfession {
  id: string;
  name: string;
}

interface ProviderQualificationSubService {
  id: string;
  name: string;
  profession_id: string;
}

interface ProviderQualifications {
  professions: ProviderQualificationProfession[];
  subServices: ProviderQualificationSubService[];
}

export function ProviderDashboardPage() {
  const { user } = useAuth();
  const [provider, setProvider] = useState<Provider | null>(null);
  const [pending, setPending] = useState<(ServiceRequest & { profession?: { name: string } })[]>([]);
  const [qualifications, setQualifications] = useState<ProviderQualifications>({
    professions: [],
    subServices: [],
  });

  const [locationError, setLocationError] = useState('');

  const { currentPosition, startTracking, stopTracking, clearLocation } = useProviderLocationTracker({
    providerId: provider?.id ?? null,
    isApproved: provider?.is_approved ?? false,
    onError: setLocationError,
  });

  useEffect(() => {
    if (!provider?.id || !provider.is_approved || !provider.is_online) return;
    void startTracking();
    return () => { stopTracking(); };
  }, [provider?.id, provider?.is_approved, provider?.is_online, startTracking, stopTracking]);

  const load = async () => {
    if (!user) return;
    const { data: p } = await supabase.from('providers').select('*').eq('user_id', user.id).maybeSingle();
    setProvider(p as Provider | null);
    if (p) {
      const [{ data: requests }, { data: providerProfessions }, { data: providerSubServices }] = await Promise.all([
        supabase
          .from('service_requests')
          .select('*, profession:professions(name)')
          .eq('provider_id', p.id)
          .eq('status', 'aguardando')
          .order('created_at', { ascending: false }),
        supabase.from('provider_professions').select('profession_id').eq('provider_id', p.id),
        supabase.from('provider_sub_services').select('sub_service_id').eq('provider_id', p.id),
      ]);

      setPending((requests ?? []) as typeof pending);

      const professionIds = (providerProfessions ?? []).map((row) => row.profession_id);
      const subServiceIds = (providerSubServices ?? []).map((row) => row.sub_service_id);

      const [{ data: professions }, { data: subServices }] = await Promise.all([
        professionIds.length
          ? supabase.from('professions').select('id, name').in('id', professionIds).order('sort_order')
          : Promise.resolve({ data: [] as ProviderQualificationProfession[] }),
        subServiceIds.length
          ? supabase.from('sub_services').select('id, name, profession_id').in('id', subServiceIds).order('sort_order')
          : Promise.resolve({ data: [] as ProviderQualificationSubService[] }),
      ]);

      setQualifications({
        professions: (professions ?? []) as ProviderQualificationProfession[],
        subServices: (subServices ?? []) as ProviderQualificationSubService[],
      });
    }
  };

  useEffect(() => { load(); }, [user]);

  useEffect(() => {
    if (!provider) return;
    const channel = supabase
      .channel('provider-requests')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'service_requests', filter: `provider_id=eq.${provider.id}` }, load)
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [provider?.id]);

  const toggleOnline = async (online: boolean) => {
    if (!provider) return;
    setLocationError('');

    if (online) {
      const started = await startTracking();
      if (!started) return;
      await supabase.from('providers').update({ is_online: true }).eq('id', provider.id);
      setProvider({ ...provider, is_online: true });
      return;
    }

    stopTracking();
    await clearLocation();
    await supabase.from('providers').update({ is_online: false }).eq('id', provider.id);
    setProvider({ ...provider, is_online: false });
  };

  const professionIds = qualifications.professions.map((p) => p.id);

  if (!provider) {
    return (
      <Card className="card-section">
        <CardContent className="p-6 text-center">
          <p className="text-muted-foreground">Complete seu perfil para começar a receber pedidos.</p>
          <Button asChild className="mt-4"><Link to="/prestador/perfil">Completar perfil</Link></Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl uppercase tracking-widest">Dashboard</h1>
        <div className="flex items-center gap-2">
          <Label htmlFor="online">Online</Label>
          <Switch id="online" checked={provider.is_online} onCheckedChange={toggleOnline} disabled={!provider.is_approved} />
        </div>
      </div>

      {!provider.is_approved && (
        <Card className="border-amber-400/30 bg-amber-400/5">
          <CardContent className="p-4 text-sm text-amber-400">
            Seu cadastro aguarda aprovação do administrador.
          </CardContent>
        </Card>
      )}

      {locationError && (
        <Card className="border-destructive/30 bg-destructive/5">
          <CardContent className="p-4 text-sm text-destructive">{locationError}</CardContent>
        </Card>
      )}

      {provider.is_online && currentPosition && (
        <Card className="card-section">
          <CardHeader>
            <CardTitle className="text-sm">Pedidos por perto</CardTitle>
          </CardHeader>
          <CardContent>
            <ProviderNearbyRequestsMap
              lat={currentPosition.lat}
              lng={currentPosition.lng}
              professionIds={professionIds}
            />
          </CardContent>
        </Card>
      )}

      {provider.is_online && !currentPosition && !locationError && (
        <Card className="card-section">
          <CardContent className="p-4 text-sm text-muted-foreground">
            Obtendo sua localização GPS...
          </CardContent>
        </Card>
      )}

      <Card className="card-section">
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle className="text-sm">Minhas qualificações</CardTitle>
          <Button asChild variant="ghost" size="sm" className="h-8 text-xs">
            <Link to="/prestador/perfil">Editar</Link>
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {qualifications.professions.length === 0 ? (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">
                Você ainda não cadastrou profissões nem serviços que realiza.
              </p>
              <Button asChild variant="outline" size="sm">
                <Link to="/prestador/perfil">Cadastrar qualificações</Link>
              </Button>
            </div>
          ) : (
            qualifications.professions.map((profession) => {
              const subServices = qualifications.subServices.filter(
                (subService) => subService.profession_id === profession.id,
              );

              return (
                <div key={profession.id} className="space-y-2 rounded-lg border border-border/60 bg-muted/20 p-3">
                  <Badge variant="default" className="text-xs font-normal">
                    {profession.name}
                  </Badge>
                  {subServices.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {subServices.map((subService) => (
                        <Badge key={subService.id} variant="secondary" className="text-[10px] font-normal">
                          {subService.name}
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">Nenhum sub-serviço selecionado.</p>
                  )}
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      <Card className="card-section">
        <CardHeader><CardTitle className="text-sm">Pedidos pendentes</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {pending.map((o) => (
            <Link key={o.id} to={`/prestador/pedidos/${o.id}`}>
              <div className="rounded-lg border border-border p-3 transition-colors hover:border-primary/30">
                <div className="flex justify-between">
                  <p className="font-medium">{o.profession?.name}</p>
                  <span className={cn('text-xs uppercase', SERVICE_REQUEST_STATUS_COLORS[o.status as ServiceRequestStatus])}>
                    {SERVICE_REQUEST_STATUS_LABELS[o.status as ServiceRequestStatus]}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground line-clamp-1">{o.description}</p>
              </div>
            </Link>
          ))}
          {pending.length === 0 && <p className="text-sm text-muted-foreground">Nenhum pedido pendente.</p>}
        </CardContent>
      </Card>
    </div>
  );
}
