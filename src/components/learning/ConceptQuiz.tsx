import { Check, RotateCcw } from 'lucide-react';
import { cn } from '../../utils/cn';
import type { AssessmentQuestion } from '../../types';

interface ConceptQuizProps {
  questions: AssessmentQuestion[];
  answers: Record<string, string>;
  onAnswer: (questionId: string, optionId: string) => void;
  onResetQuestion?: (questionId: string) => void;
}

export function ConceptQuiz({ questions, answers, onAnswer }: ConceptQuizProps) {
  return (
    <div className="space-y-5">
      {questions.map((q, index) => {
        const selectedId = answers[q.id];
        const selectedOption = q.options.find((o) => o.id === selectedId);
        const isCorrect = selectedId === q.correctOptionId;

        return (
          <div
            key={q.id}
            className="rounded-[24px] bg-[var(--bg-card-elevated)] border border-[var(--border-subtle)] p-6"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-[500] uppercase tracking-[0.06em] text-[var(--text-tertiary)]">
                {q.type.replace('-', ' ')} · Check {index + 1}
              </span>
              {selectedId ? (
                <span className="inline-flex items-center gap-1.5 text-[13px] text-[var(--text-secondary)]">
                  {isCorrect ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[var(--text-primary)]" /> Strong check
                    </>
                  ) : (
                    <>
                      <RotateCcw className="h-3.5 w-3.5 text-[var(--color-sienna-brown)]" /> Worth revisiting
                    </>
                  )}
                </span>
              ) : null}
            </div>
            <p className="mt-3 text-[17px] font-[450] leading-snug text-[var(--text-primary)]">
              {q.prompt}
            </p>
            <div className="mt-5 space-y-2.5">
              {q.options.map((option) => {
                const picked = selectedId === option.id;
                const isAnswer = option.id === q.correctOptionId;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => onAnswer(q.id, option.id)}
                    className={cn(
                      'w-full rounded-[16px] border px-4 py-3.5 text-left text-[15px] transition-all cursor-pointer',
                      picked
                        ? isAnswer
                          ? 'border-[var(--text-primary)] bg-[var(--bg-card-neutral)] text-[var(--text-primary)]'
                          : 'border-[var(--color-sienna-brown)] bg-[var(--bg-section-alt)] text-[var(--text-primary)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-card-elevated)] text-[var(--text-primary)] hover:border-[var(--border-strong)]',
                    )}
                  >
                    <span className="block font-[450]">{option.label}</span>
                    {picked ? (
                      <span className="mt-1.5 block text-[14px] leading-relaxed text-[var(--text-secondary)]">
                        {option.rationale}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
            {selectedOption && !isCorrect ? (
              <p className="mt-3 text-[13px] text-[var(--text-secondary)]">
                Tip: select another option above to compare the reasoning.
              </p>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
