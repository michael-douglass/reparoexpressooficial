import { Outlet } from 'react-router-dom';
import { AppShell } from '@/components/layouts/app-shell';

const nav = [
  { to: '/admin', label: 'Dashboard' },
  { to: '/admin/profissoes', label: 'Profissões' },
  { to: '/admin/prestadores', label: 'Prestadores' },
  { to: '/admin/pedidos', label: 'Pedidos' },
];

export function AdminLayout() {
  return (
    <AppShell title="Admin" nav={nav}>
      <Outlet />
    </AppShell>
  );
}
