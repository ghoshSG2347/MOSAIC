import { useMemo, useState } from 'react';
import { Play, RotateCcw } from 'lucide-react';
import { PillButton } from '../ui/Button';
import { Toggle } from '../ui/Input';
import { cn } from '../../utils/cn';
import type { LearningSpace } from '../../types';

interface SimResponse {
  status: number;
  statusText: string;
  latencyMs: number;
  headers: Record<string, string>;
  body: string;
  teachingNote: string;
}

const HTTP_METHODS = ['GET', 'POST', 'PATCH', 'DELETE'] as const;
type HttpMethod = (typeof HTTP_METHODS)[number];

const ENDPOINTS = [
  { path: '/api/learning-spaces', label: 'Collection' },
  { path: '/api/learning-spaces/space-apis', label: 'Single resource' },
  { path: '/api/learning-spaces/private-99', label: 'Other learner’s space' },
  { path: '/api/learning-spaces/unknown', label: 'Missing ID' },
];

function simulateRequest(
  method: HttpMethod,
  endpoint: string,
  includeSessionCookie: boolean,
  hasIdempotencyKey: boolean,
  rawBody: string,
  attemptCount: number,
): SimResponse {
  const baseHeaders = {
    'content-type': 'application/json',
    'x-mosaic-simulated': 'true',
  };

  if (!includeSessionCookie) {
    return {
      status: 401,
      statusText: 'Unauthorized',
      latencyMs: 64,
      headers: baseHeaders,
      body: JSON.stringify(
        {
          error: 'authentication_required',
          message: 'No valid session cookie was attached to this request.',
        },
        null,
        2,
      ),
      teachingNote:
        '401 means the server does not know who is calling. Re-enable the session cookie toggle to verify identity first.',
    };
  }

  if (endpoint.includes('private-99')) {
    return {
      status: 403,
      statusText: 'Forbidden',
      latencyMs: 78,
      headers: baseHeaders,
      body: JSON.stringify(
        {
          error: 'insufficient_permission',
          message: 'You are signed in, but you do not own this Learning Space.',
        },
        null,
        2,
      ),
      teachingNote:
        'Notice the difference from 401: your session cookie proved who you are, so the server refuses with 403 Forbidden rather than asking you to log in again.',
    };
  }

  if (endpoint.includes('unknown')) {
    return {
      status: 404,
      statusText: 'Not Found',
      latencyMs: 52,
      headers: baseHeaders,
      body: JSON.stringify(
        {
          error: 'resource_not_found',
          message: 'No Learning Space matches the requested identifier.',
        },
        null,
        2,
      ),
      teachingNote:
        '404 signals that the path or resource ID does not exist. Clients should offer a clear way back rather than retrying automatically.',
    };
  }

  if (method === 'GET' && endpoint === '/api/learning-spaces') {
    return {
      status: 200,
      statusText: 'OK',
      latencyMs: 89,
      headers: baseHeaders,
      body: JSON.stringify(
        {
          spaces: [
            { id: 'space-apis', title: 'Understanding Web APIs', status: 'active' },
            { id: 'space-stats', title: 'Intuitive Statistics', status: 'active' },
          ],
          count: 2,
        },
        null,
        2,
      ),
      teachingNote:
        'GET is safe and idempotent: repeating it reads the same list without altering server state.',
    };
  }

  if (method === 'POST') {
    if (endpoint !== '/api/learning-spaces') {
      return {
        status: 405,
        statusText: 'Method Not Allowed',
        latencyMs: 41,
        headers: baseHeaders,
        body: JSON.stringify(
          {
            error: 'method_not_allowed',
            message: 'POST creates items on the collection path /api/learning-spaces.',
          },
          null,
          2,
        ),
        teachingNote:
          'Choose the collection URL when creating a new resource, or switch to PATCH/DELETE when acting on a single resource.',
      };
    }

    let parsed: Record<string, unknown> | null = null;
    try {
      parsed = JSON.parse(rawBody) as Record<string, unknown>;
    } catch {
      return {
        status: 400,
        statusText: 'Bad Request',
        latencyMs: 38,
        headers: baseHeaders,
        body: JSON.stringify(
          {
            error: 'invalid_json',
            message: 'Request body could not be parsed as valid JSON.',
          },
          null,
          2,
        ),
        teachingNote:
          '400 tells the caller their payload format is invalid. Fix the JSON syntax and resend.',
      };
    }

    const isDuplicateWarning = attemptCount > 1 && !hasIdempotencyKey;
    return {
      status: hasIdempotencyKey && attemptCount > 1 ? 200 : 201,
      statusText: hasIdempotencyKey && attemptCount > 1 ? 'OK (Replayed)' : 'Created',
      latencyMs: 112,
      headers: {
        ...baseHeaders,
        ...(hasIdempotencyKey ? { 'idempotency-key': 'req_demo_01' } : {}),
      },
      body: JSON.stringify(
        {
          id: hasIdempotencyKey ? 'space-idem-01' : `space-new-${attemptCount}`,
          title: parsed?.title || 'Untitled Space',
          created_copies: isDuplicateWarning ? attemptCount : 1,
        },
        null,
        2,
      ),
      teachingNote: isDuplicateWarning
        ? `Sent ${attemptCount} times without an idempotency key — a blind retry created a duplicate! Enable the idempotency key toggle and send again.`
        : hasIdempotencyKey && attemptCount > 1
          ? 'Because an idempotency key matched the prior request, the server safely replayed the original result with no duplicate.'
          : '201 Created confirms a new resource now exists. Try clicking Send again to observe retry behaviour.',
    };
  }

  if (method === 'PATCH') {
    if (endpoint === '/api/learning-spaces') {
      return {
        status: 400,
        statusText: 'Bad Request',
        latencyMs: 44,
        headers: baseHeaders,
        body: JSON.stringify(
          { error: 'missing_resource_id', message: 'Select a single resource to patch.' },
          null,
          2,
        ),
        teachingNote: 'PATCH modifies a specific resource — pick /api/learning-spaces/space-apis.',
      };
    }
    return {
      status: 200,
      statusText: 'OK',
      latencyMs: 96,
      headers: baseHeaders,
      body: JSON.stringify(
        {
          id: 'space-apis',
          updated_fields: ['title'],
          status: 'active',
        },
        null,
        2,
      ),
      teachingNote:
        'PATCH applies only the fields you send, preserving the rest of the Learning Space unchanged.',
    };
  }

  if (method === 'DELETE') {
    if (endpoint === '/api/learning-spaces') {
      return {
        status: 405,
        statusText: 'Method Not Allowed',
        latencyMs: 39,
        headers: baseHeaders,
        body: JSON.stringify(
          { error: 'method_not_allowed', message: 'Target a specific resource ID before deleting.' },
          null,
          2,
        ),
        teachingNote: 'Safety guard: collection-wide DELETE is normally disallowed.',
      };
    }
    return {
      status: 204,
      statusText: 'No Content',
      latencyMs: 74,
      headers: baseHeaders,
      body: '(empty response body)',
      teachingNote:
        '204 No Content signals deletion succeeded with no payload needed. Deleting the same ID again stays idempotent.',
    };
  }

  return {
    status: 200,
    statusText: 'OK',
    latencyMs: 82,
    headers: baseHeaders,
    body: JSON.stringify(
      {
        id: 'space-apis',
        title: 'Understanding Web APIs',
        status: 'active',
        concepts_count: 7,
      },
      null,
      2,
    ),
    teachingNote:
      'Single-resource GET returns the structured JSON representation for that Learning Space.',
  };
}

