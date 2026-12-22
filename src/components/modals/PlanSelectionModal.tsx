import { useEffect, useState } from 'react';
import { X, Check } from 'lucide-react';
import { plansApi, type PlanDefinition } from '../../services/plansApi';
import { PillButton } from '../ui/Button';
import { useToast } from '../../context/ToastContext';

interface PlanSelectionModalProps {
  open: boolean;
  onClose: () => void;
  onSelected?: (planId: string) => void;
}

export function PlanSelectionModal({ open, onClose, onSelected }: PlanSelectionModalProps) {
  const { showToast } = useToast();
  const [plans, setPlans] = useState<PlanDefinition[]>([]);
  const [loading, setLoading] = useState(false);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    setError(null);
    plansApi
      .list()
      .then(setPlans)
      .catch(() => setError('Unable to load subscription plans right now.'))
      .finally(() => setLoading(false));
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSelect = async (plan: PlanDefinition) => {
    if (!plan.selectable || submittingId) return;
    setSubmittingId(plan.id);
    setError(null);
    try {
      const result = await plansApi.select(plan.id);
      showToast(result.message, { tone: 'success' });
      onSelected?.(result.plan);
      onClose();
    } catch {
      setError('Could not update your plan selection. Please try again.');
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="plan-modal-title"
    >
      <div className="relative w-full max-w-3xl rounded-[24px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6 shadow-2xl sm:p-8">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close plan selection"
          className="absolute right-5 top-5 rounded-full p-2 text-[var(--text-tertiary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
        >
          <X className="h-5 w-5" />
        </button>

        <h2 id="plan-modal-title" className="font-serif text-[28px] font-normal tracking-tight text-[var(--text-primary)]">
          Choose your MOSAIC plan
        </h2>
        <p className="mt-1.5 text-[14px] text-[var(--text-secondary)]">
          Start immediately on the Free plan. You can revisit plans anytime in account settings.
        </p>

        {error ? (
          <p className="mt-4 rounded-[12px] bg-[var(--color-blush-peach)]/55 px-3.5 py-2.5 text-[13px] text-[var(--color-sienna-brown)]" role="alert">
            {error}
          </p>
        ) : null}

        {loading ? (
          <p className="mt-8 text-center text-[14px] text-[var(--text-secondary)]">Loading plans…</p>
        ) : (
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            {plans.map((plan) => (
              <div
                key={plan.id}
                className="flex flex-col rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-[17px] font-medium text-[var(--text-primary)]">{plan.name}</h3>
                  {plan.paymentsComingSoon ? (
                    <span className="rounded-full bg-[var(--bg-muted)] px-2.5 py-0.5 text-[11px] text-[var(--text-secondary)]">
                      Payments coming soon
                    </span>
                  ) : null}
                </div>
                <p className="mt-2 text-[13px] leading-relaxed text-[var(--text-secondary)]">
                  {plan.tagline}
                </p>
                {plan.priceLabel ? (
                  <p className="mt-3 text-[20px] font-medium text-[var(--text-primary)]">
                    {plan.priceLabel}
                  </p>
                ) : null}
                <ul className="mt-4 flex-1 space-y-2 text-[13px] text-[var(--text-secondary)]">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--text-primary)]" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-5">
                  {plan.selectable ? (
                    <PillButton
                      fullWidth
                      loading={submittingId === plan.id}
                      onClick={() => void handleSelect(plan)}
                    >
                      Continue with Free
                    </PillButton>
                  ) : (
                    <PillButton fullWidth disabled variant="subtle">
                      Payments coming soon
                    </PillButton>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
