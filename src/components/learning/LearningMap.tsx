import { cn } from '../../utils/cn';
import type { ConceptNode, ConceptStatus } from '../../types';
import { ConceptStatusLabel } from '../ui/Badge';

interface LearningMapProps {
  concepts: ConceptNode[];
  selectedId: string;
  onSelect: (concept: ConceptNode) => void;
  compact?: boolean;
  dark?: boolean;
  className?: string;
}

const statusNodeStyle: Record<ConceptStatus, string> = {
  'not-started': 'border-dashed border-[var(--border-strong)] bg-[var(--bg-card-elevated)] text-[var(--text-secondary)]',
  ready: 'border border-[var(--text-primary)] bg-[var(--bg-card-elevated)] text-[var(--text-primary)]',
  'in-progress': 'border-[1.5px] border-[var(--text-primary)] bg-[var(--bg-card-elevated)] text-[var(--text-primary)]',
  understood: 'border border-[var(--text-primary)] bg-[var(--bg-card-neutral)] text-[var(--text-primary)]',
  'needs-practice': 'border-[1.5px] border-[var(--color-sienna-brown)] bg-[var(--bg-card-elevated)] text-[var(--text-primary)]',
  completed: 'border border-[var(--bg-inverse)] bg-[var(--bg-inverse)] text-[var(--text-inverse)]',
};

const statusNodeDot: Record<ConceptStatus, string> = {
  'not-started': 'border border-[var(--border-strong)] bg-transparent',
  ready: 'border-[1.5px] border-[var(--text-primary)] bg-transparent',
  'in-progress': 'border-[1.5px] border-[var(--text-primary)] bg-[var(--text-primary)]/35',
  understood: 'bg-[var(--text-primary)]',
  'needs-practice': 'bg-[var(--color-sienna-brown)]',
  completed: 'bg-current',
};

export function LearningMap({
  concepts,
  selectedId,
  onSelect,
  compact = false,
  dark = false,
  className,
}: LearningMapProps) {
  const byId = new Map(concepts.map((c) => [c.id, c]));

  return (
    <div
      className={cn(
        'relative w-full overflow-x-auto no-scrollbar rounded-[24px]',
        dark
          ? 'bg-white/[0.04] border border-white/10'
          : 'bg-[var(--bg-section-alt)] border border-[var(--border-subtle)]',
        className,
      )}
    >
      <div
        className={cn(
          'relative w-full min-w-[600px]',
          compact ? 'h-[260px]' : 'h-[340px] sm:h-[380px]',
        )}
      >
        {/* Subtle hairline connection edges */}
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {concepts.map((node) =>
            node.connections.map((targetId) => {
              const target = byId.get(targetId);
              if (!target) return null;
              const isHighlighted =
                node.id === selectedId || target.id === selectedId;
              const isSuggested = Boolean(node.isSuggestedNext || target.isSuggestedNext);
              const mx = (node.x + target.x) / 2;
              const d = `M ${node.x} ${node.y} C ${mx} ${node.y}, ${mx} ${target.y}, ${target.x} ${target.y}`;
              return (
                <path
                  key={`${node.id}-${targetId}`}
                  d={d}
                  fill="none"
                  stroke={
                    dark
                      ? isHighlighted
                        ? 'rgba(255,255,255,0.68)'
                        : 'rgba(255,255,255,0.2)'
                      : isHighlighted
                        ? '#17191c'
                        : isSuggested
                          ? '#777b86'
                          : '#d4d5d9'
                  }
                  strokeWidth={isHighlighted ? 0.48 : 0.34}
                  strokeDasharray={target.status === 'not-started' ? '1.3 1.3' : undefined}
                />
              );
            }),
          )}
        </svg>

        {/* Positioned concept nodes */}
        {concepts.map((node) => {
          const isSelected = node.id === selectedId;
          return (
            <button
              key={node.id}
              type="button"
              onClick={() => onSelect(node)}
              aria-pressed={isSelected}
              style={{
                left: `${node.x}%`,
                top: `${node.y}%`,
                transform: 'translate(-50%, -50%)',
                boxShadow: isSelected ? 'var(--shadow-popover)' : undefined,
              }}
              className={cn(
                'group absolute flex flex-col items-start rounded-[16px] px-3.5 py-2.5 text-left transition-all duration-200 cursor-pointer max-w-[152px] sm:max-w-[168px]',
                statusNodeStyle[node.status],
                isSelected && 'scale-[1.03] z-20 ring-2 ring-[var(--text-primary)]/15',
                !isSelected && 'hover:scale-[1.02] z-10',
              )}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="flex items-center gap-1.5">
                  <span
                    className={cn('h-2 w-2 rounded-full shrink-0', statusNodeDot[node.status])}
                    aria-hidden="true"
                  />
                  <span
                    className={cn(
                      'text-[11px] font-[450] tracking-[0.02em]',
                      node.status === 'completed'
                        ? 'text-white/75'
                        : 'text-[var(--text-tertiary)]',
                    )}
                  >
                    {node.estimatedStage}
                  </span>
                </span>
                {node.isSuggestedNext ? (
                  <span
                    className={cn(
                      'text-[10px] font-[500] uppercase tracking-[0.04em]',
                      node.status === 'completed' ? 'text-white/80' : 'text-[var(--text-primary)]',
                    )}
                  >
                    Next
                  </span>
                ) : null}
              </div>
              <span className="mt-1 text-[13px] font-[480] leading-snug">
                {node.shortLabel}
              </span>
            </button>
          );
        })}
      </div>

      {/* Quiet inline legend */}
      {!compact ? (
        <div
          className={cn(
            'flex flex-wrap items-center gap-x-5 gap-y-2 border-t px-5 py-3.5',
            dark ? 'border-white/10' : 'border-[var(--border-subtle)]',
          )}
        >
          {(
            [
              'completed',
              'understood',
              'in-progress',
              'needs-practice',
              'ready',
              'not-started',
            ] as ConceptStatus[]
          ).map((status) => (
            <ConceptStatusLabel key={status} status={status} />
          ))}
        </div>
      ) : null}
    </div>
  );
}
