import { Outlet } from 'react-router-dom';
import { AppShell } from '@/components/layouts/app-shell';

const nav = [
  { to: '/cliente', label: 'Início' },
  { to: '/cliente/pedidos', label: 'Meus pedidos' },
  { to: '/cliente/perfil', label: 'Perfil' },
];

export function ClientLayout() {
  return (
    <AppShell title="Cliente" nav={nav}>
      <Outlet />
    </AppShell>
  );
}
