import { brandAssets } from '@/lib/brandAssets';
import { cn } from '@/lib/utils';

interface BrandTitleLogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

const sizes = { sm: 'h-12', md: 'h-20', lg: 'h-28' };

export function BrandTitleLogo({ className, size = 'md' }: BrandTitleLogoProps) {
  return (
    <div className={cn('relative flex items-center justify-center', className)}>
      <div className="absolute inset-0 bg-amber-500/20 blur-2xl rounded-full scale-75" aria-hidden />
      <img
        src={brandAssets.logoTitle}
        alt="Reparo Expresso"
        className={cn('relative object-contain drop-shadow-lg', sizes[size])}
      />
    </div>
  );
}

export function BrandShieldLogo({ className }: { className?: string }) {
  return (
    <img
      src={brandAssets.logoShield}
      alt="RE"
      className={cn('h-8 w-8 object-contain', className)}
    />
  );
}
