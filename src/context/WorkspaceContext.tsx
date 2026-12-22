import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { DEFAULT_PREFERENCES } from '../data/demoData';
import { ApiError } from '../services/api';
import { authApi } from '../services/authApi';
import { spacesApi, type CreateSpacePayload, type UpdateSpacePayload } from '../services/spacesApi';
import { useAuth } from './AuthContext';
import { useTheme } from './ThemeContext';
import type {
  ActivityEntry,
  ConceptStatus,
  LearningSpace,
  OnboardingPayload,
  SpaceStatus,
  UserPreferences,
} from '../types';

interface WorkspaceContextValue {
  spaces: LearningSpace[];
  activity: ActivityEntry[];
  preferences: UserPreferences;
  onboardingCompleted: boolean;
  isLoading: boolean;
  error: string | null;
  refreshWorkspace: () => Promise<void>;
  createSpace: (input: CreateSpacePayload) => Promise<LearningSpace>;
  createSpaceFromOnboarding: (payload: OnboardingPayload) => Promise<LearningSpace>;
  renameSpace: (id: string, title: string) => Promise<LearningSpace>;
  updateSpace: (id: string, patch: UpdateSpacePayload) => Promise<LearningSpace>;
  setSpaceStatus: (id: string, status: SpaceStatus) => Promise<LearningSpace>;
  deleteSpace: (id: string) => Promise<void>;
  clearAllSpacesForEmptyDemo: () => Promise<void>;
  restoreDemoSpaces: () => void;
  updateConceptStatus: (spaceId: string, conceptId: string, status: ConceptStatus) => Promise<LearningSpace>;
  upsertSpace: (updated: LearningSpace) => void;
  addChallengeAttempt: (
    spaceId: string,
    challengeId: string,
    response: string,
    hintUsedCount: number,
  ) => Promise<LearningSpace>;
  recordAssessmentAnswer: (
    spaceId: string,
    questionId: string,
    optionId: string,
  ) => Promise<LearningSpace>;
  updatePreferences: (patch: Partial<UserPreferences>) => Promise<UserPreferences>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { setTheme, setDensity } = useTheme();
  const userId = user?.id ?? null;

  const [spaces, setSpaces] = useState<LearningSpace[]>([]);
  const [activity, setActivity] = useState<ActivityEntry[]>([]);
  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [onboardingCompleted, setOnboardingCompleted] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resetLocalState = useCallback(() => {
    setSpaces([]);
    setActivity([]);
    setPreferences(DEFAULT_PREFERENCES);
    setOnboardingCompleted(false);
    setError(null);
  }, []);

