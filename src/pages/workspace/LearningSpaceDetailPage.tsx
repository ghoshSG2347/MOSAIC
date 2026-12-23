import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  Check,
  Lightbulb,
  Send,
  Sparkles,
  SkipForward,
  Compass,
  Search,
} from 'lucide-react';
import { WorkspaceLayout } from '../../components/layout/WorkspaceLayout';
import { NeutralCard, SurfaceCard } from '../../components/ui/Card';
import { PillButton, PillLink, TextArrowLink } from '../../components/ui/Button';
import { ConceptStatusLabel, GhostTag } from '../../components/ui/Badge';
import { LearningMap } from '../../components/learning/LearningMap';
import { TopicInteractiveLab } from '../../components/learning/InteractiveLabs';
import { TopicLessonView } from '../../components/learning/TopicLessonView';
import { ContextualTutorPanel } from '../../components/learning/ContextualTutorPanel';
import { ConceptQuiz } from '../../components/learning/ConceptQuiz';
import { EmptyState } from '../../components/ui/EmptyState';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useToast } from '../../context/ToastContext';
import { spacesApi } from '../../services/spacesApi';
import { cn } from '../../utils/cn';
import '../../styles/learning-space.css';
import type {
  AdaptiveTopicStatus,
  ConceptNode,
  ConceptStatus,
  CurriculumModule,
  CurriculumTopic,
  InteractiveKind,
  TopicLesson,
} from '../../types';

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'learn', label: 'Learn' },
  { id: 'explore', label: 'Explore' },
  { id: 'experiment', label: 'Experiment' },
  { id: 'solve', label: 'Solve' },
  { id: 'assessment', label: 'Assessment' },
  { id: 'progress', label: 'Progress' },
] as const;

type SpaceTab = (typeof TABS)[number]['id'];

const adaptiveBadgeStyle: Record<AdaptiveTopicStatus, string> = {
  'not-started': 'text-[var(--text-tertiary)]',
  ready: 'text-[var(--text-primary)]',
  'in-progress': 'text-[var(--text-primary)] font-[500]',
  mastered: 'text-[var(--text-primary)] font-[500]',
  'needs-revision': 'text-[var(--color-sienna-brown)] font-[500]',
  skipped: 'text-[var(--text-tertiary)] italic',
};

const adaptiveLabel: Record<AdaptiveTopicStatus, string> = {
  'not-started': 'Locked / later',
  ready: 'Ready',
  'in-progress': 'In progress',
  mastered: 'Mastered',
  'needs-revision': 'Needs revision',
  skipped: 'Skipped',
};

