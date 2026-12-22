import { useEffect, useMemo, useState } from 'react';
import { Pause, Play, RotateCcw, SkipForward, Plus, Minus } from 'lucide-react';
import { PillButton } from '../ui/Button';
import { cn } from '../../utils/cn';
import type { InteractiveKind } from '../../types';
import { ExperimentEnvironment as LegacyExperimentEnvironment } from './ApiExperimentLab';

interface SortStep {
  array: number[];
  compare: number[];
  swap: number[];
  sorted: number[];
  note: string;
}

type SortAlgo = 'bubble' | 'selection' | 'insertion' | 'merge' | 'quick';

function generateSortSteps(initial: number[], algo: SortAlgo): SortStep[] {
  const arr = [...initial];
  const steps: SortStep[] = [
    { array: [...arr], compare: [], swap: [], sorted: [], note: `Initial array: [${arr.join(', ')}]` },
  ];
  const n = arr.length;

  if (algo === 'bubble') {
    const sorted: number[] = [];
    for (let i = 0; i < n - 1; i++) {
      let swapped = false;
      for (let j = 0; j < n - i - 1; j++) {
        steps.push({
          array: [...arr],
          compare: [j, j + 1],
          swap: [],
          sorted: [...sorted],
          note: `Compare arr[${j}]=${arr[j]} and arr[${j + 1}]=${arr[j + 1]}`,
        });
        if (arr[j] > arr[j + 1]) {
          [arr[j], arr[j + 1]] = [arr[j + 1], arr[j]];
          swapped = true;
          steps.push({
            array: [...arr],
            compare: [],
            swap: [j, j + 1],
            sorted: [...sorted],
            note: `Swap positions ${j} and ${j + 1}`,
          });
        }
      }
      sorted.push(n - i - 1);
      if (!swapped) {
        steps.push({
          array: [...arr],
          compare: [],
          swap: [],
          sorted: Array.from({ length: n }, (_, k) => k),
          note: 'No swaps in this pass — early exit triggered!',
        });
        break;
      }
    }
    steps.push({
      array: [...arr],
      compare: [],
      swap: [],
      sorted: Array.from({ length: n }, (_, k) => k),
      note: `Sorted: [${arr.join(', ')}]`,
    });
  } else if (algo === 'selection') {
    const sorted: number[] = [];
    for (let i = 0; i < n - 1; i++) {
      let minIdx = i;
      for (let j = i + 1; j < n; j++) {
        steps.push({
          array: [...arr],
          compare: [minIdx, j],
          swap: [],
          sorted: [...sorted],
          note: `Current min arr[${minIdx}]=${arr[minIdx]}, checking arr[${j}]=${arr[j]}`,
        });
        if (arr[j] < arr[minIdx]) minIdx = j;
      }
      if (minIdx !== i) {
        [arr[i], arr[minIdx]] = [arr[minIdx], arr[i]];
        steps.push({
          array: [...arr],
          compare: [],
          swap: [i, minIdx],
          sorted: [...sorted],
          note: `Swap minimum arr[${i}]=${arr[i]} into position ${i}`,
        });
      }
      sorted.push(i);
    }
    steps.push({
      array: [...arr],
      compare: [],
      swap: [],
      sorted: Array.from({ length: n }, (_, k) => k),
      note: `Sorted: [${arr.join(', ')}]`,
    });
  } else if (algo === 'insertion') {
    for (let i = 1; i < n; i++) {
      const key = arr[i];
      let j = i - 1;
      steps.push({
        array: [...arr],
        compare: [i],
        swap: [],
        sorted: Array.from({ length: i }, (_, k) => k),
        note: `Insert key=${key} from index ${i} into sorted prefix`,
      });
      while (j >= 0 && arr[j] > key) {
        arr[j + 1] = arr[j];
        steps.push({
          array: [...arr],
          compare: [j],
          swap: [j, j + 1],
          sorted: Array.from({ length: i }, (_, k) => k),
          note: `Shift arr[${j}]=${arr[j]} right to index ${j + 1}`,
        });
        j--;
      }
      arr[j + 1] = key;
      steps.push({
        array: [...arr],
        compare: [],
        swap: [j + 1],
        sorted: Array.from({ length: i + 1 }, (_, k) => k),
        note: `Place key=${key} at index ${j + 1}`,
      });
    }
    steps.push({
      array: [...arr],
      compare: [],
      swap: [],
      sorted: Array.from({ length: n }, (_, k) => k),
      note: `Sorted: [${arr.join(', ')}]`,
    });
  } else if (algo === 'merge') {
    const mergeSort = (l: number, r: number) => {
      if (l >= r) return;
      const m = Math.floor((l + r) / 2);
      mergeSort(l, m);
      mergeSort(m + 1, r);
      const left = arr.slice(l, m + 1);
      const right = arr.slice(m + 1, r + 1);
      let i = 0;
      let j = 0;
      let k = l;
      while (i < left.length && j < right.length) {
        steps.push({
          array: [...arr],
          compare: [l + i, m + 1 + j],
          swap: [],
          sorted: [],
          note: `Merge [${l}..${m}] & [${m + 1}..${r}]: compare ${left[i]} vs ${right[j]}`,
        });
        if (left[i] <= right[j]) arr[k++] = left[i++];
        else arr[k++] = right[j++];
        steps.push({
          array: [...arr],
          compare: [],
          swap: [k - 1],
          sorted: [],
          note: `Write ${arr[k - 1]} at index ${k - 1}`,
        });
      }
      while (i < left.length) {
        arr[k++] = left[i++];
        steps.push({ array: [...arr], compare: [], swap: [k - 1], sorted: [], note: `Copy remaining ${arr[k - 1]} to ${k - 1}` });
      }
      while (j < right.length) {
        arr[k++] = right[j++];
        steps.push({ array: [...arr], compare: [], swap: [k - 1], sorted: [], note: `Copy remaining ${arr[k - 1]} to ${k - 1}` });
      }
    };
    mergeSort(0, n - 1);
    steps.push({
      array: [...arr],
      compare: [],
      swap: [],
      sorted: Array.from({ length: n }, (_, k) => k),
      note: `Sorted: [${arr.join(', ')}]`,
    });
  } else {
    const quickSort = (l: number, r: number) => {
      if (l >= r) return;
      const pivot = arr[r];
      let i = l - 1;
      for (let j = l; j < r; j++) {
        steps.push({
          array: [...arr],
          compare: [j, r],
          swap: [],
          sorted: [],
          note: `Partition [${l}..${r}] pivot=${pivot}: compare arr[${j}]=${arr[j]}`,
        });
        if (arr[j] < pivot) {
          i++;
          if (i !== j) {
            [arr[i], arr[j]] = [arr[j], arr[i]];
            steps.push({
              array: [...arr],
              compare: [],
              swap: [i, j],
              sorted: [],
              note: `Swap arr[${i}] and arr[${j}] (smaller than pivot ${pivot})`,
            });
          }
        }
      }
      [arr[i + 1], arr[r]] = [arr[r], arr[i + 1]];
      const p = i + 1;
      steps.push({
        array: [...arr],
        compare: [],
        swap: [p],
        sorted: [p],
        note: `Pivot ${pivot} placed at final index ${p}`,
      });
      quickSort(l, p - 1);
      quickSort(p + 1, r);
    };
    quickSort(0, n - 1);
    steps.push({
      array: [...arr],
      compare: [],
      swap: [],
      sorted: Array.from({ length: n }, (_, k) => k),
      note: `Sorted: [${arr.join(', ')}]`,
    });
  }
  return steps;
}

