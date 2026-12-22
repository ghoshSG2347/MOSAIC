import { Loader2 } from 'lucide-react';

export function LoadingState({ label = 'Loading your environment…' }: { label?: string }) {
  return (
    <div className="flex min-h-[240px] flex-col items-center justify-center gap-3 py-16 text-center">
      <Loader2 className="h-5 w-5 animate-spin text-[var(--text-secondary)]" aria-hidden="true" />
      <p className="text-[14px] text-[var(--text-secondary)]">{label}</p>
    </div>
  );
}
