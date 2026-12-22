export type PlanId = 'free' | 'plus' | 'pro' | 'teams';

export interface User {
  id: string;
  fullName: string;
  email: string;
  username?: string;
  bio?: string;
  interests: string[];
  plan: PlanId;
  planModalDismissed: boolean;
  emailVerified: boolean;
  createdAt: string;
}

export type ThemeMode = 'light' | 'dark' | 'system';
export type LayoutDensity = 'comfortable' | 'compact';
export type ExplanationStyle = 'intuition-first' | 'structured' | 'example-led' | 'concise';
export type DifficultyPreference = 'foundational' | 'balanced' | 'challenging';

export interface UserPreferences {
  language: string;
  explanationStyle: ExplanationStyle;
  preferredDifficulty: DifficultyPreference;
  theme: ThemeMode;
  density: LayoutDensity;
  notifications: {
    learningReminders: boolean;
    progressUpdates: boolean;
    productAnnouncements: boolean;
    securityAlerts: boolean;
  };
  reminderCadence: 'daily' | 'weekdays' | 'weekly' | 'off';
}

export type ConceptStatus =
  | 'not-started'
  | 'ready'
  | 'in-progress'
  | 'understood'
  | 'needs-practice'
  | 'completed';

export interface ConceptNode {
  id: string;
  title: string;
  shortLabel: string;
  summary: string;
  status: ConceptStatus;
  x: number; // percentage 0..100 inside SVG/canvas
  y: number; // percentage 0..100
  connections: string[]; // target node IDs
  estimatedStage: string;
  explanation: string[];
  keyExample: {
    label: string;
    content: string;
    note: string;
  };
  relatedQuestions: string[];
  isSuggestedNext?: boolean;
}

export interface ChallengeAttempt {
  id: string;
  timestamp: string;
  response: string;
  feedback: string;
  hintUsedCount: number;
  outcome: 'needs-revision' | 'partial' | 'demonstrated';
}

export interface ChallengeItem {
  id: string;
  conceptId: string;
  title: string;
  prompt: string;
  contextNote?: string;
  placeholder: string;
  hints: string[];
  sampleKeywords: string[];
  guidedFeedback: {
    strong: string;
    partial: string;
    revise: string;
  };
  nextStep: string;
  attempts: ChallengeAttempt[];
}

export interface AssessmentQuestion {
  id: string;
  conceptId: string;
  type: 'diagnostic' | 'topic-check' | 'synthesis';
  prompt: string;
  options: {
    id: string;
    label: string;
    rationale: string;
  }[];
  correctOptionId: string;
}

export type SpaceStatus = 'active' | 'completed' | 'archived';

export type InteractiveKind =
  | 'sorting-lab'
  | 'binary-search-lab'
  | 'stack-lab'
  | 'linked-list-lab'
  | 'recursion-lab'
  | 'calculus-graph-lab'
  | 'api-lab'
  | 'distribution-lab'
  | 'tradeoff-lab'
  | 'dialogue-lab';

export type AdaptiveTopicStatus =
  | 'not-started'
  | 'ready'
  | 'in-progress'
  | 'mastered'
  | 'needs-revision'
  | 'skipped';

export interface GoalAnalysis {
  raw_goal: string;
  suggested_title: string;
  subject_domain: string;
  domain_key: string;
  learning_objective: string;
  intended_scope: string;
  required_depth: string;
  implementation_language: string | null;
  constraints: string[];
  prerequisites: string[];
  focus_type: string;
  needs_clarification: boolean;
  clarifying_question: string | null;
  analysis_source: 'ai-analyzed' | 'heuristic-fallback';
  reasoning_notes: string[];
}

export interface SubtopicItem {
  id: string;
  title: string;
  description: string;
  objectives: string[];
  source_type: 'curated-blueprint' | 'ai-generated' | 'hybrid';
}

export interface CurriculumTopic {
  id: string;
  slug: string;
  title: string;
  short_label: string;
  description: string;
  importance: 'essential' | 'recommended' | 'optional' | 'advanced';
  expected_depth: string;
  learning_objectives: string[];
  prerequisites: string[];
  subtopics: SubtopicItem[];
  key_concepts: string[];
  examples_hint: string;
  assessment_criteria: string[];
  related_topics: string[];
  interactive_kind: InteractiveKind | null;
  source_type: 'curated-blueprint' | 'ai-generated' | 'hybrid';
  track_id: string | null;
}

