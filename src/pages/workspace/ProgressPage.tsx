import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import { WorkspaceLayout } from '../../components/layout/WorkspaceLayout';
import { NeutralCard, SurfaceCard } from '../../components/ui/Card';
import { GhostTag } from '../../components/ui/Badge';
import { useWorkspace } from '../../context/WorkspaceContext';

export function ProgressPage() {
  const { spaces, activity } = useWorkspace();

  const totalConcepts = spaces.reduce((sum, s) => sum + s.concepts.length, 0);
  const understoodConcepts = spaces.reduce(
    (sum, s) =>
      sum + s.concepts.filter((c) => c.status === 'understood' || c.status === 'completed').length,
    0,
  );
  const practiceNodes = spaces.flatMap((s) =>
    s.concepts
      .filter((c) => c.status === 'needs-practice')
      .map((c) => ({ spaceId: s.id, spaceTitle: s.title, conceptTitle: c.title })),
  );
  const demonstratedSkills = spaces.flatMap((s) =>
    s.demonstratedSkills.map((skill) => ({ spaceId: s.id, spaceTitle: s.title, skill })),
  );
  const assessmentEntries = spaces.flatMap((s) =>
    Object.entries(s.completedAssessmentIds).map(([qId, optId]) => {
      const q = s.assessments.find((item) => item.id === qId);
      return {
        spaceId: s.id,
        spaceTitle: s.title,
        prompt: q?.prompt || qId,
        correct: q ? q.correctOptionId === optId : false,
      };
    }),
  );

  return (
    <WorkspaceLayout
      title="Progress"
      subtitle="An honest view of what you have demonstrated, what you have explored, and what still needs practice across your saved Learning Spaces."
    >
      <div className="space-y-8">
        {spaces.length === 0 ? (
          <div className="border-y border-[var(--border-subtle)] py-14">
            <p className="font-serif text-3xl text-[var(--text-primary)]">Progress begins with a question.</p>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-[var(--text-secondary)]">Create a Learning Space to keep your topic statuses, practice evidence and activity together.</p>
            <Link to="/app/learning-spaces?new=1" className="mt-5 inline-flex min-h-10 items-center border-b border-[var(--mosaic-clay)] text-sm text-[var(--mosaic-clay)]">Begin a Learning Space →</Link>
          </div>
        ) : null}
        <div className="grid gap-5 sm:grid-cols-3">
          <SurfaceCard padding="md">
            <GhostTag>Learning Spaces</GhostTag>
            <p className="mt-2 font-serif text-[40px] font-normal leading-none text-[var(--text-primary)]">
              {spaces.length}
            </p>
            <p className="mt-2 text-[13px] text-[var(--text-secondary)]">
              {spaces.filter((s) => s.status === 'active').length} active in workspace
            </p>
          </SurfaceCard>

          <SurfaceCard padding="md">
            <GhostTag>Concepts understood</GhostTag>
            <p className="mt-2 font-serif text-[40px] font-normal leading-none text-[var(--text-primary)]">
              {understoodConcepts}
              <span className="text-[20px] text-[var(--text-tertiary)]"> / {totalConcepts}</span>
            </p>
            <p className="mt-2 text-[13px] text-[var(--text-secondary)]">
              Self-marked or completed nodes
            </p>
          </SurfaceCard>

          <SurfaceCard padding="md">
            <GhostTag>Needs practice</GhostTag>
            <p className="mt-2 font-serif text-[40px] font-normal leading-none text-[var(--text-primary)]">
              {practiceNodes.length}
            </p>
            <p className="mt-2 text-[13px] text-[var(--text-secondary)]">
              Flagged for reinforcement
            </p>
          </SurfaceCard>
        </div>

        {/* Space-by-space progress */}
        <SurfaceCard padding="lg">
          <GhostTag>Understanding across spaces</GhostTag>
          <div className="mt-5 divide-y divide-[var(--border-subtle)]">
            {spaces.map((space) => {
              const done = space.concepts.filter(
                (c) => c.status === 'understood' || c.status === 'completed',
              ).length;
              const pct = space.concepts.length ? Math.round((done / space.concepts.length) * 100) : 0;
              return (
                <div key={space.id} className="py-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <Link
                      to={`/app/learning-spaces/${space.id}`}
                      className="text-[16px] font-[480] text-[var(--text-primary)] hover:underline underline-offset-4"
                    >
                      {space.title}
                    </Link>
                    <p className="text-[13px] text-[var(--text-tertiary)]">{space.subject}</p>
                  </div>
                  <div className="flex items-center gap-4 sm:w-[260px]">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--bg-card-neutral)]">
                      <div
                        className="h-full rounded-full bg-[var(--text-primary)]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-16 text-right text-[13px] text-[var(--text-secondary)]">
                      {done}/{space.concepts.length}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </SurfaceCard>

        <div className="grid gap-6 md:grid-cols-2">
          <NeutralCard padding="lg">
            <GhostTag>Demonstrated skills</GhostTag>
            {demonstratedSkills.length === 0 ? (
              <p className="mt-3 text-[14px] text-[var(--text-secondary)]">
                Complete challenges inside Solve tabs to record evidence here.
              </p>
            ) : (
              <ul className="mt-4 space-y-3">
                {demonstratedSkills.map((item) => (
                  <li key={`${item.spaceId}-${item.skill}`} className="flex items-start gap-2.5">
                    <Check className="mt-1 h-3.5 w-3.5 shrink-0 text-[var(--text-tertiary)]" />
                    <div>
                      <p className="text-[14px] text-[var(--text-primary)]">{item.skill}</p>
                      <p className="text-[12px] text-[var(--text-tertiary)]">{item.spaceTitle}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </NeutralCard>

          <SurfaceCard padding="lg">
            <GhostTag>Assessment history</GhostTag>
            {assessmentEntries.length === 0 ? (
              <p className="mt-3 text-[14px] text-[var(--text-secondary)]">
                No checks answered yet.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {assessmentEntries.map((entry, idx) => (
                  <div
                    key={`${entry.spaceId}-${idx}`}
                    className="rounded-[14px] bg-[var(--bg-section-alt)] px-4 py-3"
                  >
                    <p className="text-[14px] text-[var(--text-primary)]">{entry.prompt}</p>
                    <p className="mt-1 text-[12px] text-[var(--text-secondary)]">
                      {entry.spaceTitle} · {entry.correct ? 'Aligned with reasoning' : 'Revisit rationale'}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </SurfaceCard>
        </div>

        <SurfaceCard padding="lg">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <GhostTag>Recorded activity</GhostTag>
              <h2 className="mt-2 font-serif text-2xl text-[var(--text-primary)]">A trace of your work</h2>
            </div>
            <span className="text-xs text-[var(--text-tertiary)]">Actions saved in your workspace</span>
          </div>
          {activity.length === 0 ? (
            <p className="mt-4 text-sm text-[var(--text-secondary)]">Your learning activity will appear here as you work through spaces.</p>
          ) : (
            <div className="mt-4 divide-y divide-[var(--border-subtle)]">
              {activity.slice(0, 8).map((item) => (
                <Link key={item.id} to={`/app/learning-spaces/${item.spaceId}`} className="flex flex-col gap-1 py-3 transition-colors hover:text-[var(--mosaic-clay)] sm:flex-row sm:items-start sm:justify-between sm:gap-5">
                  <span className="text-sm text-[var(--text-primary)]">{item.action} · {item.spaceTitle}</span>
                  <span className="text-xs text-[var(--text-tertiary)]">{item.timestamp}</span>
                </Link>
              ))}
            </div>
          )}
        </SurfaceCard>
      </div>
    </WorkspaceLayout>
  );
}