  const refreshWorkspace = useCallback(async () => {
    if (!userId) {
      resetLocalState();
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const [loadedSpaces, loadedActivity, loadedPrefs] = await Promise.all([
        spacesApi.list(),
        spacesApi.activity(),
        authApi.getPreferences(),
      ]);
      setSpaces(loadedSpaces);
      setActivity(loadedActivity);
      setPreferences(loadedPrefs);
      setOnboardingCompleted(loadedSpaces.length > 0);
      setTheme(loadedPrefs.theme);
      setDensity(loadedPrefs.density);
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : 'Unable to load your workspace data.';
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }, [userId, resetLocalState, setTheme, setDensity]);

  // Immediately wipe previous user's state whenever userId changes or logs out,
  // then load the newly authenticated user's real records from Neon.
  useEffect(() => {
    resetLocalState();
    if (userId) {
      void refreshWorkspace();
    }
  }, [userId, resetLocalState, refreshWorkspace]);

  const upsertSpace = useCallback((updated: LearningSpace) => {
    setSpaces((prev) => {
      const exists = prev.some((s) => s.id === updated.id);
      if (exists) {
        return prev.map((s) => (s.id === updated.id ? updated : s));
      }
      return [updated, ...prev];
    });
  }, []);

  const refreshActivityQuietly = useCallback(async () => {
    if (!userId) return;
    try {
      const latest = await spacesApi.activity();
      setActivity(latest);
    } catch {
      // Non-fatal
    }
  }, [userId]);

  const createSpace = useCallback(
    async (input: CreateSpacePayload): Promise<LearningSpace> => {
      const created = await spacesApi.create({
        title: input.title.trim(),
        subject: input.subject?.trim() || 'General',
        goal: input.goal?.trim() || '',
        familiarity: input.familiarity || 'Getting started',
        explanationStyle: input.explanationStyle || preferences.explanationStyle,
        experimentKind: input.experimentKind,
        clarificationAnswer: input.clarificationAnswer,
      });
      upsertSpace(created);
      setOnboardingCompleted(true);
      void refreshActivityQuietly();
      return created;
    },
    [preferences.explanationStyle, upsertSpace, refreshActivityQuietly],
  );

  const createSpaceFromOnboarding = useCallback(
    async (payload: OnboardingPayload): Promise<LearningSpace> => {
      const updatedPrefs = await authApi.updatePreferences({
        explanationStyle: payload.explanationStyle,
      });
      setPreferences(updatedPrefs);
      const topicLower = payload.topic.toLowerCase();
      const experimentKind: LearningSpace['experimentKind'] =
        topicLower.includes('stat') || topicLower.includes('math') || topicLower.includes('prob')
          ? 'distribution-lab'
          : topicLower.includes('lang') || topicLower.includes('french') || topicLower.includes('writ')
            ? 'dialogue-lab'
            : topicLower.includes('os') || topicLower.includes('operat') || topicLower.includes('phys')
              ? 'tradeoff-lab'
              : 'api-lab';
      return createSpace({
        title: payload.topic,
        subject: 'Personal Focus',
        goal: payload.goal,
        familiarity: payload.familiarity,
        explanationStyle: payload.explanationStyle,
        experimentKind,
      });
    },
    [createSpace],
  );

  const updateSpace = useCallback(
    async (id: string, patch: UpdateSpacePayload): Promise<LearningSpace> => {
      const updated = await spacesApi.update(id, patch);
      upsertSpace(updated);
      void refreshActivityQuietly();
      return updated;
    },
    [upsertSpace, refreshActivityQuietly],
  );

  const renameSpace = useCallback(
    async (id: string, title: string): Promise<LearningSpace> => {
      return updateSpace(id, { title: title.trim() });
    },
    [updateSpace],
  );

  const setSpaceStatus = useCallback(
    async (id: string, status: SpaceStatus): Promise<LearningSpace> => {
      return updateSpace(id, { status });
    },
    [updateSpace],
  );

  const deleteSpace = useCallback(async (id: string) => {
    await spacesApi.remove(id);
    setSpaces((prev) => prev.filter((space) => space.id !== id));
    setActivity((prev) => prev.filter((item) => item.spaceId !== id));
  }, []);

  const clearAllSpacesForEmptyDemo = useCallback(async () => {
    await spacesApi.removeAll();
    setSpaces([]);
    setActivity([]);
  }, []);

  const restoreDemoSpaces = useCallback(() => {
    // No mock spaces exist; users create real Learning Spaces persisted in Neon.
  }, []);

  const updateConceptStatus = useCallback(
    async (spaceId: string, conceptId: string, status: ConceptStatus): Promise<LearningSpace> => {
      const updated = await spacesApi.updateConceptStatus(spaceId, conceptId, status);
      upsertSpace(updated);
      void refreshActivityQuietly();
      return updated;
    },
    [upsertSpace, refreshActivityQuietly],
  );

  const addChallengeAttempt = useCallback(
    async (
      spaceId: string,
      challengeId: string,
      response: string,
      hintUsedCount: number,
    ): Promise<LearningSpace> => {
      const updated = await spacesApi.submitAttempt(spaceId, challengeId, response, hintUsedCount);
      upsertSpace(updated);
      void refreshActivityQuietly();
      return updated;
    },
    [upsertSpace, refreshActivityQuietly],
  );

  const recordAssessmentAnswer = useCallback(
    async (spaceId: string, questionId: string, optionId: string): Promise<LearningSpace> => {
      const updated = await spacesApi.recordAssessment(spaceId, questionId, optionId);
      upsertSpace(updated);
      void refreshActivityQuietly();
      return updated;
    },
    [upsertSpace, refreshActivityQuietly],
  );

  const updatePreferences = useCallback(
    async (patch: Partial<UserPreferences>): Promise<UserPreferences> => {
      const updated = await authApi.updatePreferences(patch);
      setPreferences(updated);
      setTheme(updated.theme);
      setDensity(updated.density);
      return updated;
    },
    [setTheme, setDensity],
  );

  return (
    <WorkspaceContext.Provider
      value={{
        spaces,
        activity,
        preferences,
        onboardingCompleted,
        isLoading,
        error,
        refreshWorkspace,
        createSpace,
        createSpaceFromOnboarding,
        renameSpace,
        updateSpace,
        setSpaceStatus,
        deleteSpace,
        clearAllSpacesForEmptyDemo,
        restoreDemoSpaces,
        upsertSpace,
        updateConceptStatus,
        addChallengeAttempt,
        recordAssessmentAnswer,
        updatePreferences,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error('useWorkspace must be used within WorkspaceProvider');
  }
  return ctx;
}
