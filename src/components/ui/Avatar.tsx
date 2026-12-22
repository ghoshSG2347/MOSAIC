import { cn } from '../../utils/cn';

interface AvatarProps {
  name: string;
  size?: 'sm' | 'md' | 'lg';
  tone?: 'mist' | 'ink' | 'peach';
  className?: string;
}

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'M';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function Avatar({ name, size = 'md', tone = 'mist', className }: AvatarProps) {
  const sizeClass =
    size === 'sm' ? 'h-8 w-8 text-[12px]' : size === 'lg' ? 'h-14 w-14 text-[18px]' : 'h-10 w-10 text-[13px]';
  const toneClass =
    tone === 'ink'
      ? 'bg-[var(--bg-inverse)] text-[var(--text-inverse)]'
      : tone === 'peach'
        ? 'bg-[var(--color-blush-peach)] text-[var(--color-sienna-brown)]'
        : 'bg-[var(--bg-card-neutral)] text-[var(--text-primary)]';

  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full font-[500] tracking-[0.02em] select-none',
        sizeClass,
        toneClass,
        className,
      )}
      aria-hidden="true"
    >
      {getInitials(name)}
    </span>
  );
}
