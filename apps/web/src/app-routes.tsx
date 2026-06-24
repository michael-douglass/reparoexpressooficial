import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '@/features/auth/auth-context';
import { RoleGuard, GuestGuard } from '@/features/auth/role-guard';
import { AdminLayout } from '@/components/layouts/admin-layout';
import { ClientLayout } from '@/components/layouts/client-layout';
import { ProviderLayout } from '@/components/layouts/provider-layout';
import { SplashPage } from '@/pages/splash-page';
import { LoginPage } from '@/pages/login-page';
import { RegisterPage } from '@/pages/register-page';
import { AdminDashboardPage } from '@/pages/admin/admin-dashboard-page';
import { AdminProfessionsPage } from '@/pages/admin/admin-professions-page';
import { AdminOrdersPage } from '@/pages/admin/admin-orders-page';
import { AdminRegistrationsPage } from '@/pages/admin/admin-registrations-page';
import { AdminServiceAreasPage } from '@/pages/admin/admin-service-areas-page';
import { ClientHomePage } from '@/pages/client/client-home-page';
import { ClientCatalogPage } from '@/pages/client/client-catalog-page';
import { ClientSearchPage } from '@/pages/client/client-search-page';
import { ClientRequestPage } from '@/pages/client/client-request-page';
import { ClientOrdersPage } from '@/pages/client/client-orders-page';
import { ClientOrderDetailPage } from '@/pages/client/client-order-detail-page';
import { ClientProfilePage } from '@/pages/client/client-profile-page';
import { ProviderDashboardPage } from '@/pages/provider/provider-dashboard-page';
import { ProviderProfilePage } from '@/pages/provider/provider-profile-page';
import { ProviderOrdersPage } from '@/pages/provider/provider-orders-page';
import { ProviderOrderDetailPage } from '@/pages/provider/provider-order-detail-page';

export function AppRoutes() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/" element={<SplashPage />} />
        <Route element={<GuestGuard />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/registro" element={<RegisterPage />} />
        </Route>

        <Route element={<RoleGuard allowed={['admin']} />}>
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminDashboardPage />} />
            <Route path="cadastros" element={<AdminRegistrationsPage />} />
            <Route path="profissoes" element={<AdminProfessionsPage />} />
            <Route path="areas" element={<AdminServiceAreasPage />} />
            <Route path="pedidos" element={<AdminOrdersPage />} />
          </Route>
        </Route>

        <Route element={<RoleGuard allowed={['client']} />}>
          <Route path="/cliente" element={<ClientLayout />}>
            <Route index element={<ClientHomePage />} />
            <Route path="catalogo/:groupSlug" element={<ClientCatalogPage />} />
            <Route path="busca" element={<ClientSearchPage />} />
            <Route path="solicitar" element={<ClientRequestPage />} />
            <Route path="pedidos" element={<ClientOrdersPage />} />
            <Route path="pedidos/:id" element={<ClientOrderDetailPage />} />
            <Route path="perfil" element={<ClientProfilePage />} />
          </Route>
        </Route>

        <Route element={<RoleGuard allowed={['provider']} />}>
          <Route path="/prestador" element={<ProviderLayout />}>
            <Route index element={<ProviderDashboardPage />} />
            <Route path="perfil" element={<ProviderProfilePage />} />
            <Route path="pedidos" element={<ProviderOrdersPage />} />
            <Route path="pedidos/:id" element={<ProviderOrderDetailPage />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  );
}
