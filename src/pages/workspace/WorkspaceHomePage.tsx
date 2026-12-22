import { Link } from 'react-router-dom';
import { Plus, Layers, Compass } from 'lucide-react';
import { WorkspaceLayout } from '../../components/layout/WorkspaceLayout';
import { NeutralCard, SurfaceCard } from '../../components/ui/Card';
import { PillLink, TextArrowLink } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { GhostTag } from '../../components/ui/Badge';
import { useAuth } from '../../context/AuthContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { EXPLORE_COLLECTIONS } from '../../data/demoData';

export function WorkspaceHomePage() {
  const { user } = useAuth();
  const { spaces, activity } = useWorkspace();

  const activeSpaces = spaces.filter((s) => s.status === 'active');
  const continueSpace = activeSpaces[0] || spaces[0];
  const firstName = user?.fullName.split(' ')[0] || 'there';

  const totalConcepts = spaces.reduce((acc, s) => acc + s.concepts.length, 0);
  const understoodCount = spaces.reduce(
    (acc, s) =>
      acc +
      s.concepts.filter((c) => c.status === 'understood' || c.status === 'completed').length,
    0,
  );
  const needsPracticeCount = spaces.reduce(
    (acc, s) => acc + s.concepts.filter((c) => c.status === 'needs-practice').length,
    0,
  );

  return (
    <WorkspaceLayout
      title={`Good to see you, ${firstName}.`}
      subtitle="Pick up where your understanding paused, or begin a new Learning Space."
      headerAction={
        <PillLink to="/app/learning-spaces?new=1" variant="filled" size="md">
          <Plus className="h-4 w-4" />
          Create Learning Space
        </PillLink>
      }
    >
      {spaces.length === 0 ? (
        <EmptyState
          icon={<Layers className="h-5 w-5" />}
          title="Your workspace is quiet."
          description="Create your first Learning Space around any subject, skill, or question you want to understand deeply."
          action={
            <PillLink to="/app/learning-spaces?new=1" variant="filled">
              Create Learning Space
            </PillLink>
          }
        />
      ) : (
        <div className="space-y-8">
          {/* Continue learning + concise overview */}
          <div className="grid gap-5 lg:grid-cols-12">
            {continueSpace ? (
              <NeutralCard padding="lg" className="lg:col-span-8 flex flex-col justify-between">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <GhostTag>Continue learning · {continueSpace.subject}</GhostTag>
                    <span className="text-[12px] text-[var(--text-tertiary)]">
                      {continueSpace.lastActivity}
                    </span>
                  </div>
                  <h2 className="mt-3 font-serif text-[30px] sm:text-[34px] font-normal leading-tight text-[var(--text-primary)]">
                    {continueSpace.title}
                  </h2>
                  <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-[var(--text-secondary)]">
                    {continueSpace.goal}
                  </p>
                  {(() => {
                    const nextNode =
                      continueSpace.concepts.find((c) => c.isSuggestedNext) ||
                      continueSpace.concepts.find((c) => c.status === 'in-progress') ||
                      continueSpace.concepts[0];
                    return nextNode ? (
                      <p className="mt-5 text-[14px] text-[var(--text-primary)]">
                        <span className="text-[var(--text-tertiary)]">Next suggested: </span>
                        <span className="font-[480]">{nextNode.title}</span>
                      </p>
                    ) : null;
                  })()}
                </div>
                <div className="mt-7 flex flex-wrap items-center gap-4">
                  <PillLink to={`/app/learning-spaces/${continueSpace.id}`} size="sm">
                    Open Learning Space
                  </PillLink>
                  <TextArrowLink to={`/app/learning-spaces/${continueSpace.id}?tab=experiment`}>
                    Jump to experiment
                  </TextArrowLink>
                </div>
              </NeutralCard>
            ) : null}

            <SurfaceCard padding="md" className="lg:col-span-4 flex flex-col justify-between">
              <div>
                <GhostTag>Progress snapshot</GhostTag>
                <div className="mt-4 space-y-4">
                  <div>
                    <p className="font-serif text-[36px] font-normal leading-none text-[var(--text-primary)]">
                      {understoodCount}
                      <span className="text-[20px] text-[var(--text-tertiary)]"> / {totalConcepts}</span>
                    </p>
                    <p className="mt-1.5 text-[13px] text-[var(--text-secondary)]">
                      Concepts marked understood or completed
                    </p>
                  </div>
                  <div className="border-t border-[var(--border-subtle)] pt-4 flex items-center justify-between text-[14px]">
                    <span className="text-[var(--text-secondary)]">Active spaces</span>
                    <span className="font-[480] text-[var(--text-primary)]">{activeSpaces.length}</span>
                  </div>
                  <div className="flex items-center justify-between text-[14px]">
                    <span className="text-[var(--text-secondary)]">Areas needing practice</span>
                    <span className="font-[480] text-[var(--text-primary)]">{needsPracticeCount}</span>
                  </div>
                </div>
              </div>
              <div className="mt-5 pt-4 border-t border-[var(--border-subtle)]">
                <TextArrowLink to="/app/progress">View full progress</TextArrowLink>
              </div>
            </SurfaceCard>
          </div>

          {/* My Learning Spaces */}
          <section>
            <div className="mb-4 flex items-center justify-between gap-4">
              <h2 className="font-serif text-[26px] font-normal text-[var(--text-primary)]">
                My Learning Spaces
              </h2>
              <TextArrowLink to="/app/learning-spaces">View all</TextArrowLink>
            </div>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {spaces.slice(0, 3).map((space) => {
                const done = space.concepts.filter(
                  (c) => c.status === 'understood' || c.status === 'completed',
                ).length;
                const pct = space.concepts.length
                  ? Math.round((done / space.concepts.length) * 100)
                  : 0;
                return (
                  <Link
                    key={space.id}
                    to={`/app/learning-spaces/${space.id}`}
                    className="group rounded-[24px] bg-[var(--bg-card-elevated)] border border-[var(--border-subtle)] p-5 transition-colors hover:border-[var(--border-strong)] flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <GhostTag>{space.subject}</GhostTag>
                        <span className="text-[12px] capitalize text-[var(--text-tertiary)]">
                          {space.status}
                        </span>
                      </div>
                      <h3 className="mt-2.5 text-[18px] font-[480] leading-snug text-[var(--text-primary)] group-hover:underline underline-offset-4">
                        {space.title}
                      </h3>
                      <p className="mt-2 line-clamp-2 text-[14px] leading-relaxed text-[var(--text-secondary)]">
                        {space.goal}
                      </p>
                    </div>
                    <div className="mt-5">
                      <div className="flex items-center justify-between text-[12px] text-[var(--text-tertiary)]">
                        <span>
                          {done} of {space.concepts.length} concepts
                        </span>
                        <span>{pct}%</span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-card-neutral)]">
                        <div
                          className="h-full rounded-full bg-[var(--text-primary)] transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>

          {/* Recent activity + Suggested areas */}
          <div className="grid gap-6 lg:grid-cols-12">
            <SurfaceCard padding="md" className="lg:col-span-7">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-[24px] font-normal text-[var(--text-primary)]">
                  Recent activity
                </h2>
                <GhostTag>Saved history</GhostTag>
              </div>
              {activity.length === 0 ? (
                <p className="mt-4 text-[14px] text-[var(--text-secondary)]">
                  No activity yet. Open a Learning Space to begin.
                </p>
              ) : (
                <div className="mt-4 divide-y divide-[var(--border-subtle)]">
                  {activity.slice(0, 5).map((item) => (
                    <Link
                      key={item.id}
                      to={`/app/learning-spaces/${item.spaceId}`}
                      className="flex items-start justify-between gap-4 py-3.5 transition-opacity hover:opacity-75"
                    >
                      <div className="min-w-0">
                        <p className="text-[14px] font-[480] text-[var(--text-primary)]">
                          {item.action} · {item.spaceTitle}
                        </p>
                        <p className="mt-0.5 text-[13px] text-[var(--text-secondary)]">
                          {item.detail}
                        </p>
                      </div>
                      <span className="shrink-0 text-[12px] text-[var(--text-tertiary)]">
                        {item.timestamp}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </SurfaceCard>

            <NeutralCard padding="md" className="lg:col-span-5">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-[24px] font-normal text-[var(--text-primary)]">
                  Suggested to explore
                </h2>
                <Compass className="h-4 w-4 text-[var(--text-tertiary)]" />
              </div>
              <div className="mt-4 space-y-3">
                {EXPLORE_COLLECTIONS.slice(2, 5).map((col) => (
                  <div
                    key={col.id}
                    className="rounded-[16px] bg-[var(--bg-card-elevated)] p-4"
                  >
                    <GhostTag>{col.domain}</GhostTag>
                    <p className="mt-1 text-[15px] font-[480] text-[var(--text-primary)]">
                      {col.title}
                    </p>
                    <p className="mt-1 text-[13px] leading-relaxed text-[var(--text-secondary)]">
                      {col.summary}
                    </p>
                  </div>
                ))}
              </div>
              <div className="mt-4">
                <TextArrowLink to="/app/explore">Browse all directions</TextArrowLink>
              </div>
            </NeutralCard>
          </div>
        </div>
      )}
    </WorkspaceLayout>
  );
}
