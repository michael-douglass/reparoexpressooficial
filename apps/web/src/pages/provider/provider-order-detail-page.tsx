import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import type { ServiceRequest, ServiceRequestStatus } from '@reparo/shared';
import { SERVICE_REQUEST_STATUS_LABELS, SERVICE_REQUEST_STATUS_COLORS } from '@reparo/shared';
import { supabase } from '@reparo/supabase';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ChatPanel } from '@/components/chat/chat-panel';
import { cn } from '@/lib/utils';

const NEXT_STATUS: Partial<Record<ServiceRequestStatus, ServiceRequestStatus>> = {
  aceito: 'a_caminho',
  a_caminho: 'em_andamento',
  em_andamento: 'concluido',
};

export function ProviderOrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [order, setOrder] = useState<(ServiceRequest & { profession?: { name: string } }) | null>(null);

  const load = () => {
    if (!id) return;
    supabase
      .from('service_requests')
      .select('*, profession:professions(name)')
      .eq('id', id)
      .single()
      .then(({ data }) => setOrder(data as typeof order));
  };

  useEffect(() => {
    load();
    if (!id) return;
    const channel = supabase
      .channel(`provider-order-${id}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'service_requests', filter: `id=eq.${id}` }, load)
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [id]);

  const updateStatus = async (status: ServiceRequestStatus, declineReason?: string) => {
    if (!id) return;
    await supabase.from('service_requests').update({ status, decline_reason: declineReason ?? null }).eq('id', id);
    load();
  };

  if (!order) return <p className="text-muted-foreground">Carregando...</p>;

  const next = NEXT_STATUS[order.status as ServiceRequestStatus];

  return (
    <div className="space-y-6">
      <Card className="card-section">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>{order.profession?.name}</CardTitle>
            <span className={cn('text-xs font-bold uppercase', SERVICE_REQUEST_STATUS_COLORS[order.status as ServiceRequestStatus])}>
              {SERVICE_REQUEST_STATUS_LABELS[order.status as ServiceRequestStatus]}
            </span>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">{order.description}</p>
          <p className="text-sm">{order.neighborhood}, {order.city}</p>
          <div className="flex flex-wrap gap-2">
            {order.status === 'aguardando' && (
              <>
                <Button onClick={() => updateStatus('aceito')}>Aceitar</Button>
                <Button variant="destructive" onClick={() => updateStatus('cancelado', 'Prestador recusou')}>Recusar</Button>
              </>
            )}
            {next && order.status !== 'aguardando' && order.status !== 'concluido' && order.status !== 'cancelado' && (
              <Button onClick={() => updateStatus(next)}>
                Avançar para {SERVICE_REQUEST_STATUS_LABELS[next]}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
      {id && <ChatPanel requestId={id} />}
    </div>
  );
}
