"""Structured schemas for MOSAIC's Subject-Aware Adaptive Learning Engine.

Core principle:
    Be strict about WHAT needs to be learned, adaptive about HOW it is learned.
"""

from typing import Any, Literal

from pydantic import BaseModel, Field

DomainKey = Literal[
    "programming_language",
    "dsa",
    "mathematics",
    "operating_systems",
    "science",
    "economics",
    "language_learning",
    "general_domain",
]

FocusType = Literal["foundation", "application", "exam-prep", "syllabus", "mastery"]
TopicImportance = Literal["essential", "recommended", "optional", "advanced"]
SourceType = Literal["curated-blueprint", "ai-generated", "hybrid"]
CompletenessStatus = Literal["blueprint-verified", "ai-expanded", "partial-unverified"]
AdaptiveTopicStatus = Literal[
    "not-started",
    "ready",
    "in-progress",
    "mastered",
    "needs-revision",
    "skipped",
]
InteractiveKind = Literal[
    "sorting-lab",
    "binary-search-lab",
    "stack-lab",
    "linked-list-lab",
    "recursion-lab",
    "calculus-graph-lab",
    "api-lab",
    "distribution-lab",
    "tradeoff-lab",
    "dialogue-lab",
]


class GoalAnalysis(BaseModel):
    raw_goal: str
    suggested_title: str
    subject_domain: str
    domain_key: DomainKey = "general_domain"
    learning_objective: str
    intended_scope: str
    required_depth: Literal["introductory", "foundational", "comprehensive", "advanced"] = "comprehensive"
    implementation_language: str | None = None
    constraints: list[str] = Field(default_factory=list)
    prerequisites: list[str] = Field(default_factory=list)
    focus_type: FocusType = "mastery"
    needs_clarification: bool = False
    clarifying_question: str | None = None
    analysis_source: Literal["ai-analyzed", "heuristic-fallback"] = "heuristic-fallback"
    reasoning_notes: list[str] = Field(default_factory=list)


class SubtopicItem(BaseModel):
    id: str
    title: str
    description: str = ""
    objectives: list[str] = Field(default_factory=list)
    source_type: SourceType = "curated-blueprint"


class CurriculumTopic(BaseModel):
    id: str
    slug: str
    title: str
    short_label: str
    description: str
    importance: TopicImportance = "essential"
    expected_depth: str = "Conceptual understanding and independent application"
    learning_objectives: list[str] = Field(default_factory=list)
    prerequisites: list[str] = Field(default_factory=list)  # topic slugs
    subtopics: list[SubtopicItem] = Field(default_factory=list)
    key_concepts: list[str] = Field(default_factory=list)
    examples_hint: str = ""
    assessment_criteria: list[str] = Field(default_factory=list)
    related_topics: list[str] = Field(default_factory=list)  # topic slugs
    interactive_kind: InteractiveKind | None = None
    source_type: SourceType = "curated-blueprint"
    track_id: str | None = None


class CurriculumModule(BaseModel):
    id: str
    slug: str
    title: str
    description: str
    order: int
    stage_label: str = "Core"
    is_core: bool = True
    topics: list[CurriculumTopic] = Field(default_factory=list)


class ApplicationTrack(BaseModel):
    id: str
    title: str
    description: str
    prerequisites: list[str] = Field(default_factory=list)
    skills_involved: list[str] = Field(default_factory=list)
    typical_applications: list[str] = Field(default_factory=list)
    modules: list[CurriculumModule] = Field(default_factory=list)


class CurriculumValidationReport(BaseModel):
    is_valid: bool
    verified_against_blueprint: bool
    total_modules: int = 0
    total_topics: int = 0
    total_subtopics: int = 0
    essential_topics: int = 0
    optional_tracks: int = 0
    duplicate_titles: list[str] = Field(default_factory=list)
    missing_essential_topics: list[str] = Field(default_factory=list)
    broken_prerequisites: list[str] = Field(default_factory=list)
    prerequisite_cycles: list[list[str]] = Field(default_factory=list)
    ordering_issues: list[str] = Field(default_factory=list)
    superficial_topics: list[str] = Field(default_factory=list)
    warnings: list[str] = Field(default_factory=list)


