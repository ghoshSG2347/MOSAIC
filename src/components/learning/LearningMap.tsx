import { useMemo, useRef, useState } from 'react';
import { Maximize2, Minus, Plus, RotateCcw, Search, X } from 'lucide-react';
import type { ConceptNode, ConceptStatus } from '../../types';
import { cn } from '../../utils/cn';

interface LearningMapProps {
  concepts: ConceptNode[];
  selectedId: string;
  onSelect: (concept: ConceptNode) => void;
  onOpen?: (concept: ConceptNode) => void;
  compact?: boolean;
  dark?: boolean;
  className?: string;
}

const labels: Record<ConceptStatus, string> = {
  'not-started': 'Locked / later', ready: 'Ready', 'in-progress': 'In progress',
  understood: 'Understood', 'needs-practice': 'Needs practice', completed: 'Completed',
};
const tones: Record<ConceptStatus, string> = {
  'not-started': '#a6a39e', ready: '#bf815c', 'in-progress': '#c66f4c',
  understood: '#718b7d', 'needs-practice': '#a77192', completed: '#547a68',
};
const pos = (n: ConceptNode) => ({ x: 90 + n.x * 8.2, y: 65 + n.y * 5.1 });

export function LearningMap({ concepts, selectedId, onSelect, onOpen, compact = false, dark = false, className }: LearningMapProps) {
  const [hovered, setHovered] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [level, setLevel] = useState('all');
  const [status, setStatus] = useState('all');
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragId, setDragId] = useState<string | null>(null);
  const [showPanel, setShowPanel] = useState(Boolean(selectedId));
  const [points, setPoints] = useState<Record<string, { x: number; y: number }>>({});
  const pan = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const moved = useRef(false);
  const byId = useMemo(() => new Map(concepts.map((n) => [n.id, n])), [concepts]);
  const selected = byId.get(selectedId);
  const focus = hovered || selectedId;
  const neighbors = new Set([focus, ...(byId.get(focus)?.connections || []), ...concepts.filter((n) => n.connections.includes(focus)).map((n) => n.id)]);
  const filtered = concepts.filter((n) => n.title.toLowerCase().includes(query.toLowerCase()) && (level === 'all' || n.estimatedStage === level) && (status === 'all' || n.status === status));
  const stages = [...new Set(concepts.map((n) => n.estimatedStage))];
  const point = (n: ConceptNode) => points[n.id] || pos(n);
  const zoom = (delta: number) => setScale((v) => Math.max(.55, Math.min(2.1, v + delta)));
  const reset = () => { setScale(1); setOffset({ x: 0, y: 0 }); setPoints({}); };
  const fit = () => { setScale(.88); setOffset({ x: 0, y: 0 }); };
  const uniqueEdges = concepts.flatMap((n) => n.connections.map((id) => [n.id, id].sort().join('|'))).filter((e, i, all) => all.indexOf(e) === i);
  const background = dark ? '#181917' : '#f6f5f2';

  return <section className={cn('relative overflow-hidden rounded-[20px] border border-[var(--border-subtle)]', className)} style={{ background }}>
    <div className="absolute inset-0 opacity-[.42]" style={{ backgroundImage: `radial-gradient(${dark ? 'rgba(255,255,255,.14)' : 'rgba(56,52,47,.16)'} .65px, transparent .65px)`, backgroundSize: '22px 22px' }} />
    <div className="relative z-20 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)]/60 px-4 py-3">
      <div className="flex items-center gap-2 text-[12px] text-[var(--text-secondary)]"><span className="h-2 w-2 rounded-full bg-[#718b7d]" />{concepts.length} modules <span className="opacity-40">/</span> {uniqueEdges.length} connections</div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex h-8 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-card-elevated)]/80 px-3"><Search size={13} className="text-[var(--text-tertiary)]"/><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a module" className="w-[110px] bg-transparent text-[11px] outline-none placeholder:text-[var(--text-tertiary)]"/>{query && <button onClick={() => setQuery('')} aria-label="Clear search"><X size={12}/></button>}</label>
        <select aria-label="Filter by level" value={level} onChange={(e) => setLevel(e.target.value)} className="h-8 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-card-elevated)]/80 px-3 text-[11px]"><option value="all">All levels</option>{stages.map((s) => <option key={s}>{s}</option>)}</select>
        <select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)} className="h-8 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-card-elevated)]/80 px-3 text-[11px]"><option value="all">All progress</option>{Object.entries(labels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      </div>
    </div>
    <div className={cn('relative overflow-hidden', compact ? 'h-[380px]' : 'h-[480px] sm:h-[540px]')} onWheel={(e) => { e.preventDefault(); zoom(e.deltaY > 0 ? -.07 : .07); }} onPointerDown={(e) => { if (e.target === e.currentTarget) { pan.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y }; e.currentTarget.setPointerCapture(e.pointerId); moved.current = false; } }} onPointerMove={(e) => { if (dragId) { const box = e.currentTarget.getBoundingClientRect(); setPoints((p) => ({ ...p, [dragId]: { x: ((e.clientX - box.left - offset.x) / scale / box.width) * 1000, y: ((e.clientY - box.top - offset.y) / scale / box.height) * 620 } })); moved.current = true; } else if (pan.current) { moved.current = true; setOffset({ x: pan.current.ox + e.clientX - pan.current.x, y: pan.current.oy + e.clientY - pan.current.y }); } }} onPointerUp={() => { setDragId(null); pan.current = null; }}>
      <svg className="absolute inset-0 h-full w-full touch-none" viewBox="0 0 1000 620" preserveAspectRatio="xMidYMid meet" aria-label="Interactive module dependency graph">
        <g transform={`translate(${offset.x} ${offset.y}) translate(500 310) scale(${scale}) translate(-500 -310)`}>
          {uniqueEdges.map((edge) => { const [a, b] = edge.split('|'); const na = byId.get(a), nb = byId.get(b); if (!na || !nb) return null; const p1 = point(na), p2 = point(nb); const dx = p2.x - p1.x, dy = p2.y - p1.y; const bend = Math.min(74, Math.max(24, Math.hypot(dx, dy) * .14)); const active = neighbors.has(a) && neighbors.has(b); return <path key={edge} d={`M${p1.x} ${p1.y} C${p1.x + dx * .34 - dy * .08} ${p1.y + dy * .34 + bend}, ${p1.x + dx * .68 + dy * .08} ${p1.y + dy * .68 - bend}, ${p2.x} ${p2.y}`} fill="none" stroke={active ? '#bd8b6d' : dark ? 'rgba(238,233,225,.18)' : 'rgba(94,84,72,.2)'} strokeWidth={active ? 1.65 : 1.05} opacity={active ? .9 : .68} vectorEffect="non-scaling-stroke" className="transition-all duration-300"/>; })}
          {concepts.map((n, i) => { const p = point(n); const visible = filtered.includes(n); const active = neighbors.has(n.id); const r = n.isSuggestedNext ? 9.5 : i === 0 ? 9 : 7.5; const dim = (hovered || selectedId) && !active; return <g key={n.id} transform={`translate(${p.x} ${p.y})`} opacity={!visible ? .12 : dim ? .24 : 1} className="cursor-grab transition-opacity duration-300 active:cursor-grabbing" onPointerEnter={() => setHovered(n.id)} onPointerLeave={() => setHovered(null)} onPointerDown={(e) => { e.stopPropagation(); setDragId(n.id); moved.current = false; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerUp={(e) => { e.stopPropagation(); if (!moved.current) { onSelect(n); setShowPanel(true); } setDragId(null); }} onDoubleClick={() => { onSelect(n); onOpen?.(n); }}>
            {selectedId === n.id && <circle r={r + 11} fill="none" stroke={tones[n.status]} strokeOpacity=".22" strokeWidth="1" className="animate-pulse"/>}
            <circle r={r + 3} fill={background} stroke={tones[n.status]} strokeOpacity={n.status === 'not-started' ? '.42' : '.28'} strokeWidth=".7"/>
            <circle r={r} fill={n.status === 'completed' || n.status === 'understood' ? tones[n.status] : background} stroke={tones[n.status]} strokeWidth={active ? 2 : 1.35} strokeDasharray={n.status === 'not-started' ? '2 2' : undefined}/>
            {(n.status === 'completed' || n.status === 'understood') && <circle r="2" fill="#fff" opacity=".9"/>}
            <text y={r + 18} textAnchor="middle" fill={dark ? '#e9e5df' : '#383631'} fontSize="12" fontFamily="inherit" fontWeight={selectedId === n.id ? 600 : 450} paintOrder="stroke" stroke={background} strokeWidth="5" strokeLinejoin="round" className="pointer-events-none">{n.shortLabel || n.title}</text>
            {(hovered === n.id || selectedId === n.id) && (() => {
              const label = n.title.length > 27 ? `${n.title.slice(0, 25)}…` : n.title;
              const width = Math.min(194, Math.max(86, label.length * 6.4 + 14));
              return <g transform={`translate(0 ${-r - 20})`} className="pointer-events-none">
                <rect x={-width / 2} y="-14" width={width} height="23" rx="7" fill={dark ? '#282925' : '#fff'} stroke={dark ? '#454640' : '#dedbd5'}/>
                <text x="0" textAnchor="middle" y="1" fill={dark ? '#f4f1eb' : '#393731'} fontSize="10" fontWeight="550">{label}</text>
              </g>;
            })()}
          </g>; })}
        </g>
      </svg>
      <div className="absolute bottom-4 left-4 z-10 flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-elevated)]/90 p-1 shadow-sm backdrop-blur"><button onClick={() => zoom(.12)} aria-label="Zoom in" className="grid h-8 w-8 place-items-center rounded-lg hover:bg-[var(--bg-section-alt)]"><Plus size={15}/></button><button onClick={() => zoom(-.12)} aria-label="Zoom out" className="grid h-8 w-8 place-items-center rounded-lg hover:bg-[var(--bg-section-alt)]"><Minus size={15}/></button><span className="mx-1 text-[10px] tabular-nums text-[var(--text-tertiary)]">{Math.round(scale * 100)}%</span><button onClick={fit} aria-label="Fit graph to screen" className="grid h-8 w-8 place-items-center rounded-lg hover:bg-[var(--bg-section-alt)]"><Maximize2 size={14}/></button><button onClick={reset} aria-label="Reset graph" className="grid h-8 w-8 place-items-center rounded-lg hover:bg-[var(--bg-section-alt)]"><RotateCcw size={14}/></button></div>
      <div className="absolute bottom-4 right-4 z-10 hidden items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-elevated)]/85 px-3 py-2 text-[10px] text-[var(--text-tertiary)] backdrop-blur sm:flex"><span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-[#718b7d]"/>Mastered</span><span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full border border-[#bf815c]"/>In progress</span><span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full border border-dashed border-[#a6a39e]"/>Later</span><span className="border-l border-[var(--border-subtle)] pl-3">Line = prerequisite</span></div>
      {selected && showPanel && <aside className="absolute right-3 top-3 z-10 w-[min(270px,calc(100%-24px))] rounded-[15px] border border-[var(--border-subtle)] bg-[var(--bg-card-elevated)]/95 p-4 shadow-lg backdrop-blur animate-page-in"><button onClick={() => setShowPanel(false)} aria-label="Close module details" className="absolute right-3 top-3 text-[var(--text-tertiary)]"><X size={15}/></button><span className="text-[10px] uppercase tracking-[.12em] text-[var(--text-tertiary)]">{selected.estimatedStage}</span><h3 className="mt-1 pr-4 font-serif text-[19px] leading-snug text-[var(--text-primary)]">{selected.title}</h3><p className="mt-2 line-clamp-4 text-[12px] leading-relaxed text-[var(--text-secondary)]">{selected.summary}</p><div className="mt-3 flex items-center gap-2 text-[11px] text-[var(--text-secondary)]"><span className="h-2 w-2 rounded-full" style={{ background: tones[selected.status] }}/>{labels[selected.status]}</div><div className="mt-3 border-t border-[var(--border-subtle)] pt-3"><span className="text-[10px] uppercase tracking-wider text-[var(--text-tertiary)]">Prerequisites</span><p className="mt-1 text-[11px] text-[var(--text-secondary)]">{concepts.filter((n) => n.connections.includes(selected.id)).map((n) => n.title).join(' · ') || 'No prerequisites'}</p></div><button onClick={() => onOpen?.(selected)} className="mt-3 w-full rounded-full bg-[var(--text-primary)] px-3 py-2 text-[11px] font-medium text-[var(--text-inverse)]">Open module</button></aside>}
    </div>
  </section>;
}
