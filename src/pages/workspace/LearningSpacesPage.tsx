import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, Search, LayoutGrid, List, Archive, Trash2, Pencil, Layers } from 'lucide-react';
import { WorkspaceLayout } from '../../components/layout/WorkspaceLayout';
import { PillButton } from '../../components/ui/Button';
import { Input, Select, Textarea } from '../../components/ui/Input';
import { GhostTag } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import { ConfirmDialog, Modal } from '../../components/ui/Modal';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useToast } from '../../context/ToastContext';
import { spacesApi } from '../../services/spacesApi';
import { cn } from '../../utils/cn';
import type { ExplanationStyle, GoalAnalysis, LearningSpace, SpaceStatus } from '../../types';

export function LearningSpacesPage() {
  const { spaces, createSpace, renameSpace, setSpaceStatus, deleteSpace } =
    useWorkspace();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | SpaceStatus>('active');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newSubject, setNewSubject] = useState('General');
  const [newGoal, setNewGoal] = useState('');
  const [newStyle, setNewStyle] = useState<ExplanationStyle>('intuition-first');
  const [newFamiliarity, setNewFamiliarity] = useState('Getting started');
  const [goalAnalysis, setGoalAnalysis] = useState<GoalAnalysis | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [clarificationAnswer, setClarificationAnswer] = useState('');

  const [renameTarget, setRenameTarget] = useState<LearningSpace | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<LearningSpace | null>(null);
  const [creating, setCreating] = useState(false);
  const [renaming, setRenaming] = useState(false);

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setCreateOpen(true);
      searchParams.delete('new');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const filtered = spaces.filter((space) => {
    const matchesStatus = statusFilter === 'all' || space.status === statusFilter;
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      space.title.toLowerCase().includes(q) ||
      space.subject.toLowerCase().includes(q) ||
      space.goal.toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  const handleAnalyzeGoal = async () => {
    const raw = (newGoal.trim() || newTitle.trim());
    if (raw.length < 3) return;
    setAnalyzing(true);
    try {
      const analysis = await spacesApi.analyzeGoal({
        goal: raw,
        subjectHint: newSubject === 'General' ? '' : newSubject,
        familiarity: newFamiliarity,
      });
      setGoalAnalysis(analysis);
      if (!newTitle.trim()) {
        setNewTitle(analysis.suggested_title);
      }
    } catch (err) {
      showToast('Could not analyze goal', {
        description: err instanceof Error ? err.message : 'Please try again.',
        tone: 'error',
      });
    } finally {
      setAnalyzing(false);
    }
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() && !newGoal.trim()) return;
    setCreating(true);
    try {
      const created = await createSpace({
        title: newTitle.trim() || goalAnalysis?.suggested_title || newGoal.trim().slice(0, 80),
        subject: newSubject,
        goal: newGoal.trim() || newTitle.trim(),
        familiarity: newFamiliarity,
        explanationStyle: newStyle,
        clarificationAnswer: clarificationAnswer.trim() || undefined,
      });
      setCreateOpen(false);
      setNewTitle('');
      setNewGoal('');
      setGoalAnalysis(null);
      setClarificationAnswer('');
      showToast('Learning Space created', {
        description: `${created.title} · ${created.curriculum?.validation_report.total_topics ?? created.concepts.length} topics structured`,
        tone: 'success',
      });
      navigate(`/app/learning-spaces/${created.id}`);
    } catch (err) {
      showToast('Could not create Learning Space', {
        description: err instanceof Error ? err.message : 'Please try again.',
        tone: 'error',
      });
    } finally {
      setCreating(false);
    }
  };

  const handleRenameSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!renameTarget || !renameValue.trim()) return;
    setRenaming(true);
    try {
      await renameSpace(renameTarget.id, renameValue);
      showToast('Learning Space renamed', { description: renameValue.trim(), tone: 'success' });
      setRenameTarget(null);
    } catch (err) {
      showToast('Could not rename Learning Space', {
        description: err instanceof Error ? err.message : 'Please try again.',
        tone: 'error',
      });
    } finally {
      setRenaming(false);
    }
  };

  return (
    <WorkspaceLayout
      title="My Learning Spaces"
      subtitle="Each space holds your goal, concept map, experiments, challenges, and demonstrated understanding."
      headerAction={
        <PillButton onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          Create Learning Space
        </PillButton>
      }
    >
      {/* Search, filter & view controls */}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-tertiary)]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search spaces…"
            aria-label="Search Learning Spaces"
            className="h-11 w-full rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-input)] pl-10 pr-4 text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--text-primary)] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full bg-[var(--bg-card-neutral)] p-1">
            {(['active', 'completed', 'archived', 'all'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={cn(
                  'rounded-full px-3.5 py-1.5 text-[13px] capitalize transition-colors cursor-pointer',
                  statusFilter === status
                    ? 'bg-[var(--bg-inverse)] text-[var(--text-inverse)] font-[450]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                )}
              >
                {status}
              </button>
            ))}
          </div>

          <div className="inline-flex rounded-full border border-[var(--border-subtle)] p-1">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              className={cn(
                'rounded-full p-1.5 cursor-pointer',
                viewMode === 'grid'
                  ? 'bg-[var(--bg-active)] text-[var(--text-primary)]'
                  : 'text-[var(--text-tertiary)]',
              )}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              className={cn(
                'rounded-full p-1.5 cursor-pointer',
                viewMode === 'list'
                  ? 'bg-[var(--bg-active)] text-[var(--text-primary)]'
                  : 'text-[var(--text-tertiary)]',
              )}
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Results */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<Layers className="h-5 w-5" />}
          title="No Learning Spaces match."
          description={
            spaces.length === 0
              ? 'Start by creating your first Learning Space.'
              : 'Try adjusting your search query or switching status filter tabs.'
          }
          action={
            <PillButton onClick={() => setCreateOpen(true)}>Create Learning Space</PillButton>
          }
          secondaryAction={
            spaces.length === 0 ? undefined : (
              <PillButton
                variant="ghost"
                onClick={() => {
                  setQuery('');
                  setStatusFilter('all');
                }}
              >
                Clear filters
              </PillButton>
            )
          }
        />
      ) : (
        <div
          className={cn(
            viewMode === 'grid'
              ? 'grid gap-5 sm:grid-cols-2 lg:grid-cols-3'
              : 'flex flex-col gap-3',
          )}
        >
          {filtered.map((space) => {
            const understood = space.concepts.filter(
              (c) => c.status === 'understood' || c.status === 'completed',
            ).length;
            const pct = space.concepts.length
              ? Math.round((understood / space.concepts.length) * 100)
              : 0;

            return (
              <div
                key={space.id}
                className={cn(
                  'rounded-[24px] bg-[var(--bg-card-elevated)] border border-[var(--border-subtle)] p-5 transition-colors hover:border-[var(--border-strong)]',
                  viewMode === 'grid'
                    ? 'flex flex-col justify-between'
                    : 'flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between',
                )}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <GhostTag>{space.subject}</GhostTag>
                    <span className="text-[12px] capitalize text-[var(--text-tertiary)]">
                      {space.status}
                    </span>
                  </div>
                  <Link
                    to={`/app/learning-spaces/${space.id}`}
                    className="mt-2 block text-[19px] font-[480] leading-snug text-[var(--text-primary)] hover:underline underline-offset-4"
                  >
                    {space.title}
                  </Link>
                  <p className="mt-1.5 line-clamp-2 text-[14px] leading-relaxed text-[var(--text-secondary)]">
                    {space.goal}
                  </p>
                  <p className="mt-3 text-[12px] text-[var(--text-tertiary)]">
                    {space.lastActivity}
                  </p>
                </div>

                <div
                  className={cn(
                    viewMode === 'grid'
                      ? 'mt-5 pt-4 border-t border-[var(--border-subtle)]'
                      : 'sm:w-[240px] shrink-0',
                  )}
                >
                  <div className="flex items-center justify-between text-[12px] text-[var(--text-tertiary)]">
                    <span>
                      {understood}/{space.concepts.length} concepts
                    </span>
                    <span>{pct}%</span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-card-neutral)]">
                    <div
                      className="h-full rounded-full bg-[var(--text-primary)]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2">
                    <Link
                      to={`/app/learning-spaces/${space.id}`}
                      className="text-[13px] font-[450] text-[var(--text-primary)] hover:underline underline-offset-4"
                    >
                      Open →
                    </Link>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        title="Rename"
                        aria-label={`Rename ${space.title}`}
                        onClick={() => {
                          setRenameTarget(space);
                          setRenameValue(space.title);
                        }}
                        className="rounded-full p-1.5 text-[var(--text-tertiary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title={space.status === 'archived' ? 'Restore' : 'Archive'}
                        aria-label={
                          space.status === 'archived'
                            ? `Restore ${space.title}`
                            : `Archive ${space.title}`
                        }
                        onClick={async () => {
                          const next = space.status === 'archived' ? 'active' : 'archived';
                          try {
                            await setSpaceStatus(space.id, next);
                            showToast(
                              next === 'archived'
                                ? 'Learning Space archived'
                                : 'Learning Space restored',
                            );
                          } catch (err) {
                            showToast('Could not update status', {
                              description: err instanceof Error ? err.message : 'Please try again.',
                              tone: 'error',
                            });
                          }
                        }}
                        className="rounded-full p-1.5 text-[var(--text-tertiary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        <Archive className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Delete"
                        aria-label={`Delete ${space.title}`}
                        onClick={() => setDeleteTarget(space)}
                        className="rounded-full p-1.5 text-[var(--text-tertiary)] hover:bg-[var(--bg-hover)] hover:text-[var(--color-sienna-brown)] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Modal */}
      <Modal
        open={createOpen}
        onClose={() => {
          setCreateOpen(false);
          setGoalAnalysis(null);
          setClarificationAnswer('');
        }}
        title="Create a Learning Space"
        description="Describe what you want to learn. MOSAIC analyzes your goal and builds a subject-specific curriculum."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <Textarea
            id="new-space-goal"
            label="What do you want to learn?"
            placeholder="e.g., I want to master Data Structures and Algorithms using C"
            value={newGoal}
            onChange={(e) => {
              setNewGoal(e.target.value);
              if (goalAnalysis) setGoalAnalysis(null);
            }}
            required
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] text-[var(--text-tertiary)]">
              Preview detected domain, prerequisites, and scope before generating.
            </span>
            <PillButton
              type="button"
              variant="ghost"
              size="sm"
              loading={analyzing}
              disabled={(newGoal.trim() || newTitle.trim()).length < 3}
              onClick={handleAnalyzeGoal}
            >
              Analyze goal
            </PillButton>
          </div>

          {goalAnalysis ? (
            <div className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-section-alt)] p-4 space-y-2 text-[13px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-[500] text-[var(--text-primary)]">{goalAnalysis.subject_domain}</span>
                <GhostTag>
                  {goalAnalysis.implementation_language
                    ? `${goalAnalysis.implementation_language} · ${goalAnalysis.required_depth}`
                    : goalAnalysis.required_depth}
                </GhostTag>
              </div>
              <p className="text-[var(--text-secondary)]">{goalAnalysis.intended_scope}</p>
              {goalAnalysis.prerequisites.length > 0 ? (
                <p className="text-[12px] text-[var(--text-tertiary)]">
                  Prerequisites: {goalAnalysis.prerequisites.join(' · ')}
                </p>
              ) : null}
              {goalAnalysis.needs_clarification && goalAnalysis.clarifying_question ? (
                <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2">
                  <p className="text-[var(--text-primary)] font-[450]">
                    {goalAnalysis.clarifying_question}
                  </p>
                  <Input
                    id="clarification-answer"
                    placeholder="Your quick clarification…"
                    value={clarificationAnswer}
                    onChange={(e) => setClarificationAnswer(e.target.value)}
                  />
                </div>
              ) : null}
            </div>
          ) : null}

          <Input
            id="new-space-title"
            label="Space title"
            placeholder="e.g., Data Structures & Algorithms in C"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            required
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Select
              id="new-space-subject"
              label="Subject area (optional hint)"
              value={newSubject}
              onChange={(e) => setNewSubject(e.target.value)}
            >
              <option>General</option>
              <option>Programming</option>
              <option>Data Structures & Algorithms</option>
              <option>Mathematics</option>
              <option>Operating Systems</option>
              <option>Science</option>
              <option>Languages</option>
              <option>Economics</option>
            </Select>
            <Select
              id="new-space-familiarity"
              label="Current familiarity"
              value={newFamiliarity}
              onChange={(e) => setNewFamiliarity(e.target.value)}
            >
              <option>Complete beginner</option>
              <option>Getting started</option>
              <option>Some fundamentals</option>
              <option>Intermediate</option>
              <option>Reviewing for mastery</option>
            </Select>
          </div>
          <Select
            id="new-space-style"
            label="Preferred teaching style (HOW, never omits WHAT)"
            value={newStyle}
            onChange={(e) => setNewStyle(e.target.value as ExplanationStyle)}
          >
            <option value="intuition-first">Intuition first</option>
            <option value="example-led">Example led</option>
            <option value="structured">Structured</option>
            <option value="concise">Concise</option>
          </Select>
          <div className="flex justify-end gap-3 pt-3">
            <PillButton type="button" variant="ghost" onClick={() => setCreateOpen(false)}>
              Cancel
            </PillButton>
            <PillButton type="submit" loading={creating}>Build curriculum & create</PillButton>
          </div>
        </form>
      </Modal>

      {/* Rename Modal */}
      <Modal
        open={Boolean(renameTarget)}
        onClose={() => setRenameTarget(null)}
        title="Rename Learning Space"
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleRenameSubmit} className="space-y-4">
          <Input
            id="rename-space"
            label="New title"
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            required
          />
          <div className="flex justify-end gap-3">
            <PillButton type="button" variant="ghost" onClick={() => setRenameTarget(null)}>
              Cancel
            </PillButton>
            <PillButton type="submit" loading={renaming}>Save name</PillButton>
          </div>
        </form>
      </Modal>

      {/* Delete Confirm */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            try {
              await deleteSpace(deleteTarget.id);
              showToast('Learning Space deleted');
            } catch (err) {
              showToast('Could not delete Learning Space', {
                description: err instanceof Error ? err.message : 'Please try again.',
                tone: 'error',
              });
            }
          }
        }}
        title="Delete Learning Space?"
        description={`This permanently removes "${deleteTarget?.title}" and its saved attempts, assessments, and activity from your account.`}
        confirmLabel="Delete space"
        destructive
      />
    </WorkspaceLayout>
  );
}
