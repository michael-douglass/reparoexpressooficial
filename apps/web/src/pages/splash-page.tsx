import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth, getRoleHomePath } from '@/features/auth/auth-context';
import { BrandTitleLogo } from '@/components/ui/brand-title-logo';

export function SplashPage() {
  const { profile, isLoading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (isLoading) return;
    if (profile) navigate(getRoleHomePath(profile.role), { replace: true });
    else navigate('/login', { replace: true });
  }, [profile, isLoading, navigate]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center circuit-bg">
      <BrandTitleLogo size="lg" />
      <div className="mt-6 h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
    </div>
  );
}