export interface CurriculumModule {
  id: string;
  slug: string;
  title: string;
  description: string;
  order: number;
  stage_label: string;
  is_core: boolean;
  topics: CurriculumTopic[];
}

export interface ApplicationTrack {
  id: string;
  title: string;
  description: string;
  prerequisites: string[];
  skills_involved: string[];
  typical_applications: string[];
  modules: CurriculumModule[];
}

export interface CurriculumValidationReport {
  is_valid: boolean;
  verified_against_blueprint: boolean;
  total_modules: number;
  total_topics: number;
  total_subtopics: number;
  essential_topics: number;
  optional_tracks: number;
  duplicate_titles: string[];
  missing_essential_topics: string[];
  broken_prerequisites: string[];
  prerequisite_cycles: string[][];
  ordering_issues: string[];
  superficial_topics: string[];
  warnings: string[];
}

export interface CurriculumDocument {
  schema_version: number;
  subject_domain: string;
  domain_key: string;
  title: string;
  scope_summary: string;
  implementation_language: string | null;
  completeness_status: 'blueprint-verified' | 'ai-expanded' | 'partial-unverified';
  completeness_note: string;
  prerequisites: string[];
  modules: CurriculumModule[];
  tracks: ApplicationTrack[];
  validation_report: CurriculumValidationReport;
  created_at: string;
  updated_at: string;
}

export interface TopicProgressState {
  topic_id: string;
  status: AdaptiveTopicStatus;
  skip_reason: string | null;
  accelerated: boolean;
  mastery_score: number | null;
  attempts_count: number;
  hints_used: number;
  last_studied_at: string | null;
  notes: string;
}

export interface TopicLesson {
  topic_id: string;
  topic_slug: string;
  title: string;
  subject_domain: string;
  implementation_language: string | null;
  learning_objectives: string[];
  prerequisites: string[];
  intuitive_intro: string;
  detailed_explanation: { heading: string; body: string }[];
  terminology: { term: string; definition: string }[];
  how_and_why: string;
  visual_representation: string | null;
  code_implementation: {
    language: string;
    title: string;
    code: string;
    memory_notes: string;
    complexity_time: string;
    complexity_space: string;
    dry_run: string;
    alternative_comparison: string;
  } | null;
  math_derivation: {
    notation: string;
    definition: string;
    geometric_meaning: string;
    theorem_name: string;
    steps: string[];
  } | null;
  worked_examples: {
    title: string;
    pattern: string;
    problem: string;
    steps: string[];
    solution: string;
    takeaway: string;
  }[];
  common_mistakes: { mistake: string; why_wrong: string; how_to_fix: string }[];
  practical_applications: string[];
  knowledge_checks: {
    id: string;
    prompt: string;
    options: { id: string; label: string; rationale: string }[];
    correct_option_id: string;
  }[];
  progressive_practice: {
    level: 'foundational' | 'intermediate' | 'independent';
    title: string;
    prompt: string;
    hints: string[];
    evaluation_criteria: string;
  }[];
  independent_challenges: string[];
  mastery_criteria: string[];
  source_type: 'ai-generated' | 'curated-plus-ai';
  quality_checks: string[];
}

export interface LearningSpace {
  id: string;
  title: string;
  subject: string;
  goal: string;
  familiarity: string;
  explanationStyle: ExplanationStyle;
  status: SpaceStatus;
  lastActivity: string;
  experimentKind: InteractiveKind;
  overviewNote: string;
  concepts: ConceptNode[];
  challenges: ChallengeItem[];
  assessments: AssessmentQuestion[];
  demonstratedSkills: string[];
  uncertainAreas: string[];
  completedAssessmentIds: Record<string, string>; // questionId -> selectedOptionId
  goalAnalysis?: GoalAnalysis | null;
  curriculum?: CurriculumDocument | null;
  learningPath?: Record<string, TopicProgressState>;
  selectedTrackId?: string | null;
  curriculumVersion?: number;
  generatedLessonTopicIds?: string[];
}

export interface ActivityEntry {
  id: string;
  spaceId: string;
  spaceTitle: string;
  action: string;
  detail: string;
  timestamp: string;
  kind: 'learn' | 'explore' | 'experiment' | 'solve' | 'assess' | 'system';
}

export interface OnboardingPayload {
  topic: string;
  familiarity: string;
  goal: string;
  explanationStyle: ExplanationStyle;
  startMode: 'diagnostic' | 'space';
}
