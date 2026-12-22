import { useState } from 'react';
import { ChevronDown, ArrowRight, Lightbulb, Sparkles, Check } from 'lucide-react';
import { MarketingNav } from '../components/layout/MarketingNav';
import { MarketingFooter } from '../components/layout/MarketingFooter';
import { PillButton, PillLink, TextArrowLink } from '../components/ui/Button';
import { ArtifactCard, NeutralCard, PeachCard } from '../components/ui/Card';
import { ConceptStatusLabel, GhostTag } from '../components/ui/Badge';
import { Reveal } from '../components/ui/Reveal';
import { LearningMap } from '../components/learning/LearningMap';
import { ApiExperimentLab } from '../components/learning/ApiExperimentLab';
import { INITIAL_LEARNING_SPACES } from '../data/demoData';
import { FAQ_ITEMS, JOURNEY_STAGES, PRICING_TIERS, SUBJECT_MODES } from '../data/landingData';
import { useParallax } from '../hooks/useParallax';
import { cn } from '../utils/cn';
import type { ConceptNode } from '../types';

export function LandingPage() {
  const parallax = useParallax(18);
  const sampleSpace = INITIAL_LEARNING_SPACES[0];

  const [activeStageIdx, setActiveStageIdx] = useState(0);
  const [selectedMapConcept, setSelectedMapConcept] = useState<ConceptNode>(
    sampleSpace.concepts[3],
  );
  const [activeSubjectId, setActiveSubjectId] = useState(SUBJECT_MODES[0].id);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  // Interactive "Solve, reflect, improve" mini-challenge state
  const [attemptText, setAttemptText] = useState(
    'I would return 403 Forbidden because the learner is already signed in, just not allowed to open another user’s space.',
  );
  const [showHint, setShowHint] = useState(false);
  const [feedbackState, setFeedbackState] = useState<'idle' | 'strong' | 'partial'>('idle');

  const activeStage = JOURNEY_STAGES[activeStageIdx];
  const activeSubject = SUBJECT_MODES.find((s) => s.id === activeSubjectId) || SUBJECT_MODES[0];

  const handleEvaluateAttempt = () => {
    const lower = attemptText.toLowerCase();
    if (lower.includes('403') && (lower.includes('signed in') || lower.includes('permission') || lower.includes('auth'))) {
      setFeedbackState('strong');
    } else {
      setFeedbackState('partial');
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <MarketingNav />

      <main>
        {/* ─── HERO ───────────────────────────────────────────────────────────── */}
        <section
          id="product"
          className="relative overflow-x-clip pt-32 pb-20 md:pt-40 md:pb-28 lg:pt-44 lg:pb-32"
        >
          {/* Extremely subtle warm peach ambient wash behind composition */}
          <div
            className="hero-ambient-wash pointer-events-none absolute inset-x-0 top-10 mx-auto h-[680px] max-w-[1200px]"
            aria-hidden="true"
          />

          <div className="mosaic-container relative">
            {/* Desktop asymmetric floating artifacts collage */}
            <div className="relative mx-auto max-w-[1140px]">
              {/* Top-left floating artifact: Learning map preview */}
              <div
                className="hidden xl:block absolute -left-2 -top-6 z-10 w-[236px]"
                style={{
                  transform: `translate3d(${parallax.x * -0.55}px, ${parallax.y * -0.45}px, 0)`,
                }}
              >
                <div className="animate-float-a">
                  <ArtifactCard padding="sm" interactive>
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-[500] uppercase tracking-[0.06em] text-[var(--text-tertiary)]">
                        Learning map
                      </span>
                      <span className="text-[11px] text-[var(--text-tertiary)]">APIs</span>
                    </div>
                    <svg className="mt-3 h-16 w-full" viewBox="0 0 200 64" fill="none" aria-hidden="true">
                      <path d="M22 36 C56 36, 58 18, 92 18" stroke="#d4d5d9" strokeWidth="1.4" />
                      <path d="M22 36 C56 36, 58 50, 92 50" stroke="#d4d5d9" strokeWidth="1.4" />
                      <path d="M92 18 C126 18, 130 34, 170 34" stroke="#17191c" strokeWidth="1.6" />
                      <circle cx="22" cy="36" r="5" fill="#17191c" />
                      <circle cx="92" cy="18" r="5" fill="#17191c" />
                      <circle cx="92" cy="50" r="5" fill="#ffffff" stroke="#17191c" strokeWidth="1.6" />
                      <circle cx="170" cy="34" r="5" fill="#5d2a1a" />
                    </svg>
                    <p className="mt-2 text-[12px] leading-snug text-[var(--text-secondary)]">
                      Next suggested: <span className="text-[var(--text-primary)] font-[450]">Status codes</span>
                    </p>
                  </ArtifactCard>
                </div>
              </div>

              {/* Top-right floating artifact: Understanding progress */}
              <div
                className="hidden xl:block absolute -right-2 top-4 z-10 w-[240px]"
                style={{
                  transform: `translate3d(${parallax.x * 0.65}px, ${parallax.y * -0.35}px, 0)`,
                }}
              >
                <div className="animate-float-b">
                  <ArtifactCard padding="sm" interactive>
                    <p className="text-[11px] font-[500] uppercase tracking-[0.06em] text-[var(--text-tertiary)]">
                      Understanding
                    </p>
                    <p className="mt-1.5 text-[20px] font-[500] tracking-[-0.015em] text-[var(--text-primary)]">
                      4 of 7 concepts
                    </p>
                    <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
                      1 area needs practice · Idempotency
                    </p>
                    <svg className="mt-3 h-10 w-full" viewBox="0 0 200 40" fill="none" aria-hidden="true">
                      <path
                        d="M4 34 C38 30, 52 24, 86 22 C120 20, 146 10, 196 6"
                        stroke="#5d2a1a"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                      />
                    </svg>
                  </ArtifactCard>
                </div>
              </div>

              {/* Centrepiece editorial headline */}
              <div className="relative z-20 mx-auto max-w-[780px] text-center">
                <p className="mb-6 text-[13px] font-[450] tracking-[0.04em] uppercase text-[var(--text-tertiary)]">
                  MOSAIC — Interactive learning environment
                </p>
                <h1 className="type-display text-[var(--text-primary)]">
                  Learning should <br className="hidden sm:block" />
                  <em className="italic">adapt</em> to you.
                </h1>
                <p className="mx-auto mt-7 max-w-[540px] text-[17px] sm:text-[18px] leading-[1.58] text-[var(--text-secondary)]">
                  MOSAIC turns your learning goals into an interactive journey. Understand concepts,
                  explore connections, experiment with ideas and build the ability to solve problems
                  independently.
                </p>
                <div className="mt-9 flex flex-wrap items-center justify-center gap-3.5">
                  <PillLink to="/signup" variant="filled" size="lg">
                    Get started
                  </PillLink>
                  <a
                    href="#how-it-works"
                    className="inline-flex h-12 items-center justify-center rounded-full border border-[var(--text-primary)] px-6 text-[16px] font-[450] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-hover)]"
                  >
                    Explore how it works
                  </a>
                </div>
              </div>

              {/* Bottom-left & bottom-right floating artifacts (desktop) */}
              <div
                className="hidden lg:block absolute left-8 -bottom-16 z-10 w-[264px]"
                style={{
                  transform: `translate3d(${parallax.x * -0.35}px, ${parallax.y * 0.5}px, 0)`,
                }}
              >
                <div className="animate-float-c">
                  <ArtifactCard padding="sm" interactive>
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-[500] uppercase tracking-[0.06em] text-[var(--text-tertiary)]">
                        Practice challenge
                      </span>
                      <span className="h-2 w-2 rounded-full bg-[var(--color-sienna-brown)]" aria-hidden="true" />
                    </div>
                    <p className="mt-2 text-[14px] font-[480] text-[var(--text-primary)]">
                      401 Unauthorized or 403 Forbidden?
                    </p>
                    <p className="mt-1.5 rounded-[10px] bg-[var(--bg-section-alt)] px-3 py-2 text-[12px] leading-relaxed text-[var(--text-secondary)]">
                      “The learner is already signed in, so identity is verified…”
                    </p>
                  </ArtifactCard>
                </div>
              </div>

              <div
                className="hidden lg:block absolute right-8 -bottom-14 z-10 w-[256px]"
                style={{
                  transform: `translate3d(${parallax.x * 0.45}px, ${parallax.y * 0.55}px, 0)`,
                }}
              >
                <div className="animate-float-a">
                  <ArtifactCard padding="sm" interactive>
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-[500] uppercase tracking-[0.06em] text-[var(--text-tertiary)]">
                        Live experiment
                      </span>
                      <span className="font-mono-code text-[11px] text-[var(--text-primary)]">200 OK</span>
                    </div>
                    <pre className="mt-2 rounded-[10px] bg-[var(--bg-section-alt)] px-3 py-2 font-mono-code text-[11px] leading-relaxed text-[var(--text-primary)]">
                      {'PATCH /spaces/12\n{ "goal": "updated" }'}
                    </pre>
                  </ArtifactCard>
                </div>
              </div>
            </div>

            {/* Mobile/tablet swipeable artifact strip */}
            <div className="mt-12 flex gap-4 overflow-x-auto pb-4 no-scrollbar lg:hidden snap-x snap-mandatory">
              <ArtifactCard padding="sm" className="min-w-[260px] snap-start shrink-0">
                <p className="text-[11px] font-[500] uppercase tracking-[0.06em] text-[var(--text-tertiary)]">
                  Learning map
                </p>
                <p className="mt-2 text-[14px] font-[480] text-[var(--text-primary)]">
                  Contracts → Methods → Status codes
                </p>
                <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
                  Follow a calm suggested path or branch into what interests you.
                </p>
              </ArtifactCard>
              <ArtifactCard padding="sm" className="min-w-[260px] snap-start shrink-0">
                <p className="text-[11px] font-[500] uppercase tracking-[0.06em] text-[var(--text-tertiary)]">
                  Understanding
                </p>
                <p className="mt-2 text-[18px] font-[500] text-[var(--text-primary)]">
                  4 of 7 concepts
                </p>
                <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
                  Revisit idempotency before synthesis checks.
                </p>
              </ArtifactCard>
              <ArtifactCard padding="sm" className="min-w-[260px] snap-start shrink-0">
                <p className="text-[11px] font-[500] uppercase tracking-[0.06em] text-[var(--text-tertiary)]">
                  Practice challenge
                </p>
                <p className="mt-2 text-[14px] font-[480] text-[var(--text-primary)]">
                  401 vs 403 access boundary
                </p>
                <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
                  Guided feedback keeps you reasoning instead of copying answers.
                </p>
              </ArtifactCard>
            </div>
          </div>
        </section>

        {/* ─── SECTION: THE LEARNING JOURNEY ──────────────────────────────────── */}
        <section
          id="how-it-works"
          className="bg-[var(--bg-section-alt)] py-20 md:py-28 lg:mt-10"
        >
          <div className="mosaic-container">
            <Reveal>
              <div className="max-w-2xl">
                <GhostTag>The learning journey</GhostTag>
                <h2 className="type-heading-lg mt-4 text-[var(--text-primary)]">
                  Learning is more than consuming information.
                </h2>
                <p className="mt-5 text-[17px] leading-relaxed text-[var(--text-secondary)]">
                  Genuine capability connects understanding, exploration, experimentation,
                  problem-solving and reflection inside one continuous environment.
                </p>
              </div>
            </Reveal>

            {/* Horizontal connecting progression + interactive preview */}
            <Reveal delayMs={100}>
              <div className="mt-14">
                <div className="relative flex gap-2 overflow-x-auto pb-3 no-scrollbar border-b border-[var(--border-subtle)]">
                  {JOURNEY_STAGES.map((stage, idx) => {
                    const active = idx === activeStageIdx;
                    return (
                      <button
                        key={stage.id}
                        type="button"
                        onClick={() => setActiveStageIdx(idx)}
                        className={cn(
                          'relative shrink-0 pb-4 pr-8 text-left transition-colors cursor-pointer',
                          active
                            ? 'text-[var(--text-primary)]'
                            : 'text-[var(--text-tertiary)] hover:text-[var(--text-secondary)]',
                        )}
                      >
                        <span className="block text-[12px] font-[450] tracking-[0.04em]">
                          {stage.index}
                        </span>
                        <span className="mt-1 block text-[17px] font-[450] whitespace-nowrap">
                          {stage.title}
                        </span>
                        {active ? (
                          <span
                            className="absolute bottom-0 left-0 right-8 h-[1.5px] bg-[var(--text-primary)]"
                            aria-hidden="true"
                          />
                        ) : null}
                      </button>
                    );
                  })}
                </div>

                <div
                  key={activeStage.id}
                  className="mt-10 grid gap-8 lg:grid-cols-12 lg:items-center animate-page-in"
                >
                  <div className="lg:col-span-6">
                    <p className="text-[14px] font-[450] text-[var(--text-tertiary)]">
                      {activeStage.subtitle}
                    </p>
                    <h3 className="mt-2 font-serif text-[34px] sm:text-[42px] font-normal leading-tight tracking-[-0.015em] text-[var(--text-primary)]">
                      {activeStage.title}
                    </h3>
                    <p className="mt-4 max-w-lg text-[17px] leading-relaxed text-[var(--text-secondary)]">
                      {activeStage.description}
                    </p>
                    <div className="mt-7 flex items-center gap-6">
                      <TextArrowLink
                        onClick={() =>
                          setActiveStageIdx((prev) => (prev + 1) % JOURNEY_STAGES.length)
                        }
                      >
                        Next stage
                      </TextArrowLink>
                    </div>
                  </div>
                  <div className="lg:col-span-6">
                    <ArtifactCard padding="lg">
                      <GhostTag>{activeStage.previewLabel}</GhostTag>
                      <p className="mt-3 font-serif text-[26px] font-normal leading-snug text-[var(--text-primary)]">
                        {activeStage.previewTitle}
                      </p>
                      <p className="mt-3 text-[15px] leading-relaxed text-[var(--text-secondary)]">
                        {activeStage.previewBody}
                      </p>
                    </ArtifactCard>
                  </div>
                </div>
              </div>
            </Reveal>
          </div>
        </section>

        {/* ─── SECTION: A LEARNING PATH THAT BELONGS TO YOU ───────────────────── */}
        <section id="learning-spaces" className="py-20 md:py-28">
          <div className="mosaic-container">
            <Reveal>
              <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
                <div className="lg:col-span-7">
                  <GhostTag>The Learning Space</GhostTag>
                  <h2 className="type-heading-lg mt-4 text-[var(--text-primary)]">
                    A learning path that belongs to you.
                  </h2>
                </div>
                <p className="lg:col-span-5 text-[16px] leading-relaxed text-[var(--text-secondary)]">
                  Move through interconnected concepts, inspect what is ready next, revisit areas
                  that need practice, or follow branches driven by your own curiosity.
                </p>
              </div>
            </Reveal>

            <Reveal delayMs={100}>
              <div className="mt-12 grid gap-6 lg:grid-cols-12">
                <div className="lg:col-span-8">
                  <LearningMap
                    concepts={sampleSpace.concepts}
                    selectedId={selectedMapConcept.id}
                    onSelect={setSelectedMapConcept}
                  />
                </div>
                <div className="lg:col-span-4">
                  <NeutralCard padding="lg" className="flex h-full flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <GhostTag>{selectedMapConcept.estimatedStage}</GhostTag>
                        <ConceptStatusLabel status={selectedMapConcept.status} />
                      </div>
                      <h3 className="mt-4 font-serif text-[28px] font-normal leading-snug text-[var(--text-primary)]">
                        {selectedMapConcept.title}
                      </h3>
                      <p className="mt-3 text-[15px] leading-relaxed text-[var(--text-secondary)]">
                        {selectedMapConcept.summary}
                      </p>
                      <div className="mt-6 border-t border-[var(--border-strong)]/60 pt-5">
                        <p className="text-[12px] font-[500] uppercase tracking-[0.05em] text-[var(--text-tertiary)]">
                          Sample prompt
                        </p>
                        <p className="mt-2 text-[14px] leading-relaxed text-[var(--text-primary)]">
                          {selectedMapConcept.relatedQuestions[0]}
                        </p>
                      </div>
                    </div>
                    <div className="mt-6 pt-4">
                      <TextArrowLink to="/login">Explore inside workspace</TextArrowLink>
                    </div>
                  </NeutralCard>
                </div>
              </div>
            </Reveal>
          </div>
        </section>

        {/* ─── SECTION: UNDERSTAND BY INTERACTING ─────────────────────────────── */}
        <section className="bg-[var(--bg-section-alt)] py-20 md:py-28">
          <div className="mosaic-container">
            <Reveal>
              <div className="max-w-2xl">
                <GhostTag>Core modes</GhostTag>
                <h2 className="type-heading-lg mt-4 text-[var(--text-primary)]">
                  Understand by interacting.
                </h2>
              </div>
            </Reveal>

            <div className="mt-12 grid gap-6 md:grid-cols-3">
              <Reveal delayMs={0}>
                <NeutralCard padding="lg" className="h-full">
                  <GhostTag>Learn</GhostTag>
                  <h3 className="mt-3 text-[22px] font-[480] text-[var(--text-primary)]">
                    Structured explanations
                  </h3>
                  <p className="mt-3 text-[15px] leading-relaxed text-[var(--text-secondary)]">
                    Calm prose, clear analogies, and concise examples tailored to your starting
                    familiarity rather than generic walls of text.
                  </p>
                  <div className="mt-6 rounded-[16px] bg-[var(--bg-card-elevated)] p-4 text-[13px] text-[var(--text-secondary)]">
                    <span className="font-[480] text-[var(--text-primary)]">Contract analogy</span>
                    <p className="mt-1 leading-relaxed">
                      Separating interface from implementation lets both sides evolve safely.
                    </p>
                  </div>
                </NeutralCard>
              </Reveal>
              <Reveal delayMs={80}>
                <NeutralCard padding="lg" className="h-full">
                  <GhostTag>Explore</GhostTag>
                  <h3 className="mt-3 text-[22px] font-[480] text-[var(--text-primary)]">
                    Inspect relationships
                  </h3>
                  <p className="mt-3 text-[15px] leading-relaxed text-[var(--text-secondary)]">
                    Compare neighbouring ideas, trace prerequisites, and follow open questions when
                    something sparks your curiosity.
                  </p>
                  <div className="mt-6 rounded-[16px] bg-[var(--bg-card-elevated)] p-4 text-[13px] space-y-2">
                    <div className="flex justify-between">
                      <span className="text-[var(--text-primary)]">401 Unauthorized</span>
                      <span className="text-[var(--text-tertiary)]">Identity</span>
                    </div>
                    <div className="flex justify-between border-t border-[var(--border-subtle)] pt-2">
                      <span className="text-[var(--text-primary)]">403 Forbidden</span>
                      <span className="text-[var(--text-tertiary)]">Permission</span>
                    </div>
                  </div>
                </NeutralCard>
              </Reveal>
              <Reveal delayMs={160}>
                <NeutralCard padding="lg" className="h-full">
                  <GhostTag>Experiment</GhostTag>
                  <h3 className="mt-3 text-[22px] font-[480] text-[var(--text-primary)]">
                    Observe outcomes directly
                  </h3>
                  <p className="mt-3 text-[15px] leading-relaxed text-[var(--text-secondary)]">
                    Modify inputs, toggle assumptions, and see how a concept responds in real time
                    inside a purpose-built sandbox.
                  </p>
                  <div className="mt-6 rounded-[16px] bg-[var(--bg-card-elevated)] p-4 font-mono-code text-[12px] text-[var(--text-primary)]">
                    <p>POST /learning-spaces</p>
                    <p className="mt-1 text-[var(--text-tertiary)]">→ 201 Created · Retry test</p>
                  </div>
                </NeutralCard>
              </Reveal>
            </div>

            {/* Live interactive API experiment right on the landing page */}
            <Reveal delayMs={120}>
              <div className="mt-12">
                <p className="mb-4 text-[13px] font-[450] text-[var(--text-tertiary)]">
                  Try a live sample environment — Understanding Web APIs (local simulation)
                </p>
                <ApiExperimentLab />
              </div>
            </Reveal>
          </div>
        </section>

        {/* ─── ONE DARK EDITORIAL SECTION ─────────────────────────────────────── */}
        <section className="bg-[#17191c] py-24 md:py-32 text-white">
          <div className="mosaic-container">
            <Reveal>
              <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
                <div className="lg:col-span-6">
                  <p className="text-[13px] font-[450] uppercase tracking-[0.06em] text-white/50">
                    Building independence
                  </p>
                  <h2 className="type-heading-lg mt-4 text-white">
                    From knowing something to being able to use it.
                  </h2>
                  <p className="mt-6 max-w-lg text-[17px] leading-relaxed text-white/70">
                    Practical challenges, contextual feedback, and gradual reduction of hints help
                    you step away from passive guidance and solve unfamiliar problems on your own.
                  </p>
                  <div className="mt-9">
                    <TextArrowLink to="/signup" inverted>
                      Start a Learning Space
                    </TextArrowLink>
                  </div>
                </div>
                <div className="lg:col-span-6">
                  <div
                    className="rounded-[24px] border border-white/12 bg-white/[0.04] p-6 sm:p-8"
                  >
                    <p className="text-[12px] font-[500] uppercase tracking-[0.06em] text-white/45">
                      Gradual hint fade-out
                    </p>
                    <div className="mt-6 space-y-4">
                      {[
                        {
                          step: '01 · Early attempt',
                          title: 'Structured scaffolding',
                          detail: 'Breaks the problem into guiding questions without revealing the answer.',
                        },
                        {
                          step: '02 · Growing fluency',
                          title: 'Targeted nudge',
                          detail: 'Points only to the single assumption or edge case that needs revisiting.',
                        },
                        {
                          step: '03 · Independent solving',
                          title: 'Minimal intervention',
                          detail: 'Responds to your full solution with concise critique and next challenges.',
                        },
                      ].map((row, idx) => (
                        <div
                          key={row.step}
                          className={cn(
                            'rounded-[16px] border border-white/10 p-4',
                            idx === 2 ? 'bg-white/[0.07]' : 'bg-transparent',
                          )}
                        >
                          <p className="text-[12px] text-white/50">{row.step}</p>
                          <p className="mt-1 text-[16px] font-[480] text-white">{row.title}</p>
                          <p className="mt-1 text-[14px] leading-relaxed text-white/65">
                            {row.detail}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </Reveal>
          </div>
        </section>

        {/* ─── SECTION: SOLVE, REFLECT, IMPROVE ───────────────────────────────── */}
        <section className="py-20 md:py-28">
          <div className="mosaic-container">
            <Reveal>
              <div className="max-w-2xl">
                <GhostTag>Guided reasoning</GhostTag>
                <h2 className="type-heading-lg mt-4 text-[var(--text-primary)]">
                  Solve, reflect, improve.
                </h2>
                <p className="mt-5 text-[17px] leading-relaxed text-[var(--text-secondary)]">
                  MOSAIC responds to how you think instead of instantly replacing your effort with a
                  finished answer.
                </p>
              </div>
            </Reveal>

            <Reveal delayMs={90}>
              <div className="mt-12 grid gap-6 lg:grid-cols-12">
                <div className="lg:col-span-7">
                  <ArtifactCard padding="lg">
                    <div className="flex items-center justify-between">
                      <GhostTag>Sample challenge</GhostTag>
                      <span className="text-[12px] text-[var(--text-tertiary)]">
                        Interactive preview
                      </span>
                    </div>
                    <h3 className="mt-3 font-serif text-[26px] font-normal leading-snug text-[var(--text-primary)]">
                      Diagnose an access-control response
                    </h3>
                    <p className="mt-3 text-[15px] leading-relaxed text-[var(--text-secondary)]">
                      A signed-in learner edits a URL to open someone else’s private Learning Space.
                      Should the server return 401 or 403, and how should the interface respond?
                    </p>

                    <label htmlFor="landing-attempt" className="mt-5 block text-[13px] font-[450] text-[var(--text-secondary)]">
                      Your attempt
                    </label>
                    <textarea
                      id="landing-attempt"
                      value={attemptText}
                      onChange={(e) => {
                        setAttemptText(e.target.value);
                        setFeedbackState('idle');
                      }}
                      rows={3}
                      className="mt-2 w-full rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-section-alt)] p-4 text-[15px] leading-relaxed text-[var(--text-primary)] focus:border-[var(--text-primary)] focus:outline-none"
                    />

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => setShowHint((h) => !h)}
                        className="inline-flex items-center gap-1.5 text-[14px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        <Lightbulb className="h-4 w-4" />
                        {showHint ? 'Hide hint' : 'Reveal a hint'}
                      </button>
                      <PillButton size="sm" onClick={handleEvaluateAttempt}>
                        Check reasoning
                        <ArrowRight className="h-3.5 w-3.5" />
                      </PillButton>
                    </div>

                    {showHint ? (
                      <div className="mt-4 rounded-[14px] bg-[var(--bg-card-neutral)] px-4 py-3 text-[14px] text-[var(--text-secondary)] animate-page-in">
                        Ask whether the server already knows who is calling. Returning 401 tells the
                        client to sign in again; 403 tells it permission is missing.
                      </div>
                    ) : null}
                  </ArtifactCard>
                </div>

                <div className="lg:col-span-5">
                  <NeutralCard padding="lg" className="h-full flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-2 text-[var(--text-tertiary)]">
                        <Sparkles className="h-4 w-4" />
                        <span className="text-[13px] font-[450]">Contextual feedback</span>
                      </div>
                      {feedbackState === 'strong' ? (
                        <div className="mt-4 animate-page-in">
                          <p className="text-[16px] font-[480] text-[var(--text-primary)]">
                            Clear distinction between identity and permission.
                          </p>
                          <p className="mt-2 text-[15px] leading-relaxed text-[var(--text-secondary)]">
                            Because the learner is authenticated, returning 403 Forbidden lets the
                            app explain the boundary cleanly instead of looping them through login.
                          </p>
                        </div>
                      ) : feedbackState === 'partial' ? (
                        <div className="mt-4 animate-page-in">
                          <p className="text-[16px] font-[480] text-[var(--text-primary)]">
                            Close — tighten the reason why.
                          </p>
                          <p className="mt-2 text-[15px] leading-relaxed text-[var(--text-secondary)]">
                            Try naming both the exact status code (403) and what the server already
                            knows about the signed-in caller.
                          </p>
                        </div>
                      ) : (
                        <p className="mt-4 text-[15px] leading-relaxed text-[var(--text-secondary)]">
                          Submit your attempt to see how MOSAIC responds with targeted guidance
                          rather than replacing your thinking with a textbook answer.
                        </p>
                      )}
                    </div>
                    <div className="mt-6 border-t border-[var(--border-strong)]/60 pt-5">
                      <p className="text-[12px] font-[500] uppercase tracking-[0.05em] text-[var(--text-tertiary)]">
                        What to try next
                      </p>
                      <p className="mt-1.5 text-[14px] leading-relaxed text-[var(--text-primary)]">
                        Consider when an API might deliberately return 404 instead of 403 for
                        private identifiers.
                      </p>
                    </div>
                  </NeutralCard>
                </div>
              </div>
            </Reveal>
          </div>
        </section>

        {/* ─── SECTION: MORE THAN ONE KIND OF LEARNING ────────────────────────── */}
        <section id="subjects" className="bg-[var(--bg-section-alt)] py-20 md:py-28">
          <div className="mosaic-container">
            <Reveal>
              <div className="max-w-2xl">
                <GhostTag>Subject-independent</GhostTag>
                <h2 className="type-heading-lg mt-4 text-[var(--text-primary)]">
                  More than one kind of learning.
                </h2>
                <p className="mt-5 text-[17px] leading-relaxed text-[var(--text-secondary)]">
                  The same Learning Space architecture adapts its teaching environment to fit the
                  discipline — whether you are manipulating distributions, testing protocols, or
                  practising spoken nuance.
                </p>
              </div>
            </Reveal>

            <Reveal delayMs={80}>
              <div className="mt-10 flex flex-wrap gap-2">
                {SUBJECT_MODES.map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setActiveSubjectId(mode.id)}
                    className={cn(
                      'rounded-full px-4 py-2 text-[14px] font-[450] transition-colors cursor-pointer',
                      activeSubjectId === mode.id
                        ? 'bg-[var(--bg-inverse)] text-[var(--text-inverse)]'
                        : 'bg-[var(--bg-card-elevated)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                    )}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>

              <div
                key={activeSubject.id}
                className="mt-8 grid gap-6 lg:grid-cols-12 animate-page-in"
              >
                <NeutralCard padding="lg" className="lg:col-span-7">
                  <GhostTag>{activeSubject.environment}</GhostTag>
                  <h3 className="mt-3 font-serif text-[32px] font-normal leading-snug text-[var(--text-primary)]">
                    {activeSubject.headline}
                  </h3>
                  <p className="mt-4 text-[16px] leading-relaxed text-[var(--text-secondary)]">
                    {activeSubject.description}
                  </p>
                  <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 border-t border-[var(--border-strong)]/60 pt-5">
                    {activeSubject.sampleNodes.map((node) => (
                      <span key={node} className="text-[14px] text-[var(--text-primary)]">
                        {node}
                      </span>
                    ))}
                  </div>
                </NeutralCard>

                <ArtifactCard padding="lg" className="lg:col-span-5">
                  <GhostTag>{activeSubject.artifactHeader}</GhostTag>
                  <div className="mt-5 divide-y divide-[var(--border-subtle)]">
                    {activeSubject.artifactLines.map((line) => (
                      <div key={line.label} className="flex items-center justify-between gap-4 py-3">
                        <span className="text-[14px] text-[var(--text-secondary)]">{line.label}</span>
                        <span className="text-right text-[14px] font-[480] text-[var(--text-primary)]">
                          {line.value}
                        </span>
                      </div>
                    ))}
                  </div>
                </ArtifactCard>
              </div>
            </Reveal>
          </div>
        </section>

        {/* ─── SINGLE BLUSH PEACH EDITORIAL SPOTLIGHT (MAX 1 PER PAGE) ────────── */}
        <section className="py-20 md:py-24">
          <div className="mosaic-container">
            <Reveal>
              <PeachCard padding="lg" className="px-7 py-12 sm:px-14 sm:py-16">
                <p className="text-[13px] font-[500] uppercase tracking-[0.06em] opacity-75">
                  Why we built MOSAIC
                </p>
                <p className="mt-5 max-w-3xl font-serif text-[28px] sm:text-[40px] font-normal leading-[1.24] tracking-[-0.015em]">
                  The goal is not finishing another syllabus or collecting summaries. It is building
                  the quiet confidence to reason through something unfamiliar on your own.
                </p>
                <div className="mt-8">
                  <PillLink
                    to="/signup"
                    className="bg-[#5d2a1a] text-[#fbe1d1] hover:opacity-90"
                    size="md"
                  >
                    Create your first Learning Space
                  </PillLink>
                </div>
              </PeachCard>
            </Reveal>
          </div>
        </section>

        {/* ─── PRICING ────────────────────────────────────────────────────────── */}
        <section id="pricing" className="bg-[var(--bg-section-alt)] py-20 md:py-28">
          <div className="mosaic-container">
            <Reveal>
              <div className="max-w-2xl">
                <GhostTag>Pricing</GhostTag>
                <h2 className="type-heading-lg mt-4 text-[var(--text-primary)]">
                  Simple tiers as MOSAIC grows.
                </h2>
                <p className="mt-4 text-[16px] leading-relaxed text-[var(--text-secondary)]">
                  Final subscription pricing and billing controls are being prepared and are not yet
                  active in this preview.
                </p>
              </div>
            </Reveal>

            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {PRICING_TIERS.map((tier, idx) => (
                <Reveal key={tier.id} delayMs={idx * 50}>
                  <NeutralCard
                    padding="md"
                    className="flex h-full flex-col justify-between bg-[var(--bg-card-elevated)] border border-[var(--border-subtle)]"
                  >
                    <div>
                      <p className="text-[18px] font-[500] text-[var(--text-primary)]">
                        {tier.name}
                      </p>
                      <p className="mt-1 text-[13px] text-[var(--text-tertiary)]">{tier.tagline}</p>
                      <p className="mt-5 font-serif text-[26px] font-normal leading-tight text-[var(--text-primary)]">
                        {tier.priceNote}
                      </p>
                      <p className="mt-3 text-[14px] leading-relaxed text-[var(--text-secondary)]">
                        {tier.description}
                      </p>
                      <ul className="mt-5 space-y-2.5 border-t border-[var(--border-subtle)] pt-5">
                        {tier.highlights.map((item) => (
                          <li key={item} className="flex items-start gap-2 text-[14px] text-[var(--text-primary)]">
                            <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--text-tertiary)]" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="mt-7">
                      <PillLink
                        to={tier.ctaTo}
                        variant={tier.id === 'free' ? 'filled' : 'ghost'}
                        size="sm"
                        fullWidth
                      >
                        {tier.ctaLabel}
                      </PillLink>
                    </div>
                  </NeutralCard>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* ─── FAQ ────────────────────────────────────────────────────────────── */}
        <section id="faq" className="py-20 md:py-28">
          <div className="mosaic-container">
            <div className="grid gap-12 lg:grid-cols-12">
              <div className="lg:col-span-4">
                <GhostTag>Questions</GhostTag>
                <h2 className="type-heading mt-3 text-[var(--text-primary)]">
                  Frequently asked.
                </h2>
                <p className="mt-3 text-[15px] leading-relaxed text-[var(--text-secondary)]">
                  Clear answers on how Learning Spaces work and what this frontend preview includes.
                </p>
              </div>
              <div className="lg:col-span-8 divide-y divide-[var(--border-subtle)] border-t border-b border-[var(--border-subtle)]">
                {FAQ_ITEMS.map((item, idx) => {
                  const open = openFaqIdx === idx;
                  return (
                    <div key={item.q}>
                      <button
                        type="button"
                        onClick={() => setOpenFaqIdx(open ? null : idx)}
                        aria-expanded={open}
                        className="flex w-full items-center justify-between gap-4 py-5 text-left cursor-pointer"
                      >
                        <span className="text-[17px] font-[450] text-[var(--text-primary)]">
                          {item.q}
                        </span>
                        <ChevronDown
                          className={cn(
                            'h-4 w-4 shrink-0 text-[var(--text-tertiary)] transition-transform duration-200',
                            open && 'rotate-180',
                          )}
                        />
                      </button>
                      {open ? (
                        <p className="pb-5 pr-8 text-[15px] leading-relaxed text-[var(--text-secondary)] animate-page-in">
                          {item.a}
                        </p>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
