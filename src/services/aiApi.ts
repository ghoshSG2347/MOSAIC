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

export const aiApi = {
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
