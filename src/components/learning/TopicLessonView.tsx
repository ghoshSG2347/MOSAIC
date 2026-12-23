import { useEffect, useState } from 'react';
import { Lightbulb, Sparkles, RefreshCw, Check, AlertCircle, BookOpen, Eye, Wrench, Brain } from 'lucide-react';
import { PillButton } from '../ui/Button';
import { GhostTag } from '../ui/Badge';
import { NeutralCard, SurfaceCard } from '../ui/Card';
import { cn } from '../../utils/cn';
import type { TopicLesson } from '../../types';

interface TopicLessonViewProps {
  lesson: TopicLesson | null;
  loading: boolean;
  sourceType?: string;
  qualityChecks?: string[];
  updatedAt?: string;
  onGenerate: (regenerate?: boolean) => void;
  onJumpToExperiment?: () => void;
  hasInteractiveLab?: boolean;
}

export function TopicLessonView({
  lesson,
  loading,
  sourceType,
  qualityChecks = [],
  updatedAt,
  onGenerate,
  onJumpToExperiment,
  hasInteractiveLab,
}: TopicLessonViewProps) {
  const [kcAnswers, setKcAnswers] = useState<Record<string, string>>({});
  const [shownHints, setShownHints] = useState<Record<number, number>>({});

  useEffect(() => {
    setKcAnswers({});
    setShownHints({});
  }, [lesson?.topic_id]);

  if (loading) {
    return (
      <SurfaceCard padding="lg" className="text-center py-14 space-y-3">
        <Sparkles className="h-5 w-5 mx-auto text-[var(--text-tertiary)] animate-pulse" />
        <p className="font-serif text-[22px] text-[var(--text-primary)]">
          Preparing your topic-specific lesson…
        </p>
        <p className="text-[14px] text-[var(--text-secondary)] max-w-md mx-auto">
          Structuring explanations, examples, edge cases, and practice matched to this subject and language.
        </p>
      </SurfaceCard>
    );
  }

  if (!lesson) {
    return (
      <NeutralCard padding="lg" className="text-center py-12 space-y-4">
        <GhostTag>On-demand detailed lesson</GhostTag>
        <p className="font-serif text-[26px] text-[var(--text-primary)]">
          Ready to study this topic deeply?
        </p>
        <p className="text-[14px] text-[var(--text-secondary)] max-w-lg mx-auto">
          Generate a complete, subject-adapted lesson with explanations, terminology, worked examples,
          implementation code or derivations, common misconceptions, and knowledge checks. It will be
          saved to your account in Neon so you can revisit it instantly.
        </p>
        <div className="pt-2">
          <PillButton onClick={() => onGenerate(false)}>
            <Sparkles className="h-4 w-4" />
            Generate detailed lesson
          </PillButton>
        </div>
      </NeutralCard>
    );
  }

  return (
    <div className="space-y-6">
      {/* Meta & Source transparency */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <GhostTag>
            {sourceType === 'curated-plus-ai'
              ? 'Blueprint objective + AI lesson'
              : 'AI-generated lesson'}
          </GhostTag>
          {updatedAt ? (
            <span className="text-[12px] text-[var(--text-tertiary)]">Saved {updatedAt}</span>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          {hasInteractiveLab && onJumpToExperiment ? (
            <PillButton variant="ghost" size="sm" onClick={onJumpToExperiment}>
              Open interactive lab
            </PillButton>
          ) : null}
          <button
            type="button"
            onClick={() => onGenerate(true)}
            className="inline-flex items-center gap-1.5 text-[12px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Regenerate
          </button>
        </div>
      </div>

      {qualityChecks.length > 0 ? (
        <div className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-section-alt)] px-4 py-3 text-[13px] text-[var(--text-secondary)] flex items-start gap-2.5">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0 text-[var(--color-sienna-brown)]" />
          <div>
            <span className="font-[500] text-[var(--text-primary)]">Quality notes: </span>
            {qualityChecks.join(' · ')}
          </div>
        </div>
      ) : null}

      <nav aria-label="Ways to work with this lesson" className="mosaic-lesson-path">
        <span className="mosaic-lesson-path-label">Choose a way in</span>
        <div className="flex flex-wrap gap-2">
          <a href="#lesson-explanation" className="mosaic-lesson-mode"><BookOpen size={14}/> Explain</a>
          {lesson.visual_representation ? <a href="#lesson-visual" className="mosaic-lesson-mode"><Eye size={14}/> Visualise</a> : null}
          {lesson.worked_examples.length ? <a href="#lesson-examples" className="mosaic-lesson-mode"><Wrench size={14}/> Demonstrate</a> : null}
          {lesson.knowledge_checks.length ? <a href="#lesson-check" className="mosaic-lesson-mode"><Brain size={14}/> Challenge</a> : null}
        </div>
        <p>These paths use the material already available in this saved lesson.</p>
      </nav>

      {/* Intuitive intro & explanation */}
      <section id="lesson-explanation" className="scroll-mt-24">
      {lesson.intuitive_intro ? (
        <div className="rounded-[18px] bg-[var(--bg-card-neutral)] p-5">
          <p className="text-[12px] font-[500] uppercase tracking-[0.06em] text-[var(--text-tertiary)]">
            Intuition
          </p>
          <p className="mt-2 text-[16px] leading-[1.65] text-[var(--text-primary)]">
            {lesson.intuitive_intro}
          </p>
        </div>
      ) : null}

      {lesson.detailed_explanation.map((sec, idx) => (
        <div key={idx} className="space-y-2">
          <h3 className="font-serif text-[23px] font-normal text-[var(--text-primary)]">
            {sec.heading}
          </h3>
          <p className="whitespace-pre-line text-[15px] leading-[1.7] text-[var(--text-primary)]">
            {sec.body}
          </p>
        </div>
      ))}

      {lesson.how_and_why ? (
        <div className="rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-section-alt)] p-5 space-y-2">
          <p className="text-[12px] font-[500] uppercase tracking-[0.06em] text-[var(--text-tertiary)]">
            How & why it works
          </p>
          <p className="whitespace-pre-line text-[15px] leading-[1.65] text-[var(--text-primary)]">
            {lesson.how_and_why}
          </p>
        </div>
      ) : null}
      </section>

      {lesson.visual_representation ? (
        <div id="lesson-visual" className="scroll-mt-24 rounded-[16px] bg-[var(--bg-card-neutral)] p-4">
          <p className="text-[12px] font-[500] uppercase tracking-[0.06em] text-[var(--text-tertiary)] mb-2">
            Visual trace
          </p>
          <pre className="overflow-x-auto font-mono-code text-[12px] leading-relaxed text-[var(--text-primary)]">
            {lesson.visual_representation}
          </pre>
        </div>
      ) : null}

      {/* Subject-adapted: Math Derivation */}
      {lesson.math_derivation ? (
        <div className="rounded-[20px] border border-[var(--border-strong)] bg-[var(--bg-card-elevated)] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <GhostTag>Mathematical foundation</GhostTag>
            {lesson.math_derivation.theorem_name ? (
              <span className="text-[13px] font-[500] text-[var(--text-primary)]">
                {lesson.math_derivation.theorem_name}
              </span>
            ) : null}
          </div>
          {lesson.math_derivation.definition ? (
            <div className="rounded-[14px] bg-[var(--bg-section-alt)] p-4">
              <p className="text-[12px] text-[var(--text-tertiary)] mb-1">Formal definition</p>
              <p className="font-mono-code text-[13px] text-[var(--text-primary)] whitespace-pre-wrap">
                {lesson.math_derivation.definition}
              </p>
            </div>
          ) : null}
          {lesson.math_derivation.geometric_meaning ? (
            <p className="text-[15px] leading-relaxed text-[var(--text-secondary)]">
              <span className="font-[500] text-[var(--text-primary)]">Geometric meaning: </span>
              {lesson.math_derivation.geometric_meaning}
            </p>
          ) : null}
          {lesson.math_derivation.steps.length > 0 ? (
            <ol className="space-y-2 list-decimal list-inside text-[14px] leading-relaxed text-[var(--text-primary)]">
              {lesson.math_derivation.steps.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
          ) : null}
        </div>
      ) : null}

      {/* Subject-adapted: Code Implementation */}
      {lesson.code_implementation ? (
        <div className="rounded-[20px] border border-[var(--border-strong)] bg-[var(--bg-card-elevated)] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[15px] font-[500] text-[var(--text-primary)]">
              {lesson.code_implementation.title}
            </span>
            <GhostTag>{lesson.code_implementation.language}</GhostTag>
          </div>
          <pre className="overflow-x-auto rounded-[14px] bg-[#17191c] text-[#f5f5f3] p-4 font-mono-code text-[12.5px] leading-relaxed">
            <code>{lesson.code_implementation.code}</code>
          </pre>
          <div className="grid gap-3 sm:grid-cols-2">
            {lesson.code_implementation.complexity_time ? (
              <div className="rounded-[12px] bg-[var(--bg-section-alt)] p-3 text-[13px]">
                <p className="text-[11px] uppercase tracking-[0.05em] text-[var(--text-tertiary)]">Time complexity</p>
                <p className="mt-1 text-[var(--text-primary)]">{lesson.code_implementation.complexity_time}</p>
              </div>
            ) : null}
            {lesson.code_implementation.complexity_space ? (
              <div className="rounded-[12px] bg-[var(--bg-section-alt)] p-3 text-[13px]">
                <p className="text-[11px] uppercase tracking-[0.05em] text-[var(--text-tertiary)]">Space complexity</p>
                <p className="mt-1 text-[var(--text-primary)]">{lesson.code_implementation.complexity_space}</p>
              </div>
            ) : null}
          </div>
          {lesson.code_implementation.memory_notes ? (
            <p className="text-[14px] leading-relaxed text-[var(--text-secondary)]">
              <span className="font-[500] text-[var(--text-primary)]">Memory & pointers: </span>
              {lesson.code_implementation.memory_notes}
            </p>
          ) : null}
          {lesson.code_implementation.dry_run ? (
            <div className="rounded-[12px] bg-[var(--bg-card-neutral)] p-4">
              <p className="text-[11px] uppercase tracking-[0.05em] text-[var(--text-tertiary)] mb-1.5">Step-by-step dry run</p>
              <pre className="whitespace-pre-wrap font-mono-code text-[12px] leading-relaxed text-[var(--text-primary)]">
                {lesson.code_implementation.dry_run}
              </pre>
            </div>
          ) : null}
          {lesson.code_implementation.alternative_comparison ? (
            <p className="text-[14px] leading-relaxed text-[var(--text-secondary)]">
              <span className="font-[500] text-[var(--text-primary)]">Comparison: </span>
              {lesson.code_implementation.alternative_comparison}
            </p>
          ) : null}
        </div>
      ) : null}

      {/* Terminology */}
      {lesson.terminology.length > 0 ? (
        <div className="space-y-3">
          <h3 className="font-serif text-[22px] font-normal text-[var(--text-primary)]">
            Key terminology
          </h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {lesson.terminology.map((t, i) => (
              <div key={i} className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-card-elevated)] p-3.5 text-[14px]">
                <p className="font-[500] text-[var(--text-primary)]">{t.term}</p>
                <p className="mt-1 text-[var(--text-secondary)]">{t.definition}</p>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* Worked examples */}
      {lesson.worked_examples.length > 0 ? (
        <div id="lesson-examples" className="scroll-mt-24 space-y-4">
          <h3 className="font-serif text-[22px] font-normal text-[var(--text-primary)]">
            Worked examples
          </h3>
          {lesson.worked_examples.map((ex, i) => (
            <div key={i} className="rounded-[18px] bg-[var(--bg-card-neutral)] p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[15px] font-[500] text-[var(--text-primary)]">{ex.title}</p>
                {ex.pattern ? <GhostTag>{ex.pattern}</GhostTag> : null}
              </div>
              <p className="text-[14px] text-[var(--text-primary)] whitespace-pre-line">{ex.problem}</p>
              <ol className="list-decimal list-inside space-y-1.5 text-[14px] text-[var(--text-secondary)]">
                {ex.steps.map((st, si) => (
                  <li key={si}>{st}</li>
                ))}
              </ol>
              <p className="text-[14px] text-[var(--text-primary)]">
                <span className="font-[500]">Result: </span>{ex.solution}
              </p>
              {ex.takeaway ? (
                <p className="text-[13px] text-[var(--text-secondary)] italic">{ex.takeaway}</p>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}

      {/* Common mistakes */}
      {lesson.common_mistakes.length > 0 ? (
        <div className="space-y-3">
          <h3 className="font-serif text-[22px] font-normal text-[var(--text-primary)]">
            Common mistakes & misconceptions
          </h3>
          <div className="space-y-2.5">
            {lesson.common_mistakes.map((m, i) => (
              <div key={i} className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-section-alt)] p-4 text-[14px] space-y-1">
                <p className="font-[500] text-[var(--color-sienna-brown)]">{m.mistake}</p>
                <p className="text-[var(--text-secondary)]">{m.why_wrong}</p>
                <p className="text-[var(--text-primary)]">
                  <span className="font-[500]">Fix: </span>{m.how_to_fix}
                </p>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* Knowledge checks */}
      {lesson.knowledge_checks.length > 0 ? (
        <div id="lesson-check" className="scroll-mt-24 space-y-4">
          <h3 className="font-serif text-[22px] font-normal text-[var(--text-primary)]">
            Check your understanding
          </h3>
          {lesson.knowledge_checks.map((kc, qi) => {
            const chosen = kcAnswers[kc.id];
            return (
              <div key={kc.id} className="rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-card-elevated)] p-5 space-y-3">
                <p className="text-[15px] font-[450] text-[var(--text-primary)]">
                  {qi + 1}. {kc.prompt}
                </p>
                <div className="space-y-2">
                  {kc.options.map((opt) => {
                    const isPicked = chosen === opt.id;
                    const isRight = opt.id === kc.correct_option_id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setKcAnswers((prev) => ({ ...prev, [kc.id]: opt.id }))}
                        className={cn(
                          'w-full rounded-[12px] border px-4 py-3 text-left text-[14px] transition-colors cursor-pointer',
                          isPicked
                            ? isRight
                              ? 'border-[var(--text-primary)] bg-[var(--bg-card-neutral)]'
                              : 'border-[var(--color-sienna-brown)] bg-[var(--bg-section-alt)]'
                            : 'border-[var(--border-subtle)] hover:border-[var(--border-strong)]',
                        )}
                      >
                        <span className="block font-[450]">{opt.label}</span>
                        {isPicked ? (
                          <span className="mt-1 block text-[13px] text-[var(--text-secondary)]">
                            {opt.rationale}
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : null}

      {/* Progressive practice */}
      {lesson.progressive_practice.length > 0 ? (
        <div className="space-y-3">
          <h3 className="font-serif text-[22px] font-normal text-[var(--text-primary)]">
            Progressive practice
          </h3>
          <div className="space-y-3">
            {lesson.progressive_practice.map((pr, i) => {
              const revealed = shownHints[i] || 0;
              return (
                <div key={i} className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-card-elevated)] p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-[500] text-[14px] text-[var(--text-primary)]">{pr.title}</span>
                    <GhostTag>{pr.level}</GhostTag>
                  </div>
                  <p className="text-[14px] text-[var(--text-primary)]">{pr.prompt}</p>
                  {pr.hints.length > 0 ? (
                    <div className="pt-1 space-y-1.5">
                      {pr.hints.slice(0, revealed).map((h, hi) => (
                        <p key={hi} className="rounded-[10px] bg-[var(--bg-card-neutral)] px-3 py-2 text-[13px] text-[var(--text-secondary)]">
                          <span className="font-[500] text-[var(--text-primary)]">Hint {hi + 1}: </span>{h}
                        </p>
                      ))}
                      {revealed < pr.hints.length ? (
                        <button
                          type="button"
                          onClick={() => setShownHints((prev) => ({ ...prev, [i]: revealed + 1 }))}
                          className="inline-flex items-center gap-1.5 text-[12px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                        >
                          <Lightbulb className="h-3.5 w-3.5" /> Show hint ({revealed + 1}/{pr.hints.length})
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Mastery criteria */}
      {lesson.mastery_criteria.length > 0 ? (
        <div className="rounded-[16px] bg-[var(--bg-section-alt)] p-4 space-y-2">
          <p className="text-[12px] font-[500] uppercase tracking-[0.06em] text-[var(--text-tertiary)]">
            Mastery criteria
          </p>
          <ul className="space-y-1.5">
            {lesson.mastery_criteria.map((c, i) => (
              <li key={i} className="flex items-start gap-2 text-[14px] text-[var(--text-primary)]">
                <Check className="h-3.5 w-3.5 mt-1 shrink-0 text-[var(--text-tertiary)]" />
                <span>{c}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