class CurriculumDocument(BaseModel):
    schema_version: int = 1
    subject_domain: str
    domain_key: DomainKey
    title: str
    scope_summary: str
    implementation_language: str | None = None
    completeness_status: CompletenessStatus = "partial-unverified"
    completeness_note: str = ""
    prerequisites: list[str] = Field(default_factory=list)
    modules: list[CurriculumModule] = Field(default_factory=list)
    tracks: list[ApplicationTrack] = Field(default_factory=list)
    validation_report: CurriculumValidationReport
    created_at: str
    updated_at: str


class TopicProgressState(BaseModel):
    topic_id: str
    status: AdaptiveTopicStatus = "not-started"
    skip_reason: str | None = None
    accelerated: bool = False
    mastery_score: float | None = None
    attempts_count: int = 0
    hints_used: int = 0
    last_studied_at: str | None = None
    notes: str = ""


class TerminologyItem(BaseModel):
    term: str
    definition: str


class CodeImplementationBlock(BaseModel):
    language: str
    title: str
    code: str
    memory_notes: str = ""
    complexity_time: str = ""
    complexity_space: str = ""
    dry_run: str = ""
    alternative_comparison: str = ""


class MathDerivationBlock(BaseModel):
    notation: str = ""
    definition: str = ""
    geometric_meaning: str = ""
    theorem_name: str = ""
    steps: list[str] = Field(default_factory=list)


class WorkedExample(BaseModel):
    title: str
    pattern: str = ""
    problem: str
    steps: list[str] = Field(default_factory=list)
    solution: str
    takeaway: str = ""


class CommonMistake(BaseModel):
    mistake: str
    why_wrong: str
    how_to_fix: str


class KnowledgeCheckOption(BaseModel):
    id: str
    label: str
    rationale: str


class KnowledgeCheckQuestion(BaseModel):
    id: str
    prompt: str
    options: list[KnowledgeCheckOption]
    correct_option_id: str


class ProgressivePracticeItem(BaseModel):
    level: Literal["foundational", "intermediate", "independent"] = "foundational"
    title: str
    prompt: str
    hints: list[str] = Field(default_factory=list)
    evaluation_criteria: str = ""


class LessonSection(BaseModel):
    heading: str
    body: str


class TopicLesson(BaseModel):
    topic_id: str
    topic_slug: str
    title: str
    subject_domain: str
    implementation_language: str | None = None
    learning_objectives: list[str] = Field(default_factory=list)
    prerequisites: list[str] = Field(default_factory=list)
    intuitive_intro: str = ""
    detailed_explanation: list[LessonSection] = Field(default_factory=list)
    terminology: list[TerminologyItem] = Field(default_factory=list)
    how_and_why: str = ""
    visual_representation: str | None = None
    code_implementation: CodeImplementationBlock | None = None
    math_derivation: MathDerivationBlock | None = None
    worked_examples: list[WorkedExample] = Field(default_factory=list)
    common_mistakes: list[CommonMistake] = Field(default_factory=list)
    practical_applications: list[str] = Field(default_factory=list)
    knowledge_checks: list[KnowledgeCheckQuestion] = Field(default_factory=list)
    progressive_practice: list[ProgressivePracticeItem] = Field(default_factory=list)
    independent_challenges: list[str] = Field(default_factory=list)
    mastery_criteria: list[str] = Field(default_factory=list)
    source_type: Literal["ai-generated", "curated-plus-ai"] = "ai-generated"
    quality_checks: list[str] = Field(default_factory=list)
    metadata: dict[str, Any] = Field(default_factory=dict)
