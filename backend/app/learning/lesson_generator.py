"""Subject-adapted, topic-specific lesson generator backed by Gemini structured JSON."""

from typing import Any

from app.ai.client import generate_json
from app.ai.usage import tracked_json
from app.models.models import User
from sqlalchemy.orm import Session
from app.learning.schemas import (
    CodeImplementationBlock,
    CommonMistake,
    CurriculumTopic,
    KnowledgeCheckOption,
    KnowledgeCheckQuestion,
    LessonSection,
    MathDerivationBlock,
    ProgressivePracticeItem,
    TerminologyItem,
    TopicLesson,
    WorkedExample,
)
from app.learning.validator import validate_lesson

_LESSON_SYSTEM_PROMPT = """You are MOSAIC's Subject-Specific Master Educator.
Generate a thorough, technically accurate, genuinely educational lesson for ONE specific topic.
Avoid generic fluff, repetitive introductions, and superficial summaries.
Adapt the structure to the subject:
- If DSA with C: MUST include clean, compilable C code in `code_implementation` with pointers/structs/malloc/free where relevant, explicit `memory_notes`, `complexity_time`, `complexity_space`, step-by-step `dry_run` on a small concrete array/input, and `alternative_comparison`.
- If Programming (e.g., Python): MUST include idiomatic executable code in `code_implementation` with edge cases and explanation.
- If Mathematics (e.g., Calculus): MUST include `math_derivation` with notation, formal definition, geometric meaning, theorem name (if applicable), and rigorous step-by-step derivation, plus worked examples covering DIFFERENT problem patterns.
- Always include honest `common_mistakes`, interactive `knowledge_checks`, `progressive_practice` (foundational -> intermediate -> independent), and `mastery_criteria`.

Return ONLY valid JSON matching this schema:
{
  "intuitive_intro": "clear, engaging intuition connecting to what the learner already knows",
  "detailed_explanation": [
    {"heading": "Specific conceptual heading", "body": "In-depth, clear teaching prose with concrete detail."}
  ],
  "terminology": [
    {"term": "Term", "definition": "Precise definition"}
  ],
  "how_and_why": "Deep explanation of the underlying mechanism and why it works (or fails).",
  "visual_representation": "Optional clean ASCII diagram or structured visual trace, or null",
  "code_implementation": {
    "language": "C or Python or ...",
    "title": "Short title",
    "code": "Full clean implementation with comments",
    "memory_notes": "Stack/heap, pointers, mutability, or allocation notes",
    "complexity_time": "Best / Average / Worst with brief reason",
    "complexity_space": "Auxiliary space with brief reason",
    "dry_run": "Step-by-step trace on a concrete small input",
    "alternative_comparison": "How this compares to alternative approaches"
  },
  "math_derivation": {
    "notation": "Mathematical symbols used",
    "definition": "Formal definition",
    "geometric_meaning": "Geometric / physical intuition",
    "theorem_name": "Theorem or rule name if applicable",
    "steps": ["Step 1...", "Step 2..."]
  },
  "worked_examples": [
    {
      "title": "Example title",
      "pattern": "Problem pattern label",
      "problem": "Concrete problem statement",
      "steps": ["Step 1", "Step 2"],
      "solution": "Final answer",
      "takeaway": "Key lesson from this example"
    }
  ],
  "common_mistakes": [
    {"mistake": "What learners get wrong", "why_wrong": "Underlying misconception", "how_to_fix": "Correct mental model"}
  ],
  "practical_applications": ["Real application 1", "Real application 2"],
  "knowledge_checks": [
    {
      "id": "kc-1",
      "prompt": "Conceptual check question",
      "options": [
        {"id": "a", "label": "Option A", "rationale": "Why right or wrong"},
        {"id": "b", "label": "Option B", "rationale": "Why right or wrong"},
        {"id": "c", "label": "Option C", "rationale": "Why right or wrong"}
      ],
      "correct_option_id": "b"
    }
  ],
  "progressive_practice": [
    {
      "level": "foundational | intermediate | independent",
      "title": "Exercise title",
      "prompt": "Exercise prompt (DO NOT reveal the full solution)",
      "hints": ["Gentle hint 1", "Stronger hint 2"],
      "evaluation_criteria": "What a correct solution demonstrates"
    }
  ],
  "independent_challenges": ["Open-ended challenge without hints"],
  "mastery_criteria": ["Specific verifiable skill 1", "Specific verifiable skill 2"]
}
Set `code_implementation` to null for non-programming subjects (like pure Calculus).
Set `math_derivation` to null when no formal math derivation applies."""


