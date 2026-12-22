import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { Logo } from '../../components/ui/Logo';
import { PillButton } from '../../components/ui/Button';
import { Input, Textarea } from '../../components/ui/Input';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { cn } from '../../utils/cn';
import type { ExplanationStyle } from '../../types';

const SUGGESTED_TOPICS = [
  'Understanding Web APIs',
  'Intuitive Statistics',
  'Operating Systems',
  'Conversational French',
  'Technical Writing',
  'Economics & Markets',
];

const FAMILIARITY_OPTIONS = [
  { id: 'brand-new', label: 'Brand new', note: 'Start from first principles and plain analogies.' },
  { id: 'light', label: 'Some exposure', note: 'Familiar with the terms, want deeper intuition.' },
  { id: 'comfortable', label: 'Comfortable with basics', note: 'Ready to test edge cases and apply concepts.' },
  { id: 'returning', label: 'Returning after a break', note: 'Revisit core ideas quickly and spot gaps.' },
];

const STYLE_OPTIONS: { id: ExplanationStyle; label: string; note: string }[] = [
  { id: 'intuition-first', label: 'Intuition first', note: 'Analogies and mental models before formal rules.' },
  { id: 'example-led', label: 'Example led', note: 'Start with a concrete case, then zoom out.' },
  { id: 'structured', label: 'Structured & sequential', note: 'Build step by step with crisp definitions.' },
  { id: 'concise', label: 'Concise & direct', note: 'Short explanations and faster movement to practice.' },
];

