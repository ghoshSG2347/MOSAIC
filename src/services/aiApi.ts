import { apiRequest } from './api';

export type AIMode =
  | 'concept_explainer'
  | 'socratic_tutor'
  | 'problem_generator'
  | 'answer_evaluator'
  | 'learning_guide';

export interface AIStatusResponse {
  configured: boolean;
  model: string;
  provider: string;
}

export interface AIUsageInfo {
  prompt_tokens: number;
  response_tokens: number;
  total_tokens: number;
}

export interface AIResponse {
  mode: AIMode;
  model: string;
  content: string;
  usage: AIUsageInfo;
}

export interface AIUsageReport {
  period: 'today' | '7d' | '30d';
  generatedAt: string;
  today: { inputTokens: number; outputTokens: number; totalTokens: number; requests: number; unavailableUsageRequests: number };
  allowance: { plan: string; dailyTokenLimit: number; tokensUsed: number; tokensRemaining: number; usagePercent: number | null; window: string; resetAt: string | null; requestsPerMinute: number; maxConcurrentRequestsPerProcess: number; maxInputTokensPerRequest: number; maxOutputTokensPerRequest: number };
  spaces: { currentActive: number; maximumActive: number | null };
  provider: { name: string; model: string; configured: boolean; status: 'available' | 'rate-limited' | 'unknown'; googleQuotaRemaining: number | null; quotaAvailability: 'unknown'; resetAt: string; resetTimezone: 'America/Los_Angeles'; globalSafetyLimitConfigured: boolean };
  history: {
    daily: { date: string; inputTokens: number; outputTokens: number; totalTokens: number; requests: number }[];
    bySpace: { title: string; tokens: number; requests: number }[];
    byModel: { provider: string; model: string; tokens: number; requests: number }[];
  };
}

const usageRequests = new Map<AIUsageReport['period'], Promise<AIUsageReport>>();

export const aiApi = {
  usage(period: AIUsageReport['period']) {
    const pending = usageRequests.get(period);
    if (pending) return pending;
    const request = apiRequest<AIUsageReport>(`/api/ai/usage?period=${period}`, { method: 'GET' });
    usageRequests.set(period, request);
    void request.then(
      () => { if (usageRequests.get(period) === request) usageRequests.delete(period); },
      () => { if (usageRequests.get(period) === request) usageRequests.delete(period); },
    );
    return request;
  },
  status() {
    return apiRequest<AIStatusResponse>('/api/ai/status', { method: 'GET' });
  },

  explain(payload: { topic: string; level?: string; question?: string }) {
    return apiRequest<AIResponse>('/api/ai/explain', {
      method: 'POST',
      body: payload,
      timeoutMs: 30000,
    });
  },

  hint(payload: { problem: string; learner_attempt?: string; hint_level?: number }) {
    return apiRequest<AIResponse>('/api/ai/hint', {
      method: 'POST',
      body: payload,
      timeoutMs: 30000,
    });
  },

  generateQuestion(payload: { topic: string; difficulty?: string; context?: string }) {
    return apiRequest<AIResponse>('/api/ai/generate-question', {
      method: 'POST',
      body: payload,
      timeoutMs: 30000,
    });
  },

  evaluate(payload: { problem: string; learner_answer: string; topic?: string }) {
    return apiRequest<AIResponse>('/api/ai/evaluate', {
      method: 'POST',
      body: payload,
      timeoutMs: 30000,
    });
  },

  recommend(payload: { topic: string; current_progress?: string; goal?: string }) {
    return apiRequest<AIResponse>('/api/ai/recommend', {
      method: 'POST',
      body: payload,
      timeoutMs: 30000,
    });
  },

  conversation(payload: { mode: AIMode; message: string; topic?: string }) {
    return apiRequest<AIResponse>('/api/ai/conversation', {
      method: 'POST',
      body: payload,
      timeoutMs: 30000,
    });
  },
};
