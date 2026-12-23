import { useEffect, useState } from 'react';
import { Send, MessageSquare } from 'lucide-react';
import { PillButton } from '../ui/Button';
import { GhostTag } from '../ui/Badge';
import { spacesApi } from '../../services/spacesApi';
import { cn } from '../../utils/cn';

interface ContextualTutorPanelProps {
  spaceId: string;
  topicId: string | null;
  topicTitle?: string;
}

interface TutorTurn {
  role: 'user' | 'tutor';
  text: string;
}

export function ContextualTutorPanel({ spaceId, topicId, topicTitle }: ContextualTutorPanelProps) {
  const [mode, setMode] = useState<'socratic' | 'explain'>('socratic');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [turns, setTurns] = useState<TutorTurn[]>([]);

  useEffect(() => {
    setTurns([]);
    setError(null);
    setInput('');
  }, [topicId]);

  const handleAsk = async () => {
    const q = input.trim();
    if (!q) return;
    setLoading(true);
    setError(null);
    setTurns((prev) => [...prev, { role: 'user', text: q }]);
    try {
      const res = await spacesApi.askTutor(spaceId, {
        message: q,
        topicId,
        mode,
      });
      setTurns((prev) => [...prev, { role: 'tutor', text: res.reply }]);
      setInput('');
    } catch (err) {
      setTurns((prev) => prev.slice(0, -1));
      setError(err instanceof Error ? err.message : 'Unable to reach AI tutor right now.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-card-elevated)] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-[var(--text-tertiary)]" />
          <span className="text-[14px] font-[500] text-[var(--text-primary)]">
            Contextual AI tutor
          </span>
          {topicTitle ? <GhostTag>{topicTitle}</GhostTag> : null}
        </div>
        <div className="inline-flex rounded-full bg-[var(--bg-card-neutral)] p-0.5 text-[12px]">
          {(['socratic', 'explain'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={cn(
                'rounded-full px-3 py-1 capitalize cursor-pointer',
                mode === m
                  ? 'bg-[var(--bg-inverse)] text-[var(--text-inverse)]'
                  : 'text-[var(--text-secondary)]',
              )}
            >
              {m === 'socratic' ? 'Hint / Socratic' : 'Explain'}
            </button>
          ))}
        </div>
      </div>

      {turns.length > 0 ? (
        <div className="max-h-[260px] overflow-y-auto space-y-2.5 pr-1">
          {turns.map((t, i) => (
            <div
              key={i}
              className={cn(
                'rounded-[14px] px-4 py-3 text-[14px] leading-relaxed whitespace-pre-line',
                t.role === 'user'
                  ? 'bg-[var(--bg-card-neutral)] text-[var(--text-primary)] ml-6'
                  : 'bg-[var(--bg-section-alt)] text-[var(--text-primary)] mr-6',
              )}
            >
              {t.text}
            </div>
          ))}
        </div>
      ) : (
        <p className="text-[13px] text-[var(--text-secondary)]">
          Ask about a step you do not follow, paste your attempt for misconception feedback, or request an alternate analogy.
        </p>
      )}

      {error ? <p className="text-[13px] text-[var(--color-sienna-brown)]">{error}</p> : null}

      <div className="flex gap-2">
        <input
          type="text"
          value={input}
          disabled={loading}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void handleAsk();
            }
          }}
          placeholder="Ask in context of this topic…"
          className="h-10 flex-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-input)] px-4 text-[14px] focus:border-[var(--text-primary)] focus:outline-none"
        />
        <PillButton size="sm" loading={loading} disabled={loading || !input.trim()} onClick={handleAsk}>
          <Send className="h-3.5 w-3.5" />
          Ask
        </PillButton>
      </div>
    </div>
  );
}