def generate_topic_lesson(
    *,
    topic: CurriculumTopic,
    module_title: str,
    subject_domain: str,
    domain_key: str,
    implementation_language: str | None,
    explanation_style: str = "intuition-first",
    familiarity: str = "Getting started",
    db: Session | None = None,
    user: User | None = None,
    space_id: Any = None,
) -> tuple[TopicLesson, dict[str, int | None]]:
    """Generate a rich, subject-adapted TopicLesson via Gemini and validate quality."""
    subtopics_str = ", ".join(s.title for s in topic.subtopics) or "None specified"
    prompt = (
        f"Subject domain: {subject_domain} (domain_key: {domain_key})\n"
        f"Module: {module_title}\n"
        f"Topic: {topic.title}\n"
        f"Topic description: {topic.description}\n"
        f"Subtopics to cover: {subtopics_str}\n"
        f"Learning objectives: {'; '.join(topic.learning_objectives)}\n"
        f"Key concepts: {', '.join(topic.key_concepts)}\n"
        f"Prerequisites: {', '.join(topic.prerequisites) or 'none'}\n"
        f"Implementation language: {implementation_language or 'not applicable'}\n"
        f"Learner preferred explanation style (HOW to teach, never omit WHAT): {explanation_style}\n"
        f"Learner familiarity: {familiarity}\n"
    )

    if db is not None and user is not None:
        data, usage = tracked_json(db, user, "topic_lesson", _LESSON_SYSTEM_PROMPT, prompt,
            temperature=0.3, request_timeout_seconds=32.0, total_timeout_seconds=50.0,
            max_output_tokens=8192, space_id=space_id)
    else:
        data, usage = generate_json(
            _LESSON_SYSTEM_PROMPT,
            prompt,
            temperature=0.3,
            request_timeout_seconds=32.0,
            total_timeout_seconds=50.0,
            max_output_tokens=8192,
        )

    # Parse optional code block
    code_block: CodeImplementationBlock | None = None
    raw_code = data.get("code_implementation")
    if isinstance(raw_code, dict) and str(raw_code.get("code") or "").strip():
        code_block = CodeImplementationBlock(
            language=str(raw_code.get("language") or implementation_language or "text"),
            title=str(raw_code.get("title") or f"{topic.short_label} Implementation"),
            code=str(raw_code.get("code")),
            memory_notes=str(raw_code.get("memory_notes") or ""),
            complexity_time=str(raw_code.get("complexity_time") or ""),
            complexity_space=str(raw_code.get("complexity_space") or ""),
            dry_run=str(raw_code.get("dry_run") or ""),
            alternative_comparison=str(raw_code.get("alternative_comparison") or ""),
        )

    # Parse optional math derivation block
    math_block: MathDerivationBlock | None = None
    raw_math = data.get("math_derivation")
    if isinstance(raw_math, dict) and (raw_math.get("definition") or raw_math.get("steps")):
        math_block = MathDerivationBlock(
            notation=str(raw_math.get("notation") or ""),
            definition=str(raw_math.get("definition") or ""),
            geometric_meaning=str(raw_math.get("geometric_meaning") or ""),
            theorem_name=str(raw_math.get("theorem_name") or ""),
            steps=[str(s) for s in (raw_math.get("steps") or [])],
        )

    detailed = [
        LessonSection(heading=str(s.get("heading") or "Explanation"), body=str(s.get("body") or ""))
        for s in (data.get("detailed_explanation") or [])
        if isinstance(s, dict) and str(s.get("body") or "").strip()
    ]
    terminology = [
        TerminologyItem(term=str(t.get("term") or ""), definition=str(t.get("definition") or ""))
        for t in (data.get("terminology") or [])
        if isinstance(t, dict) and str(t.get("term") or "").strip()
    ]
    examples = [
        WorkedExample(
            title=str(ex.get("title") or "Worked Example"),
            pattern=str(ex.get("pattern") or ""),
            problem=str(ex.get("problem") or ""),
            steps=[str(st) for st in (ex.get("steps") or [])],
            solution=str(ex.get("solution") or ""),
            takeaway=str(ex.get("takeaway") or ""),
        )
        for ex in (data.get("worked_examples") or [])
        if isinstance(ex, dict) and (ex.get("problem") or ex.get("solution"))
    ]
    mistakes = [
        CommonMistake(
            mistake=str(m.get("mistake") or ""),
            why_wrong=str(m.get("why_wrong") or ""),
            how_to_fix=str(m.get("how_to_fix") or ""),
        )
        for m in (data.get("common_mistakes") or [])
        if isinstance(m, dict) and str(m.get("mistake") or "").strip()
    ]
    checks: list[KnowledgeCheckQuestion] = []
    for i, kc in enumerate(data.get("knowledge_checks") or []):
        if not isinstance(kc, dict) or not kc.get("options"):
            continue
        opts = [
            KnowledgeCheckOption(
                id=str(o.get("id") or f"opt-{oi}"),
                label=str(o.get("label") or ""),
                rationale=str(o.get("rationale") or ""),
            )
            for oi, o in enumerate(kc.get("options") or [])
            if isinstance(o, dict) and str(o.get("label") or "").strip()
        ]
        if len(opts) >= 2:
            corr = str(kc.get("correct_option_id") or opts[0].id)
            if corr not in {o.id for o in opts}:
                corr = opts[0].id
            checks.append(
                KnowledgeCheckQuestion(
                    id=str(kc.get("id") or f"kc-{i + 1}"),
                    prompt=str(kc.get("prompt") or ""),
                    options=opts,
                    correct_option_id=corr,
                )
            )
    practice = [
        ProgressivePracticeItem(
            level=p.get("level")
            if p.get("level") in ("foundational", "intermediate", "independent")
            else "foundational",
            title=str(p.get("title") or "Practice Exercise"),
            prompt=str(p.get("prompt") or ""),
            hints=[str(h) for h in (p.get("hints") or [])],
            evaluation_criteria=str(p.get("evaluation_criteria") or ""),
        )
        for p in (data.get("progressive_practice") or [])
        if isinstance(p, dict) and str(p.get("prompt") or "").strip()
    ]

    visual = data.get("visual_representation")
    if isinstance(visual, str) and visual.strip().lower() in ("null", "none", ""):
        visual = None

    lesson = TopicLesson(
        topic_id=topic.id,
        topic_slug=topic.slug,
        title=topic.title,
        subject_domain=subject_domain,
        implementation_language=implementation_language,
        learning_objectives=topic.learning_objectives,
        prerequisites=topic.prerequisites,
        intuitive_intro=str(data.get("intuitive_intro") or ""),
        detailed_explanation=detailed,
        terminology=terminology,
        how_and_why=str(data.get("how_and_why") or ""),
        visual_representation=visual,
        code_implementation=code_block,
        math_derivation=math_block,
        worked_examples=examples,
        common_mistakes=mistakes,
        practical_applications=[str(a) for a in (data.get("practical_applications") or [])],
        knowledge_checks=checks,
        progressive_practice=practice,
        independent_challenges=[str(c) for c in (data.get("independent_challenges") or [])],
        mastery_criteria=[str(m) for m in (data.get("mastery_criteria") or topic.assessment_criteria)],
        source_type="curated-plus-ai" if topic.source_type == "curated-blueprint" else "ai-generated",
        metadata={"explanation_style": explanation_style, "module": module_title},
    )
    lesson.quality_checks = validate_lesson(lesson, domain_key)
    return lesson, usage
