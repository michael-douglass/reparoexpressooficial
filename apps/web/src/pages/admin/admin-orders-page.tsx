import { useEffect, useState } from 'react';
import type { ServiceRequest, ServiceRequestStatus } from '@reparo/shared';
import { SERVICE_REQUEST_STATUS_LABELS, SERVICE_REQUEST_STATUS_COLORS } from '@reparo/shared';
import { supabase } from '@reparo/supabase';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export function AdminOrdersPage() {
  const [orders, setOrders] = useState<(ServiceRequest & { profession?: { name: string } })[]>([]);

  useEffect(() => {
    supabase
      .from('service_requests')
      .select('*, profession:professions(name)')
      .order('created_at', { ascending: false })
      .then(({ data }) => setOrders((data ?? []) as typeof orders));
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl uppercase tracking-widest">Pedidos</h1>
      <div className="space-y-3">
        {orders.map((o) => (
          <Card key={o.id} className="card-subtle">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm">{o.profession?.name ?? 'Serviço'}</CardTitle>
                <span className={cn('text-xs font-bold uppercase', SERVICE_REQUEST_STATUS_COLORS[o.status as ServiceRequestStatus])}>
                  {SERVICE_REQUEST_STATUS_LABELS[o.status as ServiceRequestStatus]}
                </span>
              </div>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              <p>{o.description}</p>
              <p className="mt-1">{o.neighborhood}, {o.city}</p>
              <p className="mt-1 text-xs">{new Date(o.created_at).toLocaleString('pt-BR')}</p>
            </CardContent>
          </Card>
        ))}
        {orders.length === 0 && <p className="text-muted-foreground">Nenhum pedido ainda.</p>}
      </div>
    </div>
  );
}
