import { Info } from 'lucide-react';

export function DemoBanner({ message }: { message?: string }) {
  return (
    <div className="flex items-start gap-2.5 rounded-[16px] bg-[var(--bg-section-alt)] border border-[var(--border-subtle)] px-4 py-2.5 text-[13px] leading-snug text-[var(--text-secondary)]">
      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--text-tertiary)]" aria-hidden="true" />
      <span>
        {message ||
          'Demo workspace preview — sample learning data is stored in memory for this session. Connect FastAPI + Neon PostgreSQL via VITE_API_BASE_URL for real authentication and persistence.'}
      </span>
    </div>
  );
}
