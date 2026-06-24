import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, Briefcase, ClipboardList } from 'lucide-react';
import { supabase } from '@reparo/supabase';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { AdminProvidersMap, AdminClientsMap } from '@/components/maps/admin-maps';

export function AdminDashboardPage() {
  const [stats, setStats] = useState({ pendingProviders: 0, ordersToday: 0, professions: 0 });

  useEffect(() => {
    async function load() {
      const today = new Date().toISOString().split('T')[0];
      const [pending, orders, profs] = await Promise.all([
        supabase
          .from('providers')
          .select('id', { count: 'exact', head: true })
          .not('approval_request_type', 'is', null),
        supabase.from('service_requests').select('id', { count: 'exact', head: true }).gte('created_at', today),
        supabase.from('professions').select('id', { count: 'exact', head: true }),
      ]);
      setStats({
        pendingProviders: pending.count ?? 0,
        ordersToday: orders.count ?? 0,
        professions: profs.count ?? 0,
      });
    }
    load();
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl uppercase tracking-widest">Dashboard</h1>
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="card-section">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm">Prestadores pendentes</CardTitle>
            <Users className="h-4 w-4 text-primary" strokeWidth={2.25} />
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-primary">{stats.pendingProviders}</p>
          </CardContent>
        </Card>
        <Card className="card-section">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm">Pedidos hoje</CardTitle>
            <ClipboardList className="h-4 w-4 text-primary" strokeWidth={2.25} />
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{stats.ordersToday}</p>
          </CardContent>
        </Card>
        <Card className="card-section">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm">Profissões</CardTitle>
            <Briefcase className="h-4 w-4 text-primary" strokeWidth={2.25} />
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{stats.professions}</p>
          </CardContent>
        </Card>
      </div>
      <div className="flex flex-wrap gap-3">
        <Button asChild variant="secondary"><Link to="/admin/cadastros">Controle de cadastros</Link></Button>
        <Button asChild variant="secondary"><Link to="/admin/profissoes">Gerenciar profissões</Link></Button>
        <Button asChild variant="secondary"><Link to="/admin/areas">Áreas de atuação</Link></Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="card-section">
          <CardHeader>
            <CardTitle className="text-sm">Prestadores online</CardTitle>
          </CardHeader>
          <CardContent>
            <AdminProvidersMap />
          </CardContent>
        </Card>
        <Card className="card-section">
          <CardHeader>
            <CardTitle className="text-sm">Pedidos aguardando (clientes)</CardTitle>
          </CardHeader>
          <CardContent>
            <AdminClientsMap />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
