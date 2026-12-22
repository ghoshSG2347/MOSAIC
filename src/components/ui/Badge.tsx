import type { ReactNode } from 'react';
import { cn } from '../../utils/cn';
import type { ConceptStatus } from '../../types';

/** Typographic ghost tag — zero fill, zero border (Steep category tag). */
export function GhostTag({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={cn('text-[13px] font-[430] text-[var(--text-tertiary)]', className)}>
      {children}
    </span>
  );
}

const conceptLabelMap: Record<ConceptStatus, string> = {
  'not-started': 'Not started',
  ready: 'Ready to explore',
  'in-progress': 'In progress',
  understood: 'Understood',
  'needs-practice': 'Needs practice',
  completed: 'Completed',
};

export function ConceptStatusLabel({ status }: { status: ConceptStatus }) {
  const dotStyle: Record<ConceptStatus, string> = {
    'not-started': 'border border-[var(--border-strong)] bg-transparent',
    ready: 'border-[1.5px] border-[var(--text-primary)] bg-transparent',
    'in-progress': 'border-[1.5px] border-[var(--text-primary)] bg-[var(--text-primary)]/30',
    understood: 'bg-[var(--text-primary)]',
    'needs-practice': 'bg-[var(--color-sienna-brown)]',
    completed: 'bg-[var(--text-primary)] ring-2 ring-[var(--border-subtle)]',
  };

  return (
    <span className="inline-flex items-center gap-2 text-[13px] font-[430] text-[var(--text-secondary)]">
      <span className={cn('h-2 w-2 rounded-full shrink-0', dotStyle[status])} aria-hidden="true" />
      <span>{conceptLabelMap[status]}</span>
    </span>
  );
}

export function getConceptStatusText(status: ConceptStatus) {
  return conceptLabelMap[status];
}