export function LearningSpaceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    spaces,
    upsertSpace,
    updateConceptStatus,
    addChallengeAttempt,
    recordAssessmentAnswer,
  } = useWorkspace();
  const { showToast } = useToast();

  const space = spaces.find((s) => s.id === id);
  const initialTabParam = searchParams.get('tab') as SpaceTab | null;
  const activeTab: SpaceTab =
    initialTabParam && TABS.some((t) => t.id === initialTabParam) ? initialTabParam : 'overview';

  const setActiveTab = (tab: SpaceTab) => {
    setSearchParams({ tab }, { replace: true });
  };

  const [selectedConceptId, setSelectedConceptId] = useState<string>('');
  const [selectedTopicId, setSelectedTopicId] = useState<string>('');
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>({});
  const [curriculumQuery, setCurriculumQuery] = useState('');
  const [selectedChallengeId, setSelectedChallengeId] = useState<string>('');
  const [draftAnswer, setDraftAnswer] = useState('');
  const [revealedHints, setRevealedHints] = useState<number>(0);

  // Lesson state
  const [lessonData, setLessonData] = useState<TopicLesson | null>(null);
  const [lessonMeta, setLessonMeta] = useState<{
    sourceType?: string;
    qualityChecks?: string[];
    updatedAt?: string;
  }>({});
  const [lessonLoading, setLessonLoading] = useState(false);

  // Expand curriculum input
  const [expandText, setExpandText] = useState('');
  const [expanding, setExpanding] = useState(false);
  const [submittingAttempt, setSubmittingAttempt] = useState(false);

  const curriculum = space?.curriculum ?? null;
  const learningPath = space?.learningPath ?? {};

  const activeModules: CurriculumModule[] = useMemo(() => {
    if (!curriculum) return [];
    const base = [...curriculum.modules];
    if (space?.selectedTrackId) {
      const tr = curriculum.tracks.find((t) => t.id === space.selectedTrackId);
      if (tr) base.push(...tr.modules);
    }
    return base;
  }, [curriculum, space?.selectedTrackId]);

  const allTopics: CurriculumTopic[] = useMemo(
    () => activeModules.flatMap((m) => m.topics),
    [activeModules],
  );
  const visibleModules = useMemo(() => {
    const query = curriculumQuery.trim().toLowerCase();
    if (!query) return activeModules;
    return activeModules.flatMap((module) => {
      if (module.title.toLowerCase().includes(query)) return [module];
      const topics = module.topics.filter((topic) =>
        `${topic.title} ${topic.short_label} ${topic.description}`.toLowerCase().includes(query),
      );
      return topics.length ? [{ ...module, topics }] : [];
    });
  }, [activeModules, curriculumQuery]);

  // Select default concept / topic & expand first module
  useEffect(() => {
    if (!space) return;
    if (!selectedConceptId || !space.concepts.some((c) => c.id === selectedConceptId)) {
      const next = space.concepts.find((c) => c.isSuggestedNext) || space.concepts[0];
      if (next) setSelectedConceptId(next.id);
    }
    if (curriculum && allTopics.length > 0) {
      if (!selectedTopicId || !allTopics.some((t) => t.id === selectedTopicId)) {
        const nextReady =
          allTopics.find((t) => learningPath[t.id]?.status === 'in-progress') ||
          allTopics.find((t) => learningPath[t.id]?.status === 'ready') ||
          allTopics[0];
        if (nextReady) setSelectedTopicId(nextReady.id);
      }
      if (Object.keys(expandedModules).length === 0 && activeModules[0]) {
        setExpandedModules({ [activeModules[0].id]: true });
      }
    }
    if (!selectedChallengeId || !space.challenges.some((ch) => ch.id === selectedChallengeId)) {
      if (space.challenges[0]) setSelectedChallengeId(space.challenges[0].id);
    }
  }, [
    space,
    curriculum,
    allTopics,
    activeModules,
    learningPath,
    selectedConceptId,
    selectedTopicId,
    selectedChallengeId,
    expandedModules,
  ]);

  // Fetch saved lesson whenever selectedTopicId changes
  useEffect(() => {
    if (!space || !curriculum || !selectedTopicId) return;
    let cancelled = false;
    setLessonData(null);
    setLessonMeta({});
    spacesApi
      .getTopicLesson(space.id, selectedTopicId)
      .then((res) => {
        if (cancelled) return;
        if (res.exists && res.lesson) {
          setLessonData(res.lesson);
          setLessonMeta({
            sourceType: res.sourceType,
            qualityChecks: res.qualityChecks,
            updatedAt: res.updatedAt,
          });
        }
      })
      .catch(() => {
        // Non-fatal
      });
    return () => {
      cancelled = true;
    };
  }, [space?.id, curriculum, selectedTopicId]);

  if (!space) {
    return (
      <WorkspaceLayout title="Learning Space not found">
        <EmptyState
          title="We couldn’t locate that Learning Space."
          description="It may have been deleted or renamed during this session."
          action={<PillLink to="/app/learning-spaces">Back to Learning Spaces</PillLink>}
        />
      </WorkspaceLayout>
    );
  }

  const selectedConcept: ConceptNode | undefined =
    space.concepts.find((c) => c.id === selectedConceptId) || space.concepts[0];
  const selectedTopic: CurriculumTopic | undefined =
    allTopics.find((t) => t.id === selectedTopicId) || allTopics[0];
  const selectedTopicModule: CurriculumModule | undefined = selectedTopic
    ? activeModules.find((m) => m.topics.some((t) => t.id === selectedTopic.id))
    : undefined;
  const selectedChallenge =
    space.challenges.find((ch) => ch.id === selectedChallengeId) || space.challenges[0];

  const activeTopicStatus: AdaptiveTopicStatus = selectedTopic
    ? learningPath[selectedTopic.id]?.status || 'ready'
    : 'ready';
  const activeSkipReason = selectedTopic ? learningPath[selectedTopic.id]?.skip_reason : null;

  const masteredCount = curriculum
    ? allTopics.filter((t) => learningPath[t.id]?.status === 'mastered').length
    : space.concepts.filter((c) => c.status === 'understood' || c.status === 'completed').length;
  const skippedTopics = curriculum
    ? allTopics.filter((t) => learningPath[t.id]?.status === 'skipped')
    : [];
  const revisionTopics = curriculum
    ? allTopics.filter((t) => learningPath[t.id]?.status === 'needs-revision')
    : [];
  const totalCount = curriculum ? allTopics.length : space.concepts.length;
  const nextRecommendedTopic = curriculum
    ? allTopics.find((t) => learningPath[t.id]?.status === 'in-progress') ||
      allTopics.find((t) => learningPath[t.id]?.status === 'ready') ||
      allTopics[0]
    : undefined;

  const effectiveLabKind: InteractiveKind =
    selectedTopic?.interactive_kind || space.experimentKind || 'api-lab';

  const handleGenerateLesson = async (regenerate = false) => {
    if (!selectedTopic || lessonLoading) return;
    setLessonLoading(true);
    try {
      const res = await spacesApi.generateTopicLesson(space.id, selectedTopic.id, regenerate);
      if (res.exists && res.lesson) {
        setLessonData(res.lesson);
        setLessonMeta({
          sourceType: res.sourceType,
          qualityChecks: res.qualityChecks,
          updatedAt: res.updatedAt,
        });
        const prevIds = space.generatedLessonTopicIds || [];
        if (!prevIds.includes(selectedTopic.id)) {
          upsertSpace({
            ...space,
            generatedLessonTopicIds: [...prevIds, selectedTopic.id],
          });
        }
        showToast(regenerate ? 'Lesson regenerated' : 'Lesson saved to your space', {
          description: selectedTopic.title,
          tone: 'success',
        });
      }
    } catch (err) {
      showToast('Could not generate lesson', {
        description: err instanceof Error ? err.message : 'Please try again.',
        tone: 'error',
      });
    } finally {
      setLessonLoading(false);
    }
  };

  const handleTopicStatusChange = async (
    topicId: string,
    status: AdaptiveTopicStatus,
    skipReason?: string,
  ) => {
    try {
      const updated = await spacesApi.updateTopicProgress(space.id, topicId, {
        status,
        skipReason,
      });
      upsertSpace(updated);
      showToast('Progress updated', {
        description:
          status === 'skipped'
            ? 'Recorded as skipped (not marked mastered).'
            : `Marked as ${adaptiveLabel[status].toLowerCase()}.`,
        tone: status === 'mastered' ? 'success' : 'default',
      });
    } catch (err) {
      showToast('Could not update topic status', {
        description: err instanceof Error ? err.message : 'Please try again.',
        tone: 'error',
      });
    }
  };

  const handleSelectTrack = async (trackId: string | null) => {
    try {
      const updated = await spacesApi.selectTrack(space.id, trackId);
      upsertSpace(updated);
      showToast(trackId ? 'Application track added to your path' : 'Switched to core curriculum only', {
        tone: 'success',
      });
    } catch (err) {
      showToast('Could not update track', {
        description: err instanceof Error ? err.message : 'Please try again.',
        tone: 'error',
      });
    }
  };

  const handleExpandCurriculum = async () => {
    if (expandText.trim().length < 4) return;
    setExpanding(true);
    try {
      const updated = await spacesApi.expandCurriculum(space.id, expandText.trim());
      upsertSpace(updated);
      setExpandText('');
      showToast('Curriculum expanded safely', {
        description: 'New topics added without overwriting your existing progress.',
        tone: 'success',
      });
    } catch (err) {
      showToast('Could not expand curriculum', {
        description: err instanceof Error ? err.message : 'Please try again.',
        tone: 'error',
      });
    } finally {
      setExpanding(false);
    }
  };

  const handleSubmitAttempt = async () => {
    if (!selectedChallenge || !draftAnswer.trim() || submittingAttempt) return;
    setSubmittingAttempt(true);
    try {
      const updated = await addChallengeAttempt(
        space.id,
        selectedChallenge.id,
        draftAnswer.trim(),
        revealedHints,
      );
      const updatedChallenge = updated.challenges.find((ch) => ch.id === selectedChallenge.id);
      const latest = updatedChallenge?.attempts[0];
      setDraftAnswer('');
      showToast('Attempt reviewed', {
        description:
          latest?.outcome === 'demonstrated'
            ? 'Strong reasoning recorded in Progress.'
            : 'Feedback added below to guide your next try.',
        tone: latest?.outcome === 'demonstrated' ? 'success' : 'default',
      });
    } catch (err) {
      showToast('Could not submit attempt', {
        description: err instanceof Error ? err.message : 'Please try again.',
        tone: 'error',
      });
    } finally {
      setSubmittingAttempt(false);
    }
  };

  return (
    <div className="mosaic-space-theme">
    <WorkspaceLayout>
      {/* Back + Space Title */}
      <div className="mosaic-space-heading mb-5">
        <Link
          to="/app/learning-spaces"
          className="inline-flex items-center gap-1.5 text-[14px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All Learning Spaces
        </Link>
        <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <GhostTag>{space.subject} · {space.familiarity}</GhostTag>
              {curriculum?.implementation_language ? (
                <GhostTag>{curriculum.implementation_language}</GhostTag>
              ) : null}
              {curriculum ? (
                <GhostTag>
                  {curriculum.completeness_status === 'blueprint-verified'
                    ? 'Blueprint-verified curriculum'
                    : curriculum.completeness_status === 'ai-expanded'
                      ? 'Blueprint + AI expanded'
                      : 'AI-generated (unverified)'}
                </GhostTag>
              ) : null}
            </div>
            <h1 className="mt-2 font-serif text-[34px] sm:text-[44px] font-normal leading-[1.15] tracking-[-0.015em] text-[var(--text-primary)]">
              {space.title}
            </h1>
          </div>
          <span className="text-[13px] text-[var(--text-tertiary)]">{space.lastActivity}</span>
        </div>
      </div>

      {/* Integrated tab bar */}
      <div
        role="tablist"
        aria-label="Learning Space sections"
        className="mosaic-space-tabs mb-8 flex gap-1 overflow-x-auto no-scrollbar border border-[var(--border-subtle)]"
      >
        {TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'relative shrink-0 px-4 py-3 text-[14px] transition-colors cursor-pointer whitespace-nowrap',
                isActive
                  ? 'font-[500] text-[var(--text-primary)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
              )}
            >
              {tab.label}
              {isActive ? (
                <span
                  className="absolute inset-x-3 bottom-0 h-[1.5px] bg-[var(--text-primary)]"
                  aria-hidden="true"
                />
              ) : null}
            </button>
          );
        })}
      </div>

      {/* ─── OVERVIEW ─────────────────────────────────────────────────────── */}
      {activeTab === 'overview' && (
        <div className="space-y-6 animate-page-in">
          <div className="grid gap-5 lg:grid-cols-12">
            <NeutralCard padding="lg" className="lg:col-span-8 space-y-3">
              <GhostTag>Learning goal</GhostTag>
              <p className="text-[18px] leading-relaxed text-[var(--text-primary)]">{space.goal}</p>
              <p className="text-[14px] leading-relaxed text-[var(--text-secondary)]">
                {curriculum ? curriculum.completeness_note : space.overviewNote}
              </p>
              {curriculum?.prerequisites?.length ? (
                <p className="text-[13px] text-[var(--text-tertiary)] pt-1">
                  <span className="font-[500] text-[var(--text-secondary)]">Prerequisites: </span>
                  {curriculum.prerequisites.join(' · ')}
                </p>
              ) : null}
            </NeutralCard>
            <SurfaceCard padding="md" className="mosaic-mastery lg:col-span-4 flex flex-col justify-between">
              <div>
                <GhostTag>Understanding recorded</GhostTag>
                <p className="mt-2 font-serif text-[36px] font-normal leading-none text-[var(--text-primary)]">
                  {masteredCount}
                  <span className="text-[20px] text-[var(--text-tertiary)]"> / {totalCount}</span>
                </p>
                <p className="mt-2 text-[14px] text-[var(--text-secondary)]">
                  {curriculum
                    ? `topics mastered across ${activeModules.length} modules`
                    : 'concepts understood or completed'}
                </p>
                {skippedTopics.length > 0 ? (
                  <p className="mt-1 text-[12px] text-[var(--text-tertiary)]">
                    {skippedTopics.length} skipped (never counted as mastered)
                  </p>
                ) : null}
              </div>
              <div className="mt-5 pt-4 border-t border-[var(--border-subtle)]">
                <TextArrowLink onClick={() => setActiveTab('learn')}>
                  Continue to curriculum
                </TextArrowLink>
              </div>
            </SurfaceCard>
          </div>

          {nextRecommendedTopic ? (
            <SurfaceCard padding="md" className="mosaic-next-focus flex flex-wrap items-center justify-between gap-4">
              <div>
                <GhostTag>
                  Suggested focus ·{' '}
                  {learningPath[nextRecommendedTopic.id]?.status === 'in-progress'
                    ? 'already in progress'
                    : learningPath[nextRecommendedTopic.id]?.status === 'ready'
                      ? 'marked ready'
                      : 'first in curriculum'}
                </GhostTag>
                <p className="mt-1 text-[17px] font-[480] text-[var(--text-primary)]">
                  {nextRecommendedTopic.title}
                </p>
                <p className="mt-1 text-[14px] text-[var(--text-secondary)] max-w-2xl">
                  {nextRecommendedTopic.description}
                </p>
              </div>
              <div className="flex items-center gap-3">
                {nextRecommendedTopic.interactive_kind ? (
                  <PillButton
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setSelectedTopicId(nextRecommendedTopic.id);
                      setActiveTab('experiment');
                    }}
                  >
                    Open lab
                  </PillButton>
                ) : null}
                <PillButton
                  size="sm"
                  onClick={() => {
                    setSelectedTopicId(nextRecommendedTopic.id);
                    setActiveTab('learn');
                  }}
                >
                  Open topic
                </PillButton>
              </div>
            </SurfaceCard>
          ) : null}

          {/* Optional Application Tracks (e.g. Python) */}
          {curriculum && curriculum.tracks.length > 0 ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Compass className="h-4 w-4 text-[var(--text-tertiary)]" />
                  <h2 className="font-serif text-[24px] font-normal text-[var(--text-primary)]">
                    Optional application tracks
                  </h2>
                </div>
                {space.selectedTrackId ? (
                  <button
                    type="button"
                    onClick={() => handleSelectTrack(null)}
                    className="text-[13px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer underline-offset-4 hover:underline"
                  >
                    Focus on core language only
                  </button>
                ) : null}
              </div>
              <p className="text-[14px] text-[var(--text-secondary)]">
                Choose a direction alongside or after your core foundation. None are forced.
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                {curriculum.tracks.map((tr) => {
                  const selected = space.selectedTrackId === tr.id;
                  return (
                    <div
                      key={tr.id}
                      className={cn(
                        'rounded-[18px] border p-5 flex flex-col justify-between gap-4 transition-colors',
                        selected
                          ? 'border-[var(--text-primary)] bg-[var(--bg-card-neutral)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-card-elevated)]',
                      )}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[16px] font-[500] text-[var(--text-primary)]">
                            {tr.title}
                          </span>
                          {selected ? <GhostTag>Active track</GhostTag> : null}
                        </div>
                        <p className="text-[13px] text-[var(--text-secondary)]">{tr.description}</p>
                        <p className="text-[12px] text-[var(--text-tertiary)]">
                          Skills: {tr.skills_involved.join(' · ')}
                        </p>
                      </div>
                      <PillButton
                        size="sm"
                        variant={selected ? 'ghost' : 'filled'}
                        onClick={() => handleSelectTrack(selected ? null : tr.id)}
                      >
                        {selected ? 'Remove from path' : 'Add track to my path'}
                      </PillButton>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          {selectedConcept ? (
            <div>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-serif text-[24px] font-normal text-[var(--text-primary)]">
                  Module map
                </h2>
                <span className="text-[13px] text-[var(--text-tertiary)]">
                  {space.concepts.length} modules
                </span>
              </div>
              <LearningMap
                dark
                concepts={space.concepts}
                selectedId={selectedConcept.id}
                onOpen={(node) => {
                  const topic = allTopics.find((item) => item.id === node.id || item.title === node.title);
                  if (topic) setSelectedTopicId(topic.id);
                  setActiveTab('learn');
                }}
                onSelect={(node) => {
                  setSelectedConceptId(node.id);
                  if (curriculum) {
                    setExpandedModules((prev) => ({ ...prev, [node.id]: true }));
                  }
                }}
              />
            </div>
          ) : null}
        </div>
      )}

      {/* ─── LEARN ────────────────────────────────────────────────────────── */}
      {activeTab === 'learn' && (
        <div className="mosaic-learn-layout grid gap-6 lg:grid-cols-12 animate-page-in">
          {curriculum ? (
            <>
              {/* Hierarchical Module -> Topic -> Subtopic Navigator */}
              <div className="mosaic-curriculum-rail lg:col-span-3 space-y-2.5 max-h-[82vh] overflow-y-auto pr-1">
                <p className="mb-2 text-[12px] font-[500] uppercase tracking-[0.06em] text-[var(--text-tertiary)]">
                Curriculum · {allTopics.length} topics
                </p>
                <label className="mb-3 flex h-10 items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 text-[var(--text-tertiary)]">
                  <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="sr-only">Search curriculum</span>
                  <input
                    type="search"
                    value={curriculumQuery}
                    onChange={(event) => setCurriculumQuery(event.target.value)}
                    placeholder="Find a topic"
                    className="min-w-0 flex-1 bg-transparent text-[13px] text-[var(--text-primary)] outline-none placeholder:text-[var(--text-tertiary)]"
                  />
                </label>
                {visibleModules.length ? visibleModules.map((mod) => {
                  const isOpen = Boolean(expandedModules[mod.id]);
                  const modMastered = mod.topics.filter(
                    (t) => learningPath[t.id]?.status === 'mastered',
                  ).length;
                  return (
                    <div
                      key={mod.id}
                      className="mosaic-module rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-card-elevated)] overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedModules((prev) => ({ ...prev, [mod.id]: !isOpen }))
                        }
                        className="w-full px-4 py-3 text-left flex items-start justify-between gap-2 hover:bg-[var(--bg-section-alt)] transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <span className="block text-[11px] uppercase tracking-[0.05em] text-[var(--text-tertiary)]">
                            {mod.stage_label} · {modMastered}/{mod.topics.length}
                          </span>
                          <span className="block mt-0.5 text-[14px] font-[500] text-[var(--text-primary)] leading-snug">
                            {mod.title}
                          </span>
                        </div>
                        {isOpen ? (
                          <ChevronDown className="h-4 w-4 shrink-0 mt-1 text-[var(--text-tertiary)]" />
                        ) : (
                          <ChevronRight className="h-4 w-4 shrink-0 mt-1 text-[var(--text-tertiary)]" />
                        )}
                      </button>
                      {isOpen ? (
                        <div className="border-t border-[var(--border-subtle)] divide-y divide-[var(--border-subtle)]">
                          {mod.topics.map((t) => {
                            const st = learningPath[t.id]?.status || 'ready';
                            const isSel = selectedTopic?.id === t.id;
                            return (
                              <button
                                key={t.id}
                                type="button"
                                onClick={() => setSelectedTopicId(t.id)}
                                aria-pressed={isSel}
                                className={cn(
                                  'mosaic-topic w-full px-4 py-2.5 text-left transition-colors cursor-pointer',
                                  isSel
                                    ? 'bg-[var(--bg-card-neutral)]'
                                    : 'hover:bg-[var(--bg-section-alt)]',
                                )}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[13px] font-[460] text-[var(--text-primary)] truncate">
                                    {t.short_label}
                                  </span>
                                  <span className={cn('text-[11px] shrink-0', adaptiveBadgeStyle[st])}>
                                    {adaptiveLabel[st]}
                                  </span>
                                </div>
                                <div className="mt-1 flex items-center gap-2 text-[11px] text-[var(--text-tertiary)]">
                                  <span className="capitalize">{t.importance}</span>
                                  {space.generatedLessonTopicIds?.includes(t.id) ? (
                                    <span>· Lesson saved</span>
                                  ) : null}
                                  {t.interactive_kind ? <span>· Lab</span> : null}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      ) : null}
                    </div>
                  );
                }) : <p className="px-2 py-4 text-sm text-[var(--text-tertiary)]">No topics match this search.</p>}
              </div>

              {/* Topic Detail, Lesson & Contextual AI Tutor */}
              <div className="mosaic-lesson-workspace lg:col-span-9 grid gap-6 lg:grid-cols-12">
                {selectedTopic ? (
                  <>
                    <div className="mosaic-lesson-canvas lg:col-span-8 space-y-6">
                    <SurfaceCard padding="lg" className="mosaic-topic-header space-y-5">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <GhostTag>{selectedTopicModule?.stage_label || 'Topic'}</GhostTag>
                          <GhostTag>{selectedTopic.importance}</GhostTag>
                        </div>
                        <div className="flex items-center gap-2">
                          <select
                            aria-label="Update topic adaptive status"
                            value={activeTopicStatus}
                            onChange={(e) => {
                              const next = e.target.value as AdaptiveTopicStatus;
                              void handleTopicStatusChange(
                                selectedTopic.id,
                                next,
                                next === 'skipped'
                                  ? 'Marked already familiar by learner'
                                  : undefined,
                              );
                            }}
                            className="h-9 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3.5 text-[13px] cursor-pointer"
                          >
                            <option value="not-started">Locked / later</option>
                            <option value="ready">Ready</option>
                            <option value="in-progress">In progress</option>
                            <option value="mastered">Mastered</option>
                            <option value="needs-revision">Needs revision</option>
                            <option value="skipped">Skipped (not mastered)</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <h2 className="font-serif text-[30px] font-normal leading-tight text-[var(--text-primary)]">
                          {selectedTopic.title}
                        </h2>
                        <p className="mt-2 text-[15px] leading-relaxed text-[var(--text-secondary)]">
                          {selectedTopic.description}
                        </p>
                      </div>

                      {activeSkipReason ? (
                        <div className="rounded-[12px] bg-[var(--bg-section-alt)] px-4 py-2.5 text-[13px] text-[var(--text-secondary)] flex items-center gap-2">
                          <SkipForward className="h-4 w-4 shrink-0" />
                          <span>
                            Skipped: {activeSkipReason}. You can revisit or study this topic anytime.
                          </span>
                        </div>
                      ) : null}

                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="rounded-[14px] bg-[var(--bg-section-alt)] p-4">
                          <p className="text-[11px] uppercase tracking-[0.06em] text-[var(--text-tertiary)] mb-2">
                            Learning objectives
                          </p>
                          <ul className="space-y-1.5 text-[13px] text-[var(--text-primary)]">
                            {selectedTopic.learning_objectives.map((o, i) => (
                              <li key={i}>• {o}</li>
                            ))}
                          </ul>
                        </div>
                        <div className="rounded-[14px] bg-[var(--bg-section-alt)] p-4 space-y-2">
                          <div>
                            <p className="text-[11px] uppercase tracking-[0.06em] text-[var(--text-tertiary)] mb-1">
                              Prerequisites
                            </p>
                            <p className="text-[13px] text-[var(--text-primary)]">
                              {selectedTopic.prerequisites.length > 0
                                ? selectedTopic.prerequisites.join(', ')
                                : 'None — ready to start'}
                            </p>
                          </div>
                          {selectedTopic.subtopics.length > 0 ? (
                            <div>
                              <p className="text-[11px] uppercase tracking-[0.06em] text-[var(--text-tertiary)] mb-1">
                                Subtopics
                              </p>
                              <ul className="space-y-1 text-[13px] text-[var(--text-secondary)]">
                                {selectedTopic.subtopics.map((sub) => (
                                  <li key={sub.id}>· {sub.title}</li>
                                ))}
                              </ul>
                            </div>
                          ) : null}
                        </div>
                      </div>

                      <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <PillButton
                            size="sm"
                            variant="ghost"
                            onClick={() => handleTopicStatusChange(selectedTopic.id, 'mastered')}
                          >
                            <Check className="h-3.5 w-3.5" /> Mark mastered
                          </PillButton>
                          {selectedTopic.interactive_kind ? (
                            <PillButton
                              size="sm"
                              variant="ghost"
                              onClick={() => setActiveTab('experiment')}
                            >
                              Open lab
                            </PillButton>
                          ) : null}
                        </div>
                        {!lessonData ? (
                          <PillButton size="sm" onClick={() => handleGenerateLesson(false)} loading={lessonLoading}>
                            <Sparkles className="h-3.5 w-3.5" /> Generate lesson
                          </PillButton>
                        ) : null}
                      </div>
                    </SurfaceCard>

                    <TopicLessonView
                      lesson={lessonData}
                      loading={lessonLoading}
                      sourceType={lessonMeta.sourceType}
                      qualityChecks={lessonMeta.qualityChecks}
                      updatedAt={lessonMeta.updatedAt}
                      hasInteractiveLab={Boolean(selectedTopic.interactive_kind)}
                      onJumpToExperiment={() => setActiveTab('experiment')}
                      onGenerate={(regen) => void handleGenerateLesson(Boolean(regen))}
                    />
                    </div>
                    <aside className="mosaic-tutor-rail lg:col-span-4">
                      <p className="mosaic-rail-caption">IN CONTEXT</p>
                    <ContextualTutorPanel
                      spaceId={space.id}
                      topicId={selectedTopic.id}
                      topicTitle={selectedTopic.short_label}
                    />
                    </aside>
                  </>
                ) : null}
              </div>
            </>
          ) : selectedConcept ? (
            /* Legacy flat concept fallback for spaces created before the redesign */
            <>
              <div className="lg:col-span-4 space-y-2">
                {space.concepts.map((node) => (
                  <button
                    key={node.id}
                    type="button"
                    onClick={() => setSelectedConceptId(node.id)}
                    className={cn(
                      'w-full rounded-[16px] border p-4 text-left cursor-pointer',
                      node.id === selectedConcept.id
                        ? 'border-[var(--text-primary)] bg-[var(--bg-card-neutral)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-card-elevated)]',
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[14px] font-[480]">{node.shortLabel}</span>
                      <ConceptStatusLabel status={node.status} />
                    </div>
                  </button>
                ))}
              </div>
              <div className="lg:col-span-8">
                <SurfaceCard padding="lg">
                  <GhostTag>{selectedConcept.estimatedStage}</GhostTag>
                  <h2 className="mt-3 font-serif text-[30px] font-normal">{selectedConcept.title}</h2>
                  <p className="mt-3 text-[15px] text-[var(--text-secondary)]">{selectedConcept.summary}</p>
                  <div className="mt-4 space-y-3 text-[15px]">
                    {selectedConcept.explanation.map((p, i) => (
                      <p key={i}>{p}</p>
                    ))}
                  </div>
                  <div className="mt-6">
                    <select
                      aria-label="Update concept status"
                      value={selectedConcept.status}
                      onChange={(e) => {
                        void updateConceptStatus(space.id, selectedConcept.id, e.target.value as ConceptStatus);
                      }}
                      className="h-9 rounded-full border border-[var(--border-subtle)] px-3 text-[13px]"
                    >
                      <option value="not-started">Not started</option>
                      <option value="ready">Ready</option>
                      <option value="in-progress">In progress</option>
                      <option value="understood">Understood</option>
                      <option value="needs-practice">Needs practice</option>
                      <option value="completed">Completed</option>
                    </select>
                  </div>
                </SurfaceCard>
              </div>
            </>
          ) : null}
        </div>
      )}

      {/* ─── EXPLORE ──────────────────────────────────────────────────────── */}
      {activeTab === 'explore' && selectedConcept && (
        <div className="space-y-6 animate-page-in">
          <LearningMap
            concepts={space.concepts}
            selectedId={selectedConcept.id}
            onOpen={() => setActiveTab('learn')}
            onSelect={(node) => setSelectedConceptId(node.id)}
          />
          {curriculum ? (
            <NeutralCard padding="lg" className="space-y-3">
              <GhostTag>Expand curriculum safely</GhostTag>
              <p className="text-[14px] text-[var(--text-secondary)]">
                Add specialized modules or exam topics without altering your existing progress.
              </p>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={expandText}
                  onChange={(e) => setExpandText(e.target.value)}
                  placeholder="e.g., Add graph coloring and string matching algorithms like KMP & Rabin-Karp"
                  className="h-11 flex-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-input)] px-4 text-[14px]"
                />
                <PillButton
                  size="sm"
                  loading={expanding}
                  disabled={expandText.trim().length < 4}
                  onClick={handleExpandCurriculum}
                >
                  Expand curriculum
                </PillButton>
              </div>
            </NeutralCard>
          ) : null}
        </div>
      )}

      {/* ─── EXPERIMENT ───────────────────────────────────────────────────── */}
      {activeTab === 'experiment' && (
        <div className="space-y-5 animate-page-in">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-serif text-[28px] font-normal text-[var(--text-primary)]">
                Topic-connected interactive lab
              </h2>
              <p className="mt-1.5 text-[15px] text-[var(--text-secondary)]">
                {selectedTopic
                  ? `Showing interactive environment matched to "${selectedTopic.title}".`
                  : 'Change parameters, observe responses directly, and test assumptions.'}
              </p>
            </div>
            <GhostTag>{effectiveLabKind}</GhostTag>
          </div>
          <TopicInteractiveLab kind={effectiveLabKind} topicSlug={selectedTopic?.slug} />
        </div>
      )}

      {/* ─── SOLVE ────────────────────────────────────────────────────────── */}
      {activeTab === 'solve' && (
        <div className="animate-page-in">
          {space.challenges.length === 0 ? (
            <EmptyState
              title="No challenges queued yet."
              description="Open a topic in Learn to generate progressive practice and independent challenges."
              action={<PillButton onClick={() => setActiveTab('learn')}>Open Learn</PillButton>}
            />
          ) : (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="lg:col-span-4 space-y-2">
                {space.challenges.map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => {
                      setSelectedChallengeId(ch.id);
                      setRevealedHints(0);
                    }}
                    className={cn(
                      'w-full rounded-[16px] border p-4 text-left cursor-pointer',
                      ch.id === selectedChallenge?.id
                        ? 'border-[var(--text-primary)] bg-[var(--bg-card-neutral)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-card-elevated)]',
                    )}
                  >
                    <p className="text-[14px] font-[480]">{ch.title}</p>
                    <p className="mt-1 text-[12px] text-[var(--text-tertiary)]">
                      {ch.attempts.length} attempt{ch.attempts.length === 1 ? '' : 's'}
                    </p>
                  </button>
                ))}
              </div>
              {selectedChallenge ? (
                <div className="lg:col-span-8 space-y-5">
                  <SurfaceCard padding="lg">
                    <GhostTag>Guided problem-solving</GhostTag>
                    <h2 className="mt-2 font-serif text-[26px] font-normal">
                      {selectedChallenge.title}
                    </h2>
                    <p className="mt-3 text-[15px] whitespace-pre-line">{selectedChallenge.prompt}</p>
                    <textarea
                      value={draftAnswer}
                      onChange={(e) => setDraftAnswer(e.target.value)}
                      placeholder={selectedChallenge.placeholder}
                      rows={4}
                      className="mt-5 w-full rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-section-alt)] p-4 text-[15px] focus:border-[var(--text-primary)] focus:outline-none"
                    />
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          setRevealedHints((h) => Math.min(selectedChallenge.hints.length, h + 1))
                        }
                        disabled={revealedHints >= selectedChallenge.hints.length}
                        className="inline-flex items-center gap-1.5 text-[14px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-45 cursor-pointer"
                      >
                        <Lightbulb className="h-4 w-4" />
                        {revealedHints === 0 ? 'Need a hint?' : 'Show next hint'}
                      </button>
                      <PillButton
                        size="sm"
                        loading={submittingAttempt}
                        disabled={!draftAnswer.trim() || submittingAttempt}
                        onClick={handleSubmitAttempt}
                      >
                        <Send className="h-3.5 w-3.5" /> Submit attempt
                      </PillButton>
                    </div>
                    {revealedHints > 0 ? (
                      <div className="mt-4 space-y-2">
                        {selectedChallenge.hints.slice(0, revealedHints).map((h, i) => (
                          <p key={i} className="rounded-[12px] bg-[var(--bg-card-neutral)] px-4 py-2.5 text-[13px]">
                            <span className="font-[500]">Hint {i + 1}: </span>{h}
                          </p>
                        ))}
                      </div>
                    ) : null}
                  </SurfaceCard>

                  <ContextualTutorPanel
                    spaceId={space.id}
                    topicId={selectedChallenge.conceptId}
                    topicTitle={selectedChallenge.title}
                  />
                </div>
              ) : null}
            </div>
          )}
        </div>
      )}

      {/* ─── ASSESSMENT ───────────────────────────────────────────────────── */}
      {activeTab === 'assessment' && (
        <div className="space-y-5 animate-page-in">
          <h2 className="font-serif text-[28px] font-normal">Diagnostics & topic checks</h2>
          <ConceptQuiz
            questions={space.assessments}
            answers={space.completedAssessmentIds}
            onAnswer={(qId, optId) => {
              void recordAssessmentAnswer(space.id, qId, optId)
                .then(() => showToast('Check recorded'))
                .catch((err) => {
                  showToast('Could not save answer', {
                    description: err instanceof Error ? err.message : 'Please try again.',
                    tone: 'error',
                  });
                });
            }}
          />
        </div>
      )}

      {/* ─── PROGRESS ─────────────────────────────────────────────────────── */}
      {activeTab === 'progress' && (
        <div className="grid gap-5 md:grid-cols-2 animate-page-in">
          <SurfaceCard padding="lg" className="space-y-3">
            <GhostTag>Demonstrated mastery</GhostTag>
            <h2 className="font-serif text-[26px] font-normal">
              {masteredCount} / {totalCount} mastered
            </h2>
            {space.demonstratedSkills.length === 0 ? (
              <p className="text-[14px] text-[var(--text-secondary)]">
                Complete topic mastery or solve challenges to record demonstrated evidence.
              </p>
            ) : (
              <ul className="space-y-2">
                {space.demonstratedSkills.map((sk) => (
                  <li key={sk} className="flex items-start gap-2 text-[14px]">
                    <Check className="h-3.5 w-3.5 mt-1 shrink-0 text-[var(--text-tertiary)]" />
                    <span>{sk}</span>
                  </li>
                ))}
              </ul>
            )}
          </SurfaceCard>

          <NeutralCard padding="lg" className="space-y-3">
            <GhostTag>Needs revision & skipped</GhostTag>
            {revisionTopics.length > 0 ? (
              <div className="space-y-1.5">
                <p className="text-[12px] uppercase tracking-[0.05em] text-[var(--color-sienna-brown)]">
                  Needs revision
                </p>
                {revisionTopics.map((t) => (
                  <p key={t.id} className="text-[14px]">{t.title}</p>
                ))}
              </div>
            ) : null}
            {skippedTopics.length > 0 ? (
              <div className="space-y-1.5 pt-2">
                <p className="text-[12px] uppercase tracking-[0.05em] text-[var(--text-tertiary)]">
                  Skipped (not marked mastered)
                </p>
                {skippedTopics.map((t) => (
                  <p key={t.id} className="text-[14px] text-[var(--text-secondary)]">
                    {t.title} — {learningPath[t.id]?.skip_reason || 'Skipped'}
                  </p>
                ))}
              </div>
            ) : null}
            {revisionTopics.length === 0 && skippedTopics.length === 0 ? (
              <ul className="space-y-2 text-[14px] text-[var(--text-secondary)]">
                {space.uncertainAreas.map((a) => (
                  <li key={a}>• {a}</li>
                ))}
              </ul>
            ) : null}
          </NeutralCard>
        </div>
      )}
    </WorkspaceLayout>
    </div>
  );
}
