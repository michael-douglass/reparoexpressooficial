import { Navigate, Outlet } from 'react-router-dom';
import { useAuth, getRoleHomePath } from '@/features/auth/auth-context';
import type { AppRole } from '@reparo/shared';

interface RoleGuardProps {
  allowed: AppRole[];
}

export function RoleGuard({ allowed }: RoleGuardProps) {
  const { profile, isLoading, session } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!session) return <Navigate to="/login" replace />;
  if (!profile || !allowed.includes(profile.role)) {
    return <Navigate to={profile ? getRoleHomePath(profile.role) : '/login'} replace />;
  }

  return <Outlet />;
}

export function GuestGuard() {
  const { session, profile, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (session && profile) return <Navigate to={getRoleHomePath(profile.role)} replace />;
  return <Outlet />;
}
