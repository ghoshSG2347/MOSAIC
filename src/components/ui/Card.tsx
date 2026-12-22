import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../../utils/cn';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

const padMap = {
  none: '',
  sm: 'p-4',
  md: 'p-5 md:p-6',
  lg: 'p-7 md:p-10',
};

/** Flat Mist Gray card — 24px radius, zero shadow, zero border. */
export function NeutralCard({ children, padding = 'md', className, ...props }: CardProps) {
  return (
    <div
      className={cn(
        'rounded-[24px] bg-[var(--bg-card-neutral)]',
        padMap[padding],
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

/** Flat white surface card with whisper hairline for nested workspace layouts. */
export function SurfaceCard({ children, padding = 'md', className, ...props }: CardProps) {
  return (
    <div
      className={cn(
        'rounded-[24px] bg-[var(--bg-card-elevated)] border border-[var(--border-subtle)]',
        padMap[padding],
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

/** Rare editorial Blush Peach accent card — Sienna Brown ink, max once per page. */
export function PeachCard({ children, padding = 'lg', className, ...props }: CardProps) {
  return (
    <div
      className={cn(
        'rounded-[24px] bg-[var(--color-blush-peach)] text-[var(--color-sienna-brown)]',
        padMap[padding],
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

/** Floating product preview artifact — 20px radius, subtle 10% shadow only. */
export function ArtifactCard({
  children,
  padding = 'sm',
  interactive = false,
  className,
  ...props
}: CardProps & { interactive?: boolean }) {
  return (
    <div
      className={cn(
        'artifact-surface',
        interactive && 'artifact-surface-interactive',
        padding === 'sm' ? 'p-4' : padding === 'md' ? 'p-5' : padding === 'lg' ? 'p-7' : '',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}
