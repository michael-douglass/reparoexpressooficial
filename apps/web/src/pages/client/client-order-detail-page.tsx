import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import type { ServiceRequest, ServiceRequestStatus } from '@reparo/shared';
import { SERVICE_REQUEST_STATUS_LABELS, SERVICE_REQUEST_STATUS_COLORS } from '@reparo/shared';
import { supabase } from '@reparo/supabase';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ChatPanel } from '@/components/chat/chat-panel';
import { cn } from '@/lib/utils';

export function ClientOrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [order, setOrder] = useState<(ServiceRequest & { profession?: { name: string } }) | null>(null);

  useEffect(() => {
    if (!id) return;
    const load = () => {
      supabase
        .from('service_requests')
        .select('*, profession:professions(name)')
        .eq('id', id)
        .single()
        .then(({ data }) => setOrder(data as typeof order));
    };
    load();
    const channel = supabase
      .channel(`order-${id}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'service_requests', filter: `id=eq.${id}` }, load)
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [id]);

  if (!order) return <p className="text-muted-foreground">Carregando...</p>;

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
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>{order.description}</p>
          <p>{order.neighborhood}, {order.city} - {order.state}</p>
        </CardContent>
      </Card>
      {id && <ChatPanel requestId={id} />}
    </div>
  );
}
