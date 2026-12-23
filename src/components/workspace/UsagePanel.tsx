import { useEffect, useMemo, useState } from 'react';
import { Activity, Clock3, Cpu, Layers3, RotateCw, Zap } from 'lucide-react';
import { SurfaceCard } from '../ui/Card';
import { aiApi, type AIUsageReport } from '../../services/aiApi';
import { ApiError } from '../../services/api';
import { useAuth } from '../../context/AuthContext';

function formatTokens(value: number) { return new Intl.NumberFormat().format(value); }

export function UsagePanel() {
  const [period, setPeriod] = useState<AIUsageReport['period']>('7d');
  const [report, setReport] = useState<AIUsageReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(Date.now());
  const [serverClockOffset, setServerClockOffset] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const { refreshSession } = useAuth();

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setReport(null);
    setError(null);
    aiApi.usage(period).then((data) => {
      if (alive) { setReport(data); setServerClockOffset(Date.parse(data.generatedAt) - Date.now()); }
    }).catch((err: unknown) => {
      if (!alive) return;
      if (err instanceof ApiError && err.status === 401) void refreshSession();
      setError(err instanceof Error ? err.message : 'Usage data could not be loaded. Please try again.');
    }).finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [period, retry, refreshSession]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const calibratedNow = now + serverClockOffset;
  const resetMs = report?.allowance.resetAt ? Math.max(0, new Date(report.allowance.resetAt).getTime() - calibratedNow) : null;
  const providerResetMs = report?.provider.resetAt ? Math.max(0, new Date(report.provider.resetAt).getTime() - calibratedNow) : null;
  const countdown = (remaining: number | null, expired: string) => {
    if (remaining === null) return 'No usage window currently active';
    if (remaining <= 0) return expired;
    const seconds = Math.floor(remaining / 1000);
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${days ? `${days}d ` : ''}${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };
  const resetText = useMemo(() => countdown(resetMs, 'Refreshing allowance…'), [resetMs]);
  const providerResetText = useMemo(() => countdown(providerResetMs, 'Updating reset…'), [providerResetMs]);

  useEffect(() => {
    const personalExpired = resetMs === 0 && Boolean(report?.allowance.resetAt);
    const providerExpired = providerResetMs === 0 && Boolean(report?.provider.resetAt);
    if (!personalExpired && !providerExpired) return;
    let alive = true;
    aiApi.usage(period).then((data) => { if (alive) { setReport(data); setServerClockOffset(Date.parse(data.generatedAt) - Date.now()); } }).catch(() => undefined);
    return () => { alive = false; };
  }, [period, report?.allowance.resetAt, report?.provider.resetAt, resetMs, providerResetMs]);

  if (loading && !report) return <section aria-live="polite" className="py-8 text-sm text-[var(--text-secondary)]">Loading usage information…</section>;
  if (!report) return <section aria-live="polite" className="max-w-xl border-t border-[var(--border-subtle)] py-6">
    <h2 className="font-serif text-[24px]">Usage data is unavailable</h2>
    <p className="mt-2 text-sm text-[var(--text-secondary)]">{error || 'Usage data could not be loaded. Please try again.'}</p>
    <button type="button" onClick={() => setRetry((value) => value + 1)} disabled={loading} className="mt-4 inline-flex min-h-10 items-center gap-2 border-b border-[var(--border-strong)] text-sm text-[var(--text-primary)] disabled:opacity-50">
      <RotateCw size={14} className={loading ? 'animate-spin' : ''} /> {loading ? 'Retrying…' : 'Retry'}
    </button>
  </section>;

  const maxBar = Math.max(1, ...report.history.daily.map((day) => day.totalTokens));
  const percent = report.allowance.usagePercent ?? 0;
  return <div className="space-y-4">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><h2 className="font-serif text-[26px]">AI usage & limits</h2><p className="mt-1 text-sm text-[var(--text-secondary)]">Provider-reported tokens and your MOSAIC allowance.</p></div>
      <div className="inline-flex rounded-full border border-[var(--border-subtle)] p-1">{(['today', '7d', '30d'] as const).map((value) => <button key={value} onClick={() => setPeriod(value)} className={`rounded-full px-3 py-1.5 text-xs capitalize ${period === value ? 'bg-[var(--bg-inverse)] text-[var(--text-inverse)]' : 'text-[var(--text-secondary)]'}`}>{value === 'today' ? 'Today' : `Last ${value}`}</button>)}</div>
    </div>

    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {[['Tokens today', formatTokens(report.today.totalTokens), `${formatTokens(report.today.inputTokens)} input · ${formatTokens(report.today.outputTokens)} output`, Zap], ['AI requests', formatTokens(report.today.requests), 'Successful requests today', Activity], ['Remaining allowance', formatTokens(report.allowance.tokensRemaining), `of ${formatTokens(report.allowance.dailyTokenLimit)} tokens · rolling 24 hours`, Layers3], ['Current plan', report.allowance.plan, `${report.provider.name} · ${report.provider.model}`, Cpu]].map(([label, value, detail, Icon]) => <SurfaceCard key={String(label)} padding="md"><div className="flex items-start justify-between"><p className="text-xs text-[var(--text-tertiary)]">{String(label)}</p><Icon className="h-4 w-4 text-[var(--text-tertiary)]"/></div><p className="mt-2 font-serif text-[25px] capitalize">{String(value)}</p><p className="mt-1 text-[11px] text-[var(--text-secondary)]">{String(detail)}</p></SurfaceCard>)}
    </div>

      <SurfaceCard padding="lg" className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-serif text-xl">MOSAIC allowance</h3><p className="mt-1 text-xs text-[var(--text-secondary)]">{formatTokens(report.allowance.tokensUsed)} / {formatTokens(report.allowance.dailyTokenLimit)} tokens in the last 24 hours</p></div><div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]"><Clock3 size={14}/><span>Next recorded usage expires in <strong className="font-medium tabular-nums text-[var(--text-primary)]">{resetText}</strong></span></div></div>
      <div className="h-2 overflow-hidden rounded-full bg-[var(--bg-card-neutral)]"><div className="h-full rounded-full bg-[var(--color-sienna-brown)] transition-[width]" style={{ width: `${percent}%` }}/></div>
      {percent >= 80 && <p className="text-xs text-[var(--color-sienna-brown)]">You’re approaching your 24-hour MOSAIC limit. Saved lessons and spaces remain available if AI access pauses.</p>}
      <div className="grid gap-2 text-xs text-[var(--text-secondary)] sm:grid-cols-3"><p>Request size: up to {formatTokens(report.allowance.maxInputTokensPerRequest)} input / {formatTokens(report.allowance.maxOutputTokensPerRequest)} output tokens</p><p>Rate: {report.allowance.requestsPerMinute} requests per minute</p><p>Active Learning Spaces: {report.spaces.currentActive} / {report.spaces.maximumActive ?? 'No configured limit'}</p></div>
    </SurfaceCard>

    <SurfaceCard padding="lg" className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div><p className="text-[10px] font-medium uppercase tracking-[.11em] text-[var(--text-tertiary)]">Google provider reset schedule</p><h3 className="mt-1 font-serif text-xl">Google Gemini API</h3><p className="mt-1 text-xs text-[var(--text-secondary)]">Configured model · {report.provider.model}</p><p className="mt-1 text-[11px] text-[var(--text-tertiary)]">Remaining provider quota: Unknown</p></div>
        <span className={`rounded-full border px-2.5 py-1 text-[11px] capitalize ${report.provider.status === 'available' ? 'border-[#718b7d]/30 bg-[#718b7d]/10 text-[#547a68]' : report.provider.status === 'rate-limited' ? 'border-[var(--color-sienna-brown)]/30 bg-[var(--color-blush-peach)]/40 text-[var(--color-sienna-brown)]' : 'border-[var(--border-subtle)] text-[var(--text-tertiary)]'}`}>Provider availability: {report.provider.status === 'rate-limited' ? 'Rate limited' : report.provider.status === 'available' ? 'Available' : 'Unknown'}</span>
      </div>
      <div className="grid gap-4 rounded-[14px] bg-[var(--bg-card-neutral)] p-4 sm:grid-cols-3">
        <div><p className="text-[10px] uppercase tracking-wider text-[var(--text-tertiary)]">Daily reset</p><p className="mt-1 text-sm text-[var(--text-primary)]">Midnight Pacific Time</p><p className="text-[11px] text-[var(--text-tertiary)]">{report.provider.resetTimezone}</p></div>
        <div><p className="text-[10px] uppercase tracking-wider text-[var(--text-tertiary)]">Next reset · your local time</p><p className="mt-1 text-sm text-[var(--text-primary)]">{new Date(report.provider.resetAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</p><p className="text-[11px] text-[var(--text-tertiary)]">{Intl.DateTimeFormat().resolvedOptions().timeZone}</p></div>
        <div><p className="text-[10px] uppercase tracking-wider text-[var(--text-tertiary)]">Countdown</p><p className="mt-1 font-mono text-sm tabular-nums text-[var(--text-primary)]">{providerResetText}</p><p className="text-[11px] text-[var(--text-tertiary)]">Daily project quota boundary</p></div>
      </div>
      <p className="text-[11px] leading-relaxed text-[var(--text-tertiary)]">Google’s exact remaining model quota is unknown to MOSAIC. Quotas are project-scoped and vary by model. A midnight reset is the documented quota boundary, not a guarantee that requests will become available. This schedule is separate from your MOSAIC rolling 24-hour allowance.</p>
    </SurfaceCard>

    <SurfaceCard padding="lg">
      <div className="flex items-center justify-between"><div><h3 className="font-serif text-xl">Token history</h3><p className="mt-1 text-xs text-[var(--text-secondary)]">Daily provider-reported input and output usage</p></div><div className="flex gap-3 text-[10px] text-[var(--text-tertiary)]"><span>● Input</span><span className="text-[#b9896b]">● Output</span></div></div>
      {report.history.daily.length === 0 ? <p className="py-12 text-center text-sm text-[var(--text-tertiary)]">No recorded AI usage in this period.</p> : <div className="mt-6 flex h-40 items-end gap-2 border-b border-[var(--border-subtle)] px-1">{report.history.daily.map((day) => <div key={day.date} className="group relative flex h-full min-w-0 flex-1 flex-col justify-end"><div className="mx-auto flex w-full max-w-8 flex-col justify-end overflow-hidden rounded-t-sm" style={{ height: `${Math.max(3, day.totalTokens / maxBar * 100)}%` }} title={`${day.date}: ${formatTokens(day.totalTokens)} tokens`}><div className="bg-[#b9896b]" style={{ height: `${day.totalTokens ? day.outputTokens / day.totalTokens * 100 : 0}%` }}/><div className="flex-1 bg-[var(--text-primary)] opacity-70"/></div><span className="mt-2 truncate text-center text-[9px] text-[var(--text-tertiary)]">{new Date(`${day.date}T00:00:00Z`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' })}</span></div>)}</div>}
    </SurfaceCard>
    <div className="grid gap-4 lg:grid-cols-2">
      <SurfaceCard padding="lg"><h3 className="font-serif text-xl">Usage by Learning Space</h3><div className="mt-3 divide-y divide-[var(--border-subtle)]">{report.history.bySpace.length ? report.history.bySpace.map((item, i) => <div key={`${item.title}-${i}`} className="flex justify-between gap-3 py-2.5 text-xs"><span className="truncate">{item.title}</span><span className="shrink-0 text-[var(--text-secondary)]">{formatTokens(item.tokens)} tokens · {item.requests} requests</span></div>) : <p className="py-8 text-center text-xs text-[var(--text-tertiary)]">No usage recorded.</p>}</div></SurfaceCard>
      <SurfaceCard padding="lg"><h3 className="font-serif text-xl">Usage by provider & model</h3><div className="mt-3 divide-y divide-[var(--border-subtle)]">{report.history.byModel.length ? report.history.byModel.map((item) => <div key={`${item.provider}-${item.model}`} className="flex justify-between gap-3 py-2.5 text-xs"><span>{item.provider} · {item.model}</span><span className="shrink-0 text-[var(--text-secondary)]">{formatTokens(item.tokens)} tokens · {item.requests} requests</span></div>) : <p className="py-8 text-center text-xs text-[var(--text-tertiary)]">No usage recorded.</p>}</div></SurfaceCard>
    </div>
  </div>;
}