function inferSortAlgo(topicSlug?: string): SortAlgo {
  if (!topicSlug) return 'bubble';
  const s = topicSlug.toLowerCase();
  if (s.includes('selection')) return 'selection';
  if (s.includes('insertion')) return 'insertion';
  if (s.includes('merge')) return 'merge';
  if (s.includes('quick')) return 'quick';
  return 'bubble';
}

function SortingLab({ topicSlug }: { topicSlug?: string }) {
  const [algo, setAlgo] = useState<SortAlgo>(() => inferSortAlgo(topicSlug));
  const [seed, setSeed] = useState<number[]>([38, 14, 52, 9, 44, 23, 61, 17]);
  const steps = useMemo(() => generateSortSteps(seed, algo), [seed, algo]);
  const [stepIdx, setStepIdx] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    setAlgo(inferSortAlgo(topicSlug));
  }, [topicSlug]);

  useEffect(() => {
    setStepIdx(0);
    setPlaying(false);
  }, [algo, seed]);

  useEffect(() => {
    if (!playing) return;
    if (stepIdx >= steps.length - 1) {
      setPlaying(false);
      return;
    }
    const t = window.setTimeout(() => setStepIdx((i) => Math.min(steps.length - 1, i + 1)), 420);
    return () => window.clearTimeout(t);
  }, [playing, stepIdx, steps.length]);

  const current = steps[stepIdx] || steps[0];
  const maxVal = Math.max(...current.array, 1);

  const shuffle = () => {
    const next = [...seed].sort(() => Math.random() - 0.5);
    setSeed(next);
  };

  return (
    <div className="rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-card-elevated)] p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[12px] font-[500] uppercase tracking-[0.06em] text-[var(--text-tertiary)]">
            Interactive Sorting Visualizer
          </p>
          <p className="mt-1 text-[16px] font-[450] text-[var(--text-primary)]">
            Step through comparisons, swaps, and intermediate array states.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(['bubble', 'selection', 'insertion', 'merge', 'quick'] as SortAlgo[]).map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => setAlgo(a)}
              className={cn(
                'rounded-full px-3 py-1.5 text-[12px] capitalize cursor-pointer transition-colors',
                algo === a
                  ? 'bg-[var(--bg-inverse)] text-[var(--text-inverse)]'
                  : 'bg-[var(--bg-card-neutral)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
              )}
            >
              {a}
            </button>
          ))}
        </div>
      </div>

      <div className="h-[210px] rounded-[16px] bg-[var(--bg-section-alt)] px-4 pb-4 pt-6 flex items-end justify-center gap-2.5">
        {current.array.map((val, idx) => {
          const isSwap = current.swap.includes(idx);
          const isComp = current.compare.includes(idx);
          const isSorted = current.sorted.includes(idx);
          return (
            <div key={idx} className="flex flex-col items-center justify-end flex-1 max-w-[54px] h-full">
              <span className="mb-1.5 text-[11px] font-mono-code text-[var(--text-secondary)]">{val}</span>
              <div
                style={{ height: `${Math.max(12, Math.round((val / maxVal) * 82))}%` }}
                className={cn(
                  'w-full rounded-t-[8px] transition-all duration-200',
                  isSwap
                    ? 'bg-[var(--color-sienna-brown)]'
                    : isComp
                      ? 'bg-[var(--text-primary)] opacity-60'
                      : isSorted
                        ? 'bg-[var(--text-primary)]'
                        : 'bg-[var(--border-strong)]',
                )}
              />
              <span className="mt-1 text-[10px] font-mono-code text-[var(--text-tertiary)]">{idx}</span>
            </div>
          );
        })}
      </div>

      <div className="rounded-[14px] bg-[var(--bg-card-neutral)] px-4 py-3 text-[14px] text-[var(--text-primary)] flex flex-wrap items-center justify-between gap-2">
        <span>{current.note}</span>
        <span className="text-[12px] font-mono-code text-[var(--text-tertiary)]">
          Step {stepIdx + 1} / {steps.length}
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <PillButton size="sm" onClick={() => setPlaying((p) => !p)}>
            {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {playing ? 'Pause' : 'Play'}
          </PillButton>
          <PillButton
            size="sm"
            variant="ghost"
            disabled={stepIdx >= steps.length - 1}
            onClick={() => setStepIdx((i) => Math.min(steps.length - 1, i + 1))}
          >
            <SkipForward className="h-3.5 w-3.5" /> Step
          </PillButton>
          <PillButton
            size="sm"
            variant="ghost"
            onClick={() => {
              setPlaying(false);
              setStepIdx(0);
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </PillButton>
        </div>
        <button
          type="button"
          onClick={shuffle}
          className="text-[13px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer underline-offset-4 hover:underline"
        >
          Shuffle array
        </button>
      </div>
    </div>
  );
}

function BinarySearchLab() {
  const arr = [4, 9, 14, 19, 24, 31, 38, 45, 53, 62, 71];
  const [target, setTarget] = useState(38);
  const steps = useMemo(() => {
    const out: { low: number; high: number; mid: number; note: string; found?: boolean }[] = [];
    let low = 0;
    let high = arr.length - 1;
    while (low <= high) {
      const mid = low + Math.floor((high - low) / 2);
      if (arr[mid] === target) {
        out.push({ low, high, mid, note: `Found ${target} at index ${mid}!`, found: true });
        break;
      } else if (arr[mid] < target) {
        out.push({
          low,
          high,
          mid,
          note: `arr[${mid}]=${arr[mid]} < ${target} → discard left half, set low = ${mid + 1}`,
        });
        low = mid + 1;
      } else {
        out.push({
          low,
          high,
          mid,
          note: `arr[${mid}]=${arr[mid]} > ${target} → discard right half, set high = ${mid - 1}`,
        });
        high = mid - 1;
      }
    }
    if (!out.some((s) => s.found)) {
      out.push({ low, high, mid: -1, note: `low (${low}) > high (${high}) — ${target} is not in the array.` });
    }
    return out;
  }, [target]);
  const [idx, setIdx] = useState(0);
  useEffect(() => setIdx(0), [target]);
  const st = steps[idx] || steps[0];

  return (
    <div className="rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-card-elevated)] p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[12px] font-[500] uppercase tracking-[0.06em] text-[var(--text-tertiary)]">
            Binary Search Boundary Explorer
          </p>
          <p className="mt-1 text-[16px] font-[450] text-[var(--text-primary)]">
            Watch low, mid, and high halve the search space each iteration.
          </p>
        </div>
        <div className="flex items-center gap-2 text-[13px]">
          <label htmlFor="bs-target" className="text-[var(--text-secondary)]">Target:</label>
          <select
            id="bs-target"
            value={target}
            onChange={(e) => setTarget(Number(e.target.value))}
            className="h-9 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 font-mono-code text-[13px]"
          >
            {[...arr, 20, 68].sort((a, b) => a - b).map((v) => (
              <option key={v} value={v}>{v}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 justify-center py-4">
        {arr.map((val, i) => {
          const outOfRange = i < st.low || i > st.high;
          const isMid = i === st.mid;
          return (
            <div key={i} className="flex flex-col items-center gap-1">
              <div
                className={cn(
                  'h-12 w-12 rounded-[12px] border flex items-center justify-center font-mono-code text-[14px] transition-all',
                  isMid && st.found
                    ? 'border-[var(--text-primary)] bg-[var(--bg-inverse)] text-[var(--text-inverse)] scale-105'
                    : isMid
                      ? 'border-[var(--color-sienna-brown)] bg-[var(--bg-card-neutral)] text-[var(--text-primary)] font-[600]'
                      : outOfRange
                        ? 'border-[var(--border-subtle)] bg-[var(--bg-section-alt)] text-[var(--text-muted)] opacity-50'
                        : 'border-[var(--border-strong)] bg-[var(--bg-card-elevated)] text-[var(--text-primary)]',
                )}
              >
                {val}
              </div>
              <span className="text-[10px] font-mono-code text-[var(--text-tertiary)]">
                {i === st.low ? 'L' : ''}{i === st.mid ? 'M' : ''}{i === st.high ? 'H' : ''} ({i})
              </span>
            </div>
          );
        })}
      </div>

      <div className="rounded-[14px] bg-[var(--bg-card-neutral)] px-4 py-3 text-[14px] flex flex-wrap items-center justify-between gap-2">
        <span>{st.note}</span>
        <span className="text-[12px] font-mono-code text-[var(--text-tertiary)]">Iteration {idx + 1} / {steps.length}</span>
      </div>

      <div className="flex items-center gap-2">
        <PillButton size="sm" disabled={idx >= steps.length - 1} onClick={() => setIdx((x) => x + 1)}>
          <SkipForward className="h-3.5 w-3.5" /> Next iteration
        </PillButton>
        <PillButton size="sm" variant="ghost" onClick={() => setIdx(0)}>
          <RotateCcw className="h-3.5 w-3.5" /> Reset
        </PillButton>
      </div>
    </div>
  );
}

function StackLab() {
  const MAX_SIZE = 6;
  const [stack, setStack] = useState<number[]>([12, 24, 36]);
  const [nextVal, setNextVal] = useState(48);
  const [msg, setMsg] = useState('LIFO stack ready (capacity 6). Try pushing until overflow or popping until underflow.');

  const push = () => {
    if (stack.length >= MAX_SIZE) {
      setMsg('Stack Overflow! Cannot push — top == capacity - 1.');
      return;
    }
    setStack((s) => [...s, nextVal]);
    setMsg(`push(${nextVal}) → top is now index ${stack.length}`);
    setNextVal((v) => v + 7);
  };

  const pop = () => {
    if (stack.length === 0) {
      setMsg('Stack Underflow! Cannot pop from an empty stack (top == -1).');
      return;
    }
    const popped = stack[stack.length - 1];
    setStack((s) => s.slice(0, -1));
    setMsg(`pop() returned ${popped} → top is now index ${stack.length - 2}`);
  };

  return (
    <div className="rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-card-elevated)] p-6 space-y-5">
      <div>
        <p className="text-[12px] font-[500] uppercase tracking-[0.06em] text-[var(--text-tertiary)]">
          Stack Operations (Push / Pop / Overflow / Underflow)
        </p>
        <p className="mt-1 text-[16px] font-[450] text-[var(--text-primary)]">
          Fixed-capacity LIFO buffer (capacity {MAX_SIZE}).
        </p>
      </div>
      <div className="flex flex-col-reverse items-center gap-2 rounded-[16px] bg-[var(--bg-section-alt)] p-5 min-h-[220px]">
        {Array.from({ length: MAX_SIZE }).map((_, slot) => {
          const val = stack[slot];
          const isTop = slot === stack.length - 1;
          return (
            <div
              key={slot}
              className={cn(
                'w-48 h-8 rounded-[10px] border flex items-center justify-between px-3 font-mono-code text-[13px]',
                val !== undefined
                  ? isTop
                    ? 'border-[var(--text-primary)] bg-[var(--bg-inverse)] text-[var(--text-inverse)]'
                    : 'border-[var(--border-strong)] bg-[var(--bg-card-elevated)] text-[var(--text-primary)]'
                  : 'border-dashed border-[var(--border-subtle)] text-[var(--text-muted)]',
              )}
            >
              <span className="text-[11px] opacity-70">[{slot}]</span>
              <span>{val !== undefined ? val : 'empty'}</span>
              <span className="text-[10px]">{isTop ? 'TOP' : ''}</span>
            </div>
          );
        })}
      </div>
      <div className="rounded-[14px] bg-[var(--bg-card-neutral)] px-4 py-3 text-[14px]">{msg}</div>
      <div className="flex flex-wrap items-center gap-2">
        <PillButton size="sm" onClick={push}><Plus className="h-3.5 w-3.5" /> push({nextVal})</PillButton>
        <PillButton size="sm" variant="ghost" onClick={pop}><Minus className="h-3.5 w-3.5" /> pop()</PillButton>
        <PillButton size="sm" variant="ghost" onClick={() => { setStack([]); setMsg('Stack cleared. top = -1.'); }}>
          <RotateCcw className="h-3.5 w-3.5" /> Clear
        </PillButton>
      </div>
    </div>
  );
}

function LinkedListLab() {
  const [nodes, setNodes] = useState<number[]>([10, 22, 35]);
  const [val, setVal] = useState(49);
  const [msg, setMsg] = useState('Singly linked list: each node stores data and a next pointer.');

  return (
    <div className="rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-card-elevated)] p-6 space-y-5">
      <div>
        <p className="text-[12px] font-[500] uppercase tracking-[0.06em] text-[var(--text-tertiary)]">
          Singly Linked List Pointer Visualizer
        </p>
        <p className="mt-1 text-[16px] font-[450] text-[var(--text-primary)]">
          Observe how head and next pointers update on insertion and deletion.
        </p>
      </div>

      <div className="overflow-x-auto rounded-[16px] bg-[var(--bg-section-alt)] p-5 flex items-center gap-2 min-h-[110px]">
        <span className="text-[12px] font-mono-code text-[var(--text-tertiary)] mr-1">head →</span>
        {nodes.length === 0 ? (
          <span className="font-mono-code text-[13px] text-[var(--text-muted)]">NULL</span>
        ) : (
          nodes.map((n, i) => (
            <div key={`${n}-${i}`} className="flex items-center gap-2 shrink-0">
              <div className="flex rounded-[12px] border border-[var(--text-primary)] bg-[var(--bg-card-elevated)] overflow-hidden font-mono-code text-[13px]">
                <span className="px-3 py-2 font-[500]">{n}</span>
                <span className="px-2.5 py-2 border-l border-[var(--border-subtle)] bg-[var(--bg-card-neutral)] text-[11px] text-[var(--text-tertiary)]">
                  next
                </span>
              </div>
              <span className="font-mono-code text-[var(--text-tertiary)]">→</span>
            </div>
          ))
        )}
        {nodes.length > 0 && <span className="font-mono-code text-[13px] text-[var(--text-tertiary)]">NULL</span>}
      </div>

      <div className="rounded-[14px] bg-[var(--bg-card-neutral)] px-4 py-3 text-[14px]">{msg}</div>
      <div className="flex flex-wrap items-center gap-2">
        <PillButton
          size="sm"
          onClick={() => {
            setNodes((s) => [val, ...s]);
            setMsg(`insertHead(${val}): newNode->next = head; head = newNode; (O(1))`);
            setVal((v) => v + 6);
          }}
        >
          Insert head ({val})
        </PillButton>
        <PillButton
          size="sm"
          variant="ghost"
          onClick={() => {
            setNodes((s) => [...s, val]);
            setMsg(`insertTail(${val}): traverse to tail and link tail->next = newNode; (O(n) without tail ptr)`);
            setVal((v) => v + 6);
          }}
        >
          Insert tail ({val})
        </PillButton>
        <PillButton
          size="sm"
          variant="ghost"
          onClick={() => {
            if (!nodes.length) {
              setMsg('List is empty — nothing to delete.');
              return;
            }
            const removed = nodes[0];
            setNodes((s) => s.slice(1));
            setMsg(`deleteHead(): freed node ${removed} and shifted head = head->next.`);
          }}
        >
          Delete head
        </PillButton>
      </div>
    </div>
  );
}

function RecursionLab() {
  const [n, setN] = useState(4);
  const frames = useMemo(() => {
    const out: { depth: number; label: string; action: 'push' | 'pop'; value?: number }[] = [];
    const fact = (k: number): number => {
      out.push({ depth: n - k, label: `factorial(${k})`, action: 'push' });
      if (k <= 1) {
        out.push({ depth: n - k, label: `factorial(${k}) → 1 (base case)`, action: 'pop', value: 1 });
        return 1;
      }
      const res = k * fact(k - 1);
      out.push({ depth: n - k, label: `factorial(${k}) → ${k} × ${res / k} = ${res}`, action: 'pop', value: res });
      return res;
    };
    fact(n);
    return out;
  }, [n]);

  const [step, setStep] = useState(0);
  useEffect(() => setStep(0), [n]);

  const activeStack: string[] = [];
  for (let i = 0; i <= step; i++) {
    const f = frames[i];
    if (!f) continue;
    if (f.action === 'push') activeStack.push(f.label);
    else activeStack.pop();
  }

  return (
    <div className="rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-card-elevated)] p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[12px] font-[500] uppercase tracking-[0.06em] text-[var(--text-tertiary)]">
            Recursion Call Stack Visualizer
          </p>
          <p className="mt-1 text-[16px] font-[450] text-[var(--text-primary)]">
            Trace stack frame pushes and base-case unwinding for factorial(n).
          </p>
        </div>
        <select
          aria-label="Choose n"
          value={n}
          onChange={(e) => setN(Number(e.target.value))}
          className="h-9 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 text-[13px] font-mono-code"
        >
          {[2, 3, 4, 5].map((k) => <option key={k} value={k}>n = {k}</option>)}
        </select>
      </div>

      <div className="flex flex-col-reverse items-center gap-2 rounded-[16px] bg-[var(--bg-section-alt)] p-5 min-h-[180px]">
        {activeStack.length === 0 ? (
          <span className="text-[13px] text-[var(--text-tertiary)]">Call stack unwound — execution complete.</span>
        ) : (
          activeStack.map((lbl, i) => (
            <div
              key={`${lbl}-${i}`}
              className="w-60 rounded-[10px] border border-[var(--text-primary)] bg-[var(--bg-card-elevated)] px-4 py-2 text-center font-mono-code text-[13px]"
            >
              {lbl}
            </div>
          ))
        )}
      </div>
      <div className="rounded-[14px] bg-[var(--bg-card-neutral)] px-4 py-3 text-[14px] font-mono-code">
        {frames[step]?.label}
      </div>
      <div className="flex items-center gap-2">
        <PillButton size="sm" disabled={step >= frames.length - 1} onClick={() => setStep((s) => s + 1)}>
          <SkipForward className="h-3.5 w-3.5" /> Next frame
        </PillButton>
        <PillButton size="sm" variant="ghost" onClick={() => setStep(0)}>
          <RotateCcw className="h-3.5 w-3.5" /> Reset
        </PillButton>
      </div>
    </div>
  );
}

function CalculusGraphLab() {
  const [fnKey, setFnKey] = useState<'quad' | 'cubic' | 'sin'>('quad');
  const [x0, setX0] = useState(1.0);
  const [dx, setDx] = useState(1.2);

  const f = (x: number) =>
    fnKey === 'quad' ? x * x : fnKey === 'cubic' ? 0.3 * x * x * x - x : 2.5 * Math.sin(x);
  const df = (x: number) =>
    fnKey === 'quad' ? 2 * x : fnKey === 'cubic' ? 0.9 * x * x - 1 : 2.5 * Math.cos(x);

  const y0 = f(x0);
  const x1 = x0 + dx;
  const y1 = f(x1);
  const secantSlope = dx === 0 ? df(x0) : (y1 - y0) / dx;
  const tangentSlope = df(x0);

  // SVG coord mapping: x in [-4, 4] -> [20, 380], y in [-4, 8] -> [210, 20]
  const mapX = (x: number) => 20 + ((x + 4) / 8) * 360;
  const mapY = (y: number) => 210 - ((y + 4) / 12) * 190;

  const curvePath = useMemo(() => {
    const pts: string[] = [];
    for (let x = -4; x <= 4; x += 0.1) {
      const y = f(x);
      if (y >= -6 && y <= 10) {
        pts.push(`${pts.length === 0 ? 'M' : 'L'} ${mapX(x).toFixed(1)} ${mapY(y).toFixed(1)}`);
      }
    }
    return pts.join(' ');
  }, [fnKey]);

  const txA = x0 - 2;
  const txB = x0 + 2;

  return (
    <div className="rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-card-elevated)] p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[12px] font-[500] uppercase tracking-[0.06em] text-[var(--text-tertiary)]">
            Interactive Secant → Tangent Derivative Explorer
          </p>
          <p className="mt-1 text-[16px] font-[450] text-[var(--text-primary)]">
            Shrink Δx toward 0 and watch the average rate of change converge to f′(x₀).
          </p>
        </div>
        <div className="flex gap-1.5">
          {([['quad', 'f(x) = x²'], ['cubic', 'f(x) = 0.3x³ − x'], ['sin', 'f(x) = 2.5 sin(x)']] as const).map(
            ([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setFnKey(k)}
                className={cn(
                  'rounded-full px-3 py-1.5 text-[12px] font-mono-code cursor-pointer',
                  fnKey === k
                    ? 'bg-[var(--bg-inverse)] text-[var(--text-inverse)]'
                    : 'bg-[var(--bg-card-neutral)] text-[var(--text-secondary)]',
                )}
              >
                {lbl}
              </button>
            ),
          )}
        </div>
      </div>

      <svg viewBox="0 0 400 230" className="w-full max-h-[260px] rounded-[16px] bg-[var(--bg-section-alt)]">
        {/* Axes */}
        <line x1="20" y1={mapY(0)} x2="380" y2={mapY(0)} stroke="var(--border-strong)" strokeWidth="1" />
        <line x1={mapX(0)} y1="15" x2={mapX(0)} y2="215" stroke="var(--border-strong)" strokeWidth="1" />
        {/* Curve */}
        <path d={curvePath} fill="none" stroke="var(--text-primary)" strokeWidth="2.2" />
        {/* Tangent line */}
        <line
          x1={mapX(txA)}
          y1={mapY(y0 + tangentSlope * (txA - x0))}
          x2={mapX(txB)}
          y2={mapY(y0 + tangentSlope * (txB - x0))}
          stroke="var(--text-tertiary)"
          strokeDasharray="4 3"
          strokeWidth="1.5"
        />
        {/* Secant line */}
        <line
          x1={mapX(x0)}
          y1={mapY(y0)}
          x2={mapX(x1)}
          y2={mapY(y1)}
          stroke="var(--color-sienna-brown)"
          strokeWidth="2"
        />
        <circle cx={mapX(x0)} cy={mapY(y0)} r="4.5" fill="var(--text-primary)" />
        <circle cx={mapX(x1)} cy={mapY(y1)} r="4" fill="var(--color-sienna-brown)" />
      </svg>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-[13px] text-[var(--text-secondary)]">
          Point x₀ = <span className="font-mono-code text-[var(--text-primary)]">{x0.toFixed(2)}</span>
          <input
            type="range"
            min={-2.5}
            max={2.5}
            step={0.1}
            value={x0}
            onChange={(e) => setX0(Number(e.target.value))}
            className="mt-2 w-full accent-[#17191c]"
          />
        </label>
        <label className="block text-[13px] text-[var(--text-secondary)]">
          Step Δx = <span className="font-mono-code text-[var(--text-primary)]">{dx.toFixed(2)}</span>
          <input
            type="range"
            min={0.05}
            max={2.0}
            step={0.05}
            value={dx}
            onChange={(e) => setDx(Number(e.target.value))}
            className="mt-2 w-full accent-[#17191c]"
          />
        </label>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-[14px] bg-[var(--bg-card-neutral)] p-3.5">
          <p className="text-[12px] text-[var(--text-tertiary)]">Secant slope (avg rate)</p>
          <p className="mt-1 font-serif text-[26px] text-[var(--color-sienna-brown)]">{secantSlope.toFixed(3)}</p>
        </div>
        <div className="rounded-[14px] bg-[var(--bg-card-neutral)] p-3.5">
          <p className="text-[12px] text-[var(--text-tertiary)]">Exact derivative f′(x₀)</p>
          <p className="mt-1 font-serif text-[26px] text-[var(--text-primary)]">{tangentSlope.toFixed(3)}</p>
        </div>
        <div className="rounded-[14px] bg-[var(--bg-card-neutral)] p-3.5">
          <p className="text-[12px] text-[var(--text-tertiary)]">Approximation error</p>
          <p className="mt-1 font-serif text-[26px] text-[var(--text-primary)]">
            {Math.abs(secantSlope - tangentSlope).toFixed(3)}
          </p>
        </div>
      </div>
    </div>
  );
}

export function TopicInteractiveLab({ kind, topicSlug }: { kind: InteractiveKind; topicSlug?: string }) {
  if (kind === 'sorting-lab') return <SortingLab topicSlug={topicSlug} />;
  if (kind === 'binary-search-lab') return <BinarySearchLab />;
  if (kind === 'stack-lab') return <StackLab />;
  if (kind === 'linked-list-lab') return <LinkedListLab />;
  if (kind === 'recursion-lab') return <RecursionLab />;
  if (kind === 'calculus-graph-lab') return <CalculusGraphLab />;
  return <LegacyExperimentEnvironment kind={kind} />;
}
