import { cn } from '../../utils/cn';

interface LogoProps {
  size?: 'sm' | 'md';
  inverted?: boolean;
  className?: string;
}

/**
 * Minimal geometric 4-tile mark echoing interconnected concepts inside a Learning Space.
 */
export function Logo({ size = 'md', inverted = false, className }: LogoProps) {
  const tileSize = size === 'sm' ? 'h-[18px] w-[18px]' : 'h-[22px] w-[22px]';
  const fill = inverted ? '#ffffff' : 'currentColor';
  return (
    <span className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <svg
        className={tileSize}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <rect x="2" y="2" width="9" height="9" rx="2.5" fill={fill} />
        <rect x="13" y="2" width="9" height="9" rx="2.5" fill={fill} fillOpacity="0.28" />
        <rect x="2" y="13" width="9" height="9" rx="2.5" fill={fill} fillOpacity="0.58" />
        <rect
          x="13"
          y="13"
          width="9"
          height="9"
          rx="2.5"
          fill="#fbe1d1"
          fillOpacity={inverted ? '0.95' : '1'}
        />
      </svg>
      <span
        className={cn(
          'font-sans font-[500] tracking-[0.06em] uppercase',
          size === 'sm' ? 'text-[13px]' : 'text-[14px]',
          inverted ? 'text-white' : 'text-[var(--text-primary)]',
        )}
      >
        Mosaic
      </span>
    </span>
  );
}
