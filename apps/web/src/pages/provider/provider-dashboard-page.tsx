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
import { cn } from '@/lib/utils';

export function ProviderDashboardPage() {
  const { user } = useAuth();
  const [provider, setProvider] = useState<Provider | null>(null);
  const [pending, setPending] = useState<(ServiceRequest & { profession?: { name: string } })[]>([]);

  const load = async () => {
    if (!user) return;
    const { data: p } = await supabase.from('providers').select('*').eq('user_id', user.id).maybeSingle();
    setProvider(p as Provider | null);
    if (p) {
      const { data } = await supabase
        .from('service_requests')
        .select('*, profession:professions(name)')
        .eq('provider_id', p.id)
        .eq('status', 'aguardando')
        .order('created_at', { ascending: false });
      setPending((data ?? []) as typeof pending);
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
    await supabase.from('providers').update({ is_online: online }).eq('id', provider.id);
    setProvider({ ...provider, is_online: online });
  };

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
