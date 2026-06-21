import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { ServiceRequest, ServiceRequestStatus } from '@reparo/shared';
import { SERVICE_REQUEST_STATUS_LABELS, SERVICE_REQUEST_STATUS_COLORS } from '@reparo/shared';
import { supabase } from '@reparo/supabase';
import { useAuth } from '@/features/auth/auth-context';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export function ClientOrdersPage() {
  const { user } = useAuth();
  const [orders, setOrders] = useState<(ServiceRequest & { profession?: { name: string } })[]>([]);

  useEffect(() => {
    if (!user) return;
    supabase.from('clients').select('id').eq('user_id', user.id).single().then(({ data: client }) => {
      if (!client) return;
      supabase
        .from('service_requests')
        .select('*, profession:professions(name)')
        .eq('client_id', client.id)
        .order('created_at', { ascending: false })
        .then(({ data }) => setOrders((data ?? []) as typeof orders));
    });
  }, [user]);

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl uppercase tracking-widest">Meus pedidos</h1>
      <div className="space-y-3">
        {orders.map((o) => (
          <Link key={o.id} to={`/cliente/pedidos/${o.id}`}>
            <Card className="card-subtle transition-colors hover:border-primary/30">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm">{o.profession?.name}</CardTitle>
                <span className={cn('text-xs font-bold uppercase', SERVICE_REQUEST_STATUS_COLORS[o.status as ServiceRequestStatus])}>
                  {SERVICE_REQUEST_STATUS_LABELS[o.status as ServiceRequestStatus]}
                </span>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">
                {o.description?.slice(0, 80)}
              </CardContent>
            </Card>
          </Link>
        ))}
        {orders.length === 0 && <p className="text-muted-foreground">Você ainda não fez nenhum pedido.</p>}
      </div>
    </div>
  );
}
