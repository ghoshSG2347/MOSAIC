import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import { WorkspaceLayout } from '../../components/layout/WorkspaceLayout';
import { NeutralCard } from '../../components/ui/Card';
import { PillButton } from '../../components/ui/Button';
import { GhostTag } from '../../components/ui/Badge';
import { EXPLORE_COLLECTIONS } from '../../data/demoData';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useToast } from '../../context/ToastContext';
import { cn } from '../../utils/cn';

const DOMAINS = ['All', ...Array.from(new Set(EXPLORE_COLLECTIONS.map((c) => c.domain)))];

export function ExplorePage() {
  const [selectedDomain, setSelectedDomain] = useState('All');
  const [query, setQuery] = useState('');
  const [creatingId, setCreatingId] = useState<string | null>(null);
  const { createSpace } = useWorkspace();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const items =
    selectedDomain === 'All'
      ? EXPLORE_COLLECTIONS
      : EXPLORE_COLLECTIONS.filter((c) => c.domain === selectedDomain);
  const visibleItems = items.filter((item) => {
    const term = query.trim().toLowerCase();
    return !term || `${item.title} ${item.domain} ${item.summary} ${item.conceptsPreview.join(' ')}`.toLowerCase().includes(term);
  });

  const handleStartFromDirection = async (item: (typeof EXPLORE_COLLECTIONS)[number]) => {
    setCreatingId(item.id);
    try {
      const space = await createSpace({
        title: item.title,
        subject: item.domain,
        goal: item.summary,
        experimentKind: item.experimentKind,
      });
      showToast('Learning Space created', {
        description: `Added "${space.title}" to your workspace.`,
        tone: 'success',
      });
      navigate(`/app/learning-spaces/${space.id}`);
    } catch (err) {
      showToast('Could not create Learning Space', {
        description: err instanceof Error ? err.message : 'Please try again.',
        tone: 'error',
      });
    } finally {
      setCreatingId(null);
    }
  };

  return (
    <WorkspaceLayout
      title="Explore"
      subtitle="Editorial starting points across subjects — pick a direction and shape it into your own Learning Space."
    >
      <div className="mb-5 flex flex-col gap-4 border-b border-[var(--border-subtle)] pb-5 sm:flex-row sm:items-center sm:justify-between">
        <label className="relative block w-full sm:max-w-sm">
          <Search aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-tertiary)]" />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search subjects and ideas" aria-label="Search exploration directions" className="h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] pl-10 pr-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)]" />
        </label>
      <div className="flex flex-wrap gap-2">
        {DOMAINS.map((domain) => (
          <button
            key={domain}
            type="button"
            onClick={() => setSelectedDomain(domain)}
            className={cn(
              'rounded-full px-4 py-2 text-[14px] transition-colors cursor-pointer',
              selectedDomain === domain
                ? 'bg-[var(--bg-inverse)] text-[var(--text-inverse)] font-[450]'
                : 'bg-[var(--bg-card-neutral)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
            )}
          >
            {domain}
          </button>
        ))}
      </div>
      </div>

      {visibleItems.length === 0 ? (
        <div className="border-y border-[var(--border-subtle)] py-12 text-center text-sm text-[var(--text-secondary)]">
          No directions match “{query}”. Try another subject or search term.
        </div>
      ) : <div className="grid gap-6 md:grid-cols-2">
        {visibleItems.map((item, index) => (
          <NeutralCard key={item.id} padding="lg" className="explore-direction flex flex-col justify-between" data-index={index + 1}>
            <div>
              <GhostTag>{item.domain}</GhostTag>
              <h2 className="mt-2.5 font-serif text-[28px] font-normal leading-snug text-[var(--text-primary)]">
                {item.title}
              </h2>
              <p className="mt-3 text-[15px] leading-relaxed text-[var(--text-secondary)]">
                {item.summary}
              </p>
              <p className="mt-4 text-[13px] text-[var(--text-tertiary)]">
                Suggested for: {item.suggestedFor}
              </p>
              <div className="mt-5 flex flex-wrap gap-x-4 gap-y-1.5 border-t border-[var(--border-strong)]/60 pt-4 text-[13px] text-[var(--text-primary)]">
                {item.conceptsPreview.map((concept) => (
                  <span key={concept}>{concept}</span>
                ))}
              </div>
            </div>
            <div className="mt-6">
              <PillButton
                size="sm"
                loading={creatingId === item.id}
                onClick={() => void handleStartFromDirection(item)}
              >
                <Plus className="h-3.5 w-3.5" />
                Start Learning Space
              </PillButton>
            </div>
          </NeutralCard>
        ))}
      </div>}
    </WorkspaceLayout>
  );
}
