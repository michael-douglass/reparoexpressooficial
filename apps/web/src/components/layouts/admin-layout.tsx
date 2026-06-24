import { Outlet } from 'react-router-dom';
import { AppShell } from '@/components/layouts/app-shell';
import { usePendingProviderApprovalsCount } from '@/features/admin/use-pending-provider-approvals';

export function AdminLayout() {
  const { count: pendingApprovalsCount } = usePendingProviderApprovalsCount();

  const nav = [
    { to: '/admin', label: 'Dashboard' },
    { to: '/admin/cadastros', label: 'Controle de cadastros', badge: pendingApprovalsCount },
    { to: '/admin/profissoes', label: 'Profissões' },
    { to: '/admin/areas', label: 'Áreas de atuação' },
    { to: '/admin/pedidos', label: 'Pedidos' },
  ];

  return (
    <AppShell title="Admin" nav={nav}>
      <Outlet />
    </AppShell>
  );
}
