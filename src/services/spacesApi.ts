import { apiRequest } from './api';
import type {
  ActivityEntry,
  AdaptiveTopicStatus,
  ConceptStatus,
  ExplanationStyle,
  GoalAnalysis,
  LearningSpace,
  SpaceStatus,
  TopicLesson,
} from '../types';

export interface CreateSpacePayload {
  title: string;
  subject?: string;
  goal?: string;
  familiarity?: string;
  explanationStyle?: ExplanationStyle;
  experimentKind?: LearningSpace['experimentKind'];
  clarificationAnswer?: string;
}

export interface TopicLessonResponse {
  exists: boolean;
  lesson: TopicLesson | null;
  sourceType?: string;
  qualityChecks?: string[];
  updatedAt?: string;
}

export interface SpaceTutorResponse {
  reply: string;
  model: string;
  mode: string;
  topicId: string | null;
}

export interface UpdateSpacePayload {
  title?: string;
  subject?: string;
  goal?: string;
  familiarity?: string;
  explanationStyle?: ExplanationStyle;
  status?: SpaceStatus;
  overviewNote?: string;
}

export const spacesApi = {
  list() {
    return apiRequest<LearningSpace[]>('/api/spaces', { method: 'GET' });
  },

  get(id: string) {
    return apiRequest<LearningSpace>(`/api/spaces/${encodeURIComponent(id)}`, {
      method: 'GET',
    });
  },

  create(payload: CreateSpacePayload) {
    return apiRequest<LearningSpace>('/api/spaces', {
      method: 'POST',
      body: payload,
      timeoutMs: 45000,
    });
  },

  analyzeGoal(payload: { goal: string; subjectHint?: string; familiarity?: string }) {
    return apiRequest<GoalAnalysis>('/api/spaces/analyze-goal', {
      method: 'POST',
      body: payload,
      timeoutMs: 25000,
    });
  },

  selectTrack(spaceId: string, trackId: string | null) {
    return apiRequest<LearningSpace>(
      `/api/spaces/${encodeURIComponent(spaceId)}/track`,
      {
        method: 'PATCH',
        body: { trackId },
      },
    );
  },

  expandCurriculum(spaceId: string, instruction: string) {
    return apiRequest<LearningSpace>(
      `/api/spaces/${encodeURIComponent(spaceId)}/curriculum/expand`,
      {
        method: 'POST',
        body: { instruction },
        timeoutMs: 45000,
      },
    );
  },

  updateTopicProgress(
    spaceId: string,
    topicId: string,
    payload: { status: AdaptiveTopicStatus; skipReason?: string; notes?: string },
  ) {
    return apiRequest<LearningSpace>(
      `/api/spaces/${encodeURIComponent(spaceId)}/topics/${encodeURIComponent(topicId)}/progress`,
      {
        method: 'PATCH',
        body: payload,
      },
    );
  },

  getTopicLesson(spaceId: string, topicId: string) {
    return apiRequest<TopicLessonResponse>(
      `/api/spaces/${encodeURIComponent(spaceId)}/topics/${encodeURIComponent(topicId)}/lesson`,
      { method: 'GET' },
    );
  },

  generateTopicLesson(spaceId: string, topicId: string, regenerate = false) {
    return apiRequest<TopicLessonResponse>(
      `/api/spaces/${encodeURIComponent(spaceId)}/topics/${encodeURIComponent(topicId)}/lesson`,
      {
        method: 'POST',
        body: { regenerate },
        timeoutMs: 55000,
      },
    );
  },

  askTutor(
    spaceId: string,
    payload: { message: string; topicId?: string | null; mode?: 'socratic' | 'explain' },
  ) {
    return apiRequest<SpaceTutorResponse>(
      `/api/spaces/${encodeURIComponent(spaceId)}/tutor`,
      {
        method: 'POST',
        body: payload,
        timeoutMs: 35000,
      },
    );
  },

  update(id: string, payload: UpdateSpacePayload) {
    return apiRequest<LearningSpace>(`/api/spaces/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: payload,
    });
  },

  remove(id: string) {
    return apiRequest<void>(`/api/spaces/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  removeAll() {
    return apiRequest<void>('/api/spaces', { method: 'DELETE' });
  },

  updateConceptStatus(spaceId: string, conceptId: string, status: ConceptStatus) {
    return apiRequest<LearningSpace>(
      `/api/spaces/${encodeURIComponent(spaceId)}/concepts/${encodeURIComponent(conceptId)}`,
      {
        method: 'PATCH',
        body: { status },
      },
    );
  },

  submitAttempt(spaceId: string, challengeId: string, response: string, hintUsedCount: number) {
    return apiRequest<LearningSpace>(
      `/api/spaces/${encodeURIComponent(spaceId)}/challenges/${encodeURIComponent(challengeId)}/attempts`,
      {
        method: 'POST',
        body: { response, hintUsedCount },
      },
    );
  },

  recordAssessment(spaceId: string, questionId: string, optionId: string) {
    return apiRequest<LearningSpace>(
      `/api/spaces/${encodeURIComponent(spaceId)}/assessments/${encodeURIComponent(questionId)}/answer`,
      {
        method: 'POST',
        body: { optionId },
      },
    );
  },

  activity() {
    return apiRequest<ActivityEntry[]>('/api/activity', { method: 'GET' });
  },
};