export function ApiExperimentLab({ compact = false }: { compact?: boolean }) {
  const [method, setMethod] = useState<HttpMethod>('GET');
  const [endpoint, setEndpoint] = useState(ENDPOINTS[1].path);
  const [includeCookie, setIncludeCookie] = useState(true);
  const [useIdempotencyKey, setUseIdempotencyKey] = useState(false);
  const [body, setBody] = useState('{\n  "title": "Systems Thinking",\n  "subject": "Reasoning"\n}');
  const [sendCount, setSendCount] = useState(0);
  const [response, setResponse] = useState<SimResponse | null>(() =>
    simulateRequest('GET', ENDPOINTS[1].path, true, false, '', 1),
  );

  const handleSend = () => {
    const nextCount = sendCount + 1;
    setSendCount(nextCount);
    setResponse(
      simulateRequest(method, endpoint, includeCookie, useIdempotencyKey, body, nextCount),
    );
  };

  const handleReset = () => {
    setMethod('GET');
    setEndpoint(ENDPOINTS[1].path);
    setIncludeCookie(true);
    setUseIdempotencyKey(false);
    setSendCount(0);
    setResponse(simulateRequest('GET', ENDPOINTS[1].path, true, false, '', 1));
  };

  return (
    <div className="space-y-5">
      <div className={cn('grid gap-5', compact ? 'grid-cols-1' : 'lg:grid-cols-12')}>
        {/* Request builder */}
        <div
          className={cn(
            'rounded-[20px] bg-[var(--bg-card-elevated)] border border-[var(--border-subtle)] p-5',
            !compact && 'lg:col-span-6',
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-[500] uppercase tracking-[0.06em] text-[var(--text-tertiary)]">
              Simulated request
            </span>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 text-[13px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset
            </button>
          </div>

          <div className="mt-4 flex flex-wrap gap-1.5">
            {HTTP_METHODS.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMethod(m);
                  setSendCount(0);
                }}
                className={cn(
                  'rounded-full px-3.5 py-1.5 text-[12px] font-[500] tracking-[0.02em] transition-colors cursor-pointer',
                  method === m
                    ? 'bg-[var(--bg-inverse)] text-[var(--text-inverse)]'
                    : 'bg-[var(--bg-card-neutral)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                )}
              >
                {m}
              </button>
            ))}
          </div>

          <div className="mt-4 space-y-2">
            <label
              htmlFor="sim-endpoint"
              className="block text-[13px] font-[450] text-[var(--text-secondary)]"
            >
              Endpoint
            </label>
            <select
              id="sim-endpoint"
              value={endpoint}
              onChange={(e) => {
                setEndpoint(e.target.value);
                setSendCount(0);
              }}
              className="h-11 w-full rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3.5 font-mono-code text-[13px] text-[var(--text-primary)] focus:border-[var(--text-primary)] focus:outline-none"
            >
              {ENDPOINTS.map((ep) => (
                <option key={ep.path} value={ep.path}>
                  {ep.path} ({ep.label})
                </option>
              ))}
            </select>
          </div>

          <div className="mt-4 divide-y divide-[var(--border-subtle)] border-t border-b border-[var(--border-subtle)]">
            <Toggle
              checked={includeCookie}
              onChange={setIncludeCookie}
              label="Attach session cookie"
              description="Simulate credentials: include"
            />
            {method === 'POST' ? (
              <Toggle
                checked={useIdempotencyKey}
                onChange={setUseIdempotencyKey}
                label="Include idempotency key"
                description="Prevent duplicate creation on retry"
              />
            ) : null}
          </div>

          {(method === 'POST' || method === 'PATCH') && (
            <div className="mt-4">
              <label
                htmlFor="sim-body"
                className="mb-1.5 block text-[13px] font-[450] text-[var(--text-secondary)]"
              >
                JSON payload
              </label>
              <textarea
                id="sim-body"
                value={body}
                onChange={(e) => setBody(e.target.value)}
                rows={4}
                className="w-full rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-section-alt)] p-3 font-mono-code text-[12px] leading-relaxed text-[var(--text-primary)] focus:border-[var(--text-primary)] focus:outline-none"
              />
            </div>
          )}

          <div className="mt-5 flex items-center justify-between gap-3">
            <span className="text-[12px] text-[var(--text-tertiary)]">
              Local browser simulation · no network call
            </span>
            <PillButton size="sm" onClick={handleSend}>
              <Play className="h-3.5 w-3.5" />
              Send request
            </PillButton>
          </div>
        </div>

        {/* Response inspector */}
        <div
          className={cn(
            'rounded-[20px] bg-[var(--bg-card-neutral)] p-5 flex flex-col justify-between',
            !compact && 'lg:col-span-6',
          )}
        >
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[12px] font-[500] uppercase tracking-[0.06em] text-[var(--text-tertiary)]">
                Response
              </span>
              {response ? (
                <div className="flex items-center gap-3 text-[13px]">
                  <span
                    className={cn(
                      'font-mono-code font-[500]',
                      response.status >= 400
                        ? 'text-[var(--color-sienna-brown)]'
                        : 'text-[var(--text-primary)]',
                    )}
                  >
                    {response.status} {response.statusText}
                  </span>
                  <span className="text-[var(--text-tertiary)]">{response.latencyMs} ms</span>
                </div>
              ) : null}
            </div>

            {response ? (
              <>
                <pre className="mt-4 overflow-x-auto rounded-[14px] bg-[var(--bg-card-elevated)] border border-[var(--border-subtle)] p-4 font-mono-code text-[12px] leading-relaxed text-[var(--text-primary)]">
                  {response.body}
                </pre>

                <div className="mt-4 rounded-[14px] bg-[var(--bg-card-elevated)] px-4 py-3.5">
                  <p className="text-[12px] font-[500] uppercase tracking-[0.05em] text-[var(--text-tertiary)]">
                    What to notice
                  </p>
                  <p className="mt-1.5 text-[14px] leading-relaxed text-[var(--text-primary)]">
                    {response.teachingNote}
                  </p>
                </div>
              </>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Interactive distribution outlier lab for Mathematics spaces */
function DistributionLab() {
  const [outlier, setOutlier] = useState(40);
  const baseValues = [12, 14, 15, 16, 18];

  const { mean, median, values } = useMemo(() => {
    const arr = [...baseValues, outlier].sort((a, b) => a - b);
    const sum = arr.reduce((acc, v) => acc + v, 0);
    const avg = sum / arr.length;
    const mid = (arr[2] + arr[3]) / 2;
    return { mean: avg, median: mid, values: arr };
  }, [outlier]);

  return (
    <div className="rounded-[20px] bg-[var(--bg-card-elevated)] border border-[var(--border-subtle)] p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[12px] font-[500] uppercase tracking-[0.06em] text-[var(--text-tertiary)]">
            Interactive distribution check
          </p>
          <p className="mt-1 text-[16px] font-[450] text-[var(--text-primary)]">
            Drag the sixth observation to compare how mean and median react.
          </p>
        </div>
      </div>

      <div className="mt-6">
        <div className="flex items-center justify-between text-[13px] text-[var(--text-secondary)]">
          <span>Sixth value: {outlier}</span>
          <span>Base observations: [12, 14, 15, 16, 18]</span>
        </div>
        <input
          type="range"
          min={10}
          max={200}
          value={outlier}
          onChange={(e) => setOutlier(Number(e.target.value))}
          aria-label="Sixth observation value"
          className="mt-3 w-full accent-[#17191c] cursor-pointer"
        />
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="rounded-[16px] bg-[var(--bg-card-neutral)] p-4">
          <p className="text-[13px] text-[var(--text-secondary)]">Arithmetic mean</p>
          <p className="mt-1 font-serif text-[36px] font-normal leading-none text-[var(--text-primary)]">
            {mean.toFixed(1)}
          </p>
          <p className="mt-2 text-[13px] text-[var(--text-secondary)]">
            {outlier > 60 ? 'Pulled upward by the single tail value.' : 'Still close to the cluster.'}
          </p>
        </div>
        <div className="rounded-[16px] bg-[var(--bg-card-neutral)] p-4">
          <p className="text-[13px] text-[var(--text-secondary)]">Median</p>
          <p className="mt-1 font-serif text-[36px] font-normal leading-none text-[var(--text-primary)]">
            {median.toFixed(1)}
          </p>
          <p className="mt-2 text-[13px] text-[var(--text-secondary)]">
            Anchored by middle order — resists distortion.
          </p>
        </div>
      </div>

      <div className="mt-6 relative h-14 rounded-[12px] bg-[var(--bg-section-alt)] px-4 flex items-center">
        <div className="w-full h-[1px] bg-[var(--border-strong)] relative">
          {values.map((v, i) => (
            <span
              key={`${v}-${i}`}
              style={{ left: `${(v / 205) * 100}%` }}
              className={cn(
                'absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full transition-all duration-150',
                i === values.length - 1 && outlier > 40
                  ? 'bg-[var(--color-sienna-brown)]'
                  : 'bg-[var(--text-primary)]',
              )}
              title={`Value: ${v}`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

/** Interactive scheduler time-slice lab for OS / Systems spaces */
function TradeoffLab() {
  const [quantumMs, setQuantumMs] = useState(20);
  const responsiveness = Math.max(18, Math.round(100 - quantumMs * 0.65));
  const overhead = Math.max(6, Math.round(100 / Math.sqrt(quantumMs) * 2.2));
  const effectiveThroughput = Math.max(20, 100 - overhead);

  return (
    <div className="rounded-[20px] bg-[var(--bg-card-elevated)] border border-[var(--border-subtle)] p-6">
      <p className="text-[12px] font-[500] uppercase tracking-[0.06em] text-[var(--text-tertiary)]">
        Scheduler trade-off explorer
      </p>
      <p className="mt-1 text-[16px] font-[450] text-[var(--text-primary)]">
        Adjust the CPU time slice and observe the balance between snappiness and switch cost.
      </p>

      <div className="mt-6">
        <div className="flex justify-between text-[13px] text-[var(--text-secondary)]">
          <span>Time slice: {quantumMs} ms</span>
          <span>{quantumMs < 12 ? 'Very short (frequent switching)' : quantumMs > 70 ? 'Long (batch-oriented)' : 'Balanced range'}</span>
        </div>
        <input
          type="range"
          min={2}
          max={100}
          value={quantumMs}
          onChange={(e) => setQuantumMs(Number(e.target.value))}
          aria-label="Time slice in milliseconds"
          className="mt-3 w-full accent-[#17191c] cursor-pointer"
        />
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {[
          { label: 'Interactive responsiveness', value: `${responsiveness}%`, width: responsiveness },
          { label: 'Context-switch overhead', value: `${overhead}%`, width: overhead },
          { label: 'Useful throughput', value: `${effectiveThroughput}%`, width: effectiveThroughput },
        ].map((metric) => (
          <div key={metric.label} className="rounded-[16px] bg-[var(--bg-card-neutral)] p-4">
            <p className="text-[13px] text-[var(--text-secondary)]">{metric.label}</p>
            <p className="mt-1 font-serif text-[32px] font-normal leading-none text-[var(--text-primary)]">
              {metric.value}
            </p>
            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[var(--border-strong)]">
              <div
                className="h-full rounded-full bg-[var(--text-primary)] transition-all duration-200"
                style={{ width: `${Math.min(100, metric.width)}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Interactive register switcher for Languages / Writing spaces */
function DialogueLab() {
  const [register, setRegister] = useState<'formal' | 'casual'>('formal');

  return (
    <div className="rounded-[20px] bg-[var(--bg-card-elevated)] border border-[var(--border-subtle)] p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[12px] font-[500] uppercase tracking-[0.06em] text-[var(--text-tertiary)]">
            Context & register switcher
          </p>
          <p className="mt-1 text-[16px] font-[450] text-[var(--text-primary)]">
            Compare how intent stays identical while tone shifts naturally.
          </p>
        </div>
        <div className="inline-flex rounded-full bg-[var(--bg-card-neutral)] p-1">
          {(['formal', 'casual'] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRegister(r)}
              className={cn(
                'rounded-full px-4 py-1.5 text-[13px] font-[450] capitalize transition-colors cursor-pointer',
                register === r
                  ? 'bg-[var(--bg-inverse)] text-[var(--text-inverse)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
              )}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6 rounded-[16px] bg-[var(--bg-card-neutral)] p-5">
        <p className="text-[12px] uppercase tracking-[0.05em] text-[var(--text-tertiary)]">
          {register === 'formal' ? 'Addressing a stranger · Vous' : 'Speaking with a friend · Tu'}
        </p>
        <p className="mt-2 font-serif text-[28px] font-normal leading-snug text-[var(--text-primary)]">
          {register === 'formal'
            ? '“Bonjour, excusez-moi, pourriez-vous m’indiquer la gare ?”'
            : '“Dis, tu sais où se trouve la gare ?”'}
        </p>
        <p className="mt-3 text-[14px] leading-relaxed text-[var(--text-secondary)]">
          {register === 'formal'
            ? 'Opens with a greeting ("Bonjour") and uses the conditional "pourriez-vous" to keep the request respectful and unhurried.'
            : 'Drops the formal framing and switches to "tu" with an informal opener ("Dis") that feels natural between peers.'}
        </p>
      </div>
    </div>
  );
}

export function ExperimentEnvironment({ kind }: { kind: LearningSpace['experimentKind'] }) {
  if (kind === 'distribution-lab') return <DistributionLab />;
  if (kind === 'tradeoff-lab') return <TradeoffLab />;
  if (kind === 'dialogue-lab') return <DialogueLab />;
  return <ApiExperimentLab />;
}