export function OnboardingPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { createSpaceFromOnboarding } = useWorkspace();
  const { showToast } = useToast();

  const [step, setStep] = useState(0);
  const [topic, setTopic] = useState('');
  const [familiarity, setFamiliarity] = useState(FAMILIARITY_OPTIONS[1].label);
  const [goal, setGoal] = useState('');
  const [style, setStyle] = useState<ExplanationStyle>('intuition-first');
  const [startMode, setStartMode] = useState<'diagnostic' | 'space'>('space');
  const [submitting, setSubmitting] = useState(false);

  const totalSteps = 5;

  const canProceed = step === 0 ? topic.trim().length >= 2 : true;

  const handleFinish = async () => {
    if (!user) {
      showToast('Please sign in to create a Learning Space.', { tone: 'error' });
      navigate('/login', { replace: true });
      return;
    }
    setSubmitting(true);
    try {
      const created = await createSpaceFromOnboarding({
        topic: topic.trim() || 'Systems Thinking',
        familiarity,
        goal:
          goal.trim() ||
          `Develop practical confidence and independent reasoning in ${topic.trim() || 'this subject'}.`,
        explanationStyle: style,
        startMode,
      });
      showToast('Learning Space created', {
        description: `Opening ${created.title} (${startMode === 'diagnostic' ? 'Assessment view' : 'Overview'}).`,
        tone: 'success',
      });
      navigate(
        startMode === 'diagnostic'
          ? `/app/learning-spaces/${created.id}?tab=assessment`
          : `/app/learning-spaces/${created.id}`,
        { replace: true },
      );
    } catch (err) {
      showToast('Could not create Learning Space', {
        description: err instanceof Error ? err.message : 'Please try again.',
        tone: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col">
      <header className="px-6 py-5 sm:px-10">
        <div className="mx-auto flex max-w-[960px] items-center justify-between">
          <Link to="/" aria-label="MOSAIC home">
            <Logo size="sm" />
          </Link>
          <span className="text-[13px] text-[var(--text-tertiary)]">
            Step {step + 1} of {totalSteps}
          </span>
        </div>
        <div className="mx-auto mt-4 h-[2px] max-w-[960px] bg-[var(--border-subtle)] overflow-hidden rounded-full">
          <div
            className="h-full bg-[var(--text-primary)] transition-all duration-300"
            style={{ width: `${((step + 1) / totalSteps) * 100}%` }}
          />
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-5 py-10">
        <div className="w-full max-w-[640px] animate-page-in" key={step}>
          {step === 0 && (
            <>
              <h1 className="font-serif text-[36px] sm:text-[48px] font-normal leading-[1.14] tracking-[-0.015em]">
                What would you like to learn or become better at?
              </h1>
              <p className="mt-4 text-[16px] text-[var(--text-secondary)]">
                MOSAIC adapts to any subject, skill, or inquiry — not just technical coursework.
              </p>
              <div className="mt-8">
                <Input
                  id="ob-topic"
                  label="Topic or focus area"
                  placeholder="e.g., Probability, Web APIs, Essay structure, Conversational Japanese"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                />
                <div className="mt-4 flex flex-wrap gap-2">
                  {SUGGESTED_TOPICS.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setTopic(item)}
                      className={cn(
                        'rounded-full px-3.5 py-1.5 text-[13px] transition-colors cursor-pointer',
                        topic === item
                          ? 'bg-[var(--bg-inverse)] text-[var(--text-inverse)]'
                          : 'bg-[var(--bg-card-neutral)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                      )}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <h1 className="font-serif text-[36px] sm:text-[48px] font-normal leading-[1.14] tracking-[-0.015em]">
                What is your current familiarity?
              </h1>
              <p className="mt-4 text-[16px] text-[var(--text-secondary)]">
                This calibrates the starting point of your Learning Map without locking you in.
              </p>
              <div className="mt-8 grid gap-3 sm:grid-cols-2">
                {FAMILIARITY_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setFamiliarity(opt.label)}
                    className={cn(
                      'rounded-[20px] border p-5 text-left transition-all cursor-pointer',
                      familiarity === opt.label
                        ? 'border-[var(--text-primary)] bg-[var(--bg-card-neutral)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-card-elevated)] hover:border-[var(--border-strong)]',
                    )}
                  >
                    <p className="text-[16px] font-[480] text-[var(--text-primary)]">{opt.label}</p>
                    <p className="mt-1.5 text-[14px] leading-relaxed text-[var(--text-secondary)]">
                      {opt.note}
                    </p>
                  </button>
                ))}
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <h1 className="font-serif text-[36px] sm:text-[48px] font-normal leading-[1.14] tracking-[-0.015em]">
                What would you like to achieve?
              </h1>
              <p className="mt-4 text-[16px] text-[var(--text-secondary)]">
                A concrete goal helps MOSAIC distinguish useful practice from busywork.
              </p>
              <div className="mt-8">
                <Textarea
                  id="ob-goal"
                  label="Your goal (optional)"
                  placeholder="For example: Read real documentation confidently, spot misleading statistics, or hold a polite everyday conversation."
                  value={goal}
                  onChange={(e) => setGoal(e.target.value)}
                />
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <h1 className="font-serif text-[36px] sm:text-[48px] font-normal leading-[1.14] tracking-[-0.015em]">
                How do you prefer explanations?
              </h1>
              <p className="mt-4 text-[16px] text-[var(--text-secondary)]">
                You can adjust this anytime inside Settings or per Learning Space.
              </p>
              <div className="mt-8 grid gap-3 sm:grid-cols-2">
                {STYLE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setStyle(opt.id)}
                    className={cn(
                      'rounded-[20px] border p-5 text-left transition-all cursor-pointer',
                      style === opt.id
                        ? 'border-[var(--text-primary)] bg-[var(--bg-card-neutral)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-card-elevated)] hover:border-[var(--border-strong)]',
                    )}
                  >
                    <p className="text-[16px] font-[480] text-[var(--text-primary)]">{opt.label}</p>
                    <p className="mt-1.5 text-[14px] leading-relaxed text-[var(--text-secondary)]">
                      {opt.note}
                    </p>
                  </button>
                ))}
              </div>
            </>
          )}

          {step === 4 && (
            <>
              <h1 className="font-serif text-[36px] sm:text-[48px] font-normal leading-[1.14] tracking-[-0.015em]">
                How would you like to begin?
              </h1>
              <p className="mt-4 text-[16px] text-[var(--text-secondary)]">
                Your Learning Space for <span className="text-[var(--text-primary)] font-[480]">{topic || 'your topic'}</span> is ready to open.
              </p>
              <div className="mt-8 grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setStartMode('space')}
                  className={cn(
                    'rounded-[20px] border p-5 text-left transition-all cursor-pointer',
                    startMode === 'space'
                      ? 'border-[var(--text-primary)] bg-[var(--bg-card-neutral)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-card-elevated)] hover:border-[var(--border-strong)]',
                  )}
                >
                  <p className="text-[16px] font-[480]">Create first Learning Space</p>
                  <p className="mt-1.5 text-[14px] text-[var(--text-secondary)]">
                    Open the overview map and start exploring right away.
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setStartMode('diagnostic')}
                  className={cn(
                    'rounded-[20px] border p-5 text-left transition-all cursor-pointer',
                    startMode === 'diagnostic'
                      ? 'border-[var(--text-primary)] bg-[var(--bg-card-neutral)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-card-elevated)] hover:border-[var(--border-strong)]',
                  )}
                >
                  <p className="text-[16px] font-[480]">Begin a short diagnostic</p>
                  <p className="mt-1.5 text-[14px] text-[var(--text-secondary)]">
                    Check what feels solid before diving into new concepts.
                  </p>
                </button>
              </div>
            </>
          )}

          {/* Controls */}
          <div className="mt-10 flex items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-6">
            <PillButton
              variant="ghost"
              size="md"
              onClick={() => (step === 0 ? navigate('/app') : setStep((s) => s - 1))}
            >
              <ArrowLeft className="h-4 w-4" />
              {step === 0 ? 'Skip to workspace' : 'Back'}
            </PillButton>

            {step < totalSteps - 1 ? (
              <PillButton
                size="md"
                disabled={!canProceed}
                onClick={() => setStep((s) => s + 1)}
              >
                Continue
                <ArrowRight className="h-4 w-4" />
              </PillButton>
            ) : (
              <PillButton size="md" loading={submitting} onClick={() => void handleFinish()}>
                <Check className="h-4 w-4" />
                Open Learning Space
              </PillButton>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
