import { Outlet } from 'react-router-dom';
import { AppShell } from '@/components/layouts/app-shell';

const nav = [
  { to: '/prestador', label: 'Dashboard' },
  { to: '/prestador/perfil', label: 'Perfil' },
  { to: '/prestador/pedidos', label: 'Pedidos' },
];

export function ProviderLayout() {
  return (
    <AppShell title="Prestador" nav={nav}>
      <Outlet />
    </AppShell>
  );
}
