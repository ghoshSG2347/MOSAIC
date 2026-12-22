import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { cn } from '../../utils/cn';

type ButtonVariant = 'filled' | 'ghost' | 'subtle' | 'inverse' | 'inverse-ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

const variantStyles: Record<ButtonVariant, string> = {
  filled:
    'bg-[var(--bg-inverse)] text-[var(--text-inverse)] border border-transparent hover:opacity-90 active:scale-[0.98]',
  ghost:
    'bg-transparent text-[var(--text-primary)] border border-[var(--text-primary)] hover:bg-[var(--bg-hover)] active:scale-[0.98]',
  subtle:
    'bg-[var(--bg-card-neutral)] text-[var(--text-primary)] border border-transparent hover:bg-[var(--bg-active)] active:scale-[0.98]',
  inverse:
    'bg-white text-[#17191c] border border-transparent hover:bg-[#f2f2f3] active:scale-[0.98]',
  'inverse-ghost':
    'bg-transparent text-white border border-white/40 hover:border-white/80 hover:bg-white/10 active:scale-[0.98]',
  danger:
    'bg-[var(--color-blush-peach)] text-[var(--color-sienna-brown)] border border-transparent hover:brightness-[0.97] active:scale-[0.98]',
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: 'h-9 px-4 text-[14px]',
  md: 'h-11 px-5 text-[15px]',
  lg: 'h-12 px-6 text-[16px]',
};

export interface PillButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
}

export const PillButton = forwardRef<HTMLButtonElement, PillButtonProps>(
  (
    {
      variant = 'filled',
      size = 'md',
      loading = false,
      fullWidth = false,
      className,
      disabled,
      children,
      ...props
    },
    ref,
  ) => (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-full font-[450] whitespace-nowrap transition-all duration-180 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed disabled:active:scale-100',
        variantStyles[variant],
        sizeStyles[size],
        fullWidth && 'w-full',
        className,
      )}
      {...props}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
      {children}
    </button>
  ),
);
PillButton.displayName = 'PillButton';

interface PillLinkProps extends LinkProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
}

export function PillLink({
  variant = 'filled',
  size = 'md',
  fullWidth = false,
  className,
  children,
  ...props
}: PillLinkProps) {
  return (
    <Link
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-full font-[450] whitespace-nowrap transition-all duration-180',
        variantStyles[variant],
        sizeStyles[size],
        fullWidth && 'w-full',
        className,
      )}
      {...props}
    >
      {children}
    </Link>
  );
}

interface TextArrowLinkProps {
  to?: string;
  href?: string;
  onClick?: () => void;
  children: ReactNode;
  className?: string;
  inverted?: boolean;
}

export function TextArrowLink({
  to,
  href,
  onClick,
  children,
  className,
  inverted = false,
}: TextArrowLinkProps) {
  const inner = (
    <>
      <span className="link-arrow-label">{children}</span>
      <span className="link-arrow-glyph" aria-hidden="true">
        →
      </span>
    </>
  );

  const classes = cn(
    'link-arrow cursor-pointer',
    inverted && 'text-white hover:text-white/90',
    className,
  );

  if (to) {
    return (
      <Link to={to} className={classes}>
        {inner}
      </Link>
    );
  }
  if (href) {
    return (
      <a href={href} className={classes}>
        {inner}
      </a>
    );
  }
  return (
    <button type="button" onClick={onClick} className={classes}>
      {inner}
    </button>
  );
}
