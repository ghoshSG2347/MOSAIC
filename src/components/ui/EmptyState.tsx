import type { ReactNode } from 'react';
import { NeutralCard } from './Card';

interface EmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
  secondaryAction?: ReactNode;
  icon?: ReactNode;
}

export function EmptyState({ title, description, action, secondaryAction, icon }: EmptyStateProps) {
  return (
    <NeutralCard
      padding="lg"
      className="flex flex-col items-center justify-center text-center py-14 sm:py-16"
    >
      {icon ? (
        <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--bg-card-elevated)] text-[var(--text-primary)]">
          {icon}
        </div>
      ) : null}
      <h3 className="font-serif text-[28px] font-normal leading-tight tracking-[-0.015em] text-[var(--text-primary)]">
        {title}
      </h3>
      <p className="mt-3 max-w-md text-[15px] leading-relaxed text-[var(--text-secondary)]">
        {description}
      </p>
      {(action || secondaryAction) && (
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          {action}
          {secondaryAction}
        </div>
      )}
    </NeutralCard>
  );
}
