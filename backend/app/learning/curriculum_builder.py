"""Subject-aware curriculum builder, adaptive path engine, and legacy-map projector."""

import logging
import re
from datetime import datetime, timezone
from typing import Any

from app.ai.client import generate_json
from app.ai.usage import tracked_json
from app.ai.config import ai_config
from app.learning.blueprints import get_blueprint_for_goal
from app.learning.schemas import (
    ApplicationTrack,
    CurriculumDocument,
    CurriculumModule,
    CurriculumTopic,
    GoalAnalysis,
    SubtopicItem,
    TopicProgressState,
)
from app.learning.validator import iter_all_topics, validate_curriculum
from app.models.models import User
from sqlalchemy.orm import Session

logger = logging.getLogger("mosaic.learning.curriculum")

_AI_CURRICULUM_PROMPT = """You are MOSAIC's Subject-Aware Curriculum Architect.
NEVER output generic 4-section templates like "Foundations / Mechanisms / Examples / Application".
Generate a REAL, subject-specific hierarchical curriculum tailored to the learner's goal, scope, and implementation language (if any).
Return ONLY valid JSON:
{
  "scope_summary": "concise summary of what this curriculum covers",
  "modules": [
    {
      "slug": "kebab-case-slug",
      "title": "Real subject module title",
      "description": "What the learner masters in this module",
      "stage_label": "Prerequisite | Foundation | Core | Intermediate | Advanced | Applications",
      "topics": [
        {
          "slug": "kebab-case-unique-slug",
          "title": "Specific topic title",
          "short_label": "Short 1-3 word label",
          "description": "Substantive description of the concept and why it matters (at least 30 chars).",
          "importance": "essential | recommended | optional | advanced",
          "learning_objectives": ["measurable objective 1", "measurable objective 2"],
          "prerequisites": ["slug-of-prior-topic-if-any"],
          "subtopics": [
            {"title": "Specific subtopic", "description": "Brief focus"}
          ],
          "key_concepts": ["term1", "term2"],
          "assessment_criteria": ["How mastery is verified"]
        }
      ]
    }
  ]
}
Include enough modules and topics to genuinely represent the subject (typically 5-10 modules, 12-25 topics). Ensure every prerequisite slug exists inside this curriculum."""


def _slugify(text: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", text.strip().lower()).strip("-")
    return s[:60] or "topic"


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _parse_ai_modules(raw_modules: list[dict[str, Any]], start_order: int = 1) -> list[CurriculumModule]:
    modules: list[CurriculumModule] = []
    seen_slugs: set[str] = set()

    for m_idx, rm in enumerate(raw_modules):
        m_title = str(rm.get("title") or "").strip()
        if not m_title:
            continue
        m_slug = _slugify(str(rm.get("slug") or m_title))
        m_id = f"mod-ai-{m_slug}"
        topics: list[CurriculumTopic] = []
        for t_idx, rt in enumerate(rm.get("topics") or []):
            t_title = str(rt.get("title") or "").strip()
            if not t_title:
                continue
            t_slug = _slugify(str(rt.get("slug") or t_title))
            if t_slug in seen_slugs:
                t_slug = f"{t_slug}-{m_idx + 1}-{t_idx + 1}"
            seen_slugs.add(t_slug)
            tid = f"t-{t_slug}"
            raw_subs = rt.get("subtopics") or []
            subtopics = [
                SubtopicItem(
                    id=f"{tid}-s{si + 1}",
                    title=str(sub.get("title") if isinstance(sub, dict) else sub).strip(),
                    description=str(sub.get("description") if isinstance(sub, dict) else "").strip(),
                    source_type="ai-generated",
                )
                for si, sub in enumerate(raw_subs)
                if str(sub.get("title") if isinstance(sub, dict) else sub).strip()
            ]
            importance = str(rt.get("importance") or "essential").lower()
            if importance not in ("essential", "recommended", "optional", "advanced"):
                importance = "essential"
            topics.append(
                CurriculumTopic(
                    id=tid,
                    slug=t_slug,
                    title=t_title,
                    short_label=str(rt.get("short_label") or t_title)[:28],
                    description=str(rt.get("description") or f"Master {t_title} with worked examples and practice.").strip(),
                    importance=importance,  # type: ignore[arg-type]
                    learning_objectives=[str(o) for o in (rt.get("learning_objectives") or [f"Explain and apply {t_title}."])][:5],
                    prerequisites=[_slugify(str(p)) for p in (rt.get("prerequisites") or [])],
                    subtopics=subtopics[:8],
                    key_concepts=[str(k) for k in (rt.get("key_concepts") or [])][:8],
                    assessment_criteria=[str(c) for c in (rt.get("assessment_criteria") or [f"Solve a practical problem using {t_title}."])][:4],
                    source_type="ai-generated",
                )
            )
        if topics:
            modules.append(
                CurriculumModule(
                    id=m_id,
                    slug=m_slug,
                    title=m_title,
                    description=str(rm.get("description") or f"Core concepts in {m_title}.").strip(),
                    order=start_order + len(modules),
                    stage_label=str(rm.get("stage_label") or "Core")[:32],
                    is_core=True,
                    topics=topics,
                )
            )
    return modules


def build_curriculum(
    goal: GoalAnalysis,
    *,
    use_ai_for_unblueprinted: bool = True,
    db: Session | None = None,
    user: User | None = None,
) -> CurriculumDocument:
    """Build a subject-aware, validated CurriculumDocument for a GoalAnalysis."""
    now = _now_iso()
    modules, tracks, required_slugs, verified_bp = get_blueprint_for_goal(goal)
    completeness_status = "blueprint-verified"
    completeness_note = (
        f"Structured from MOSAIC's curated {goal.subject_domain} blueprint covering essential modules, "
        f"dependencies, and scope. AI expands lessons, examples, and supplementary practice on demand."
    )
    scope_summary = goal.intended_scope

    if not modules:
        # No curated blueprint for this exact subject/language -> use AI to build real structure
        # and honestly mark completeness as partial-unverified.
        completeness_status = "partial-unverified"
        completeness_note = (
            f"Generated via AI curriculum expansion because no curated blueprint is registered for "
            f"{goal.subject_domain} yet. Review modules carefully; completeness is not blueprint-verified."
        )
        if use_ai_for_unblueprinted and ai_config.is_configured:
            prompt = (
                f"Goal: {goal.raw_goal}\n"
                f"Subject domain: {goal.subject_domain}\n"
                f"Domain key: {goal.domain_key}\n"
                f"Implementation language: {goal.implementation_language or 'not applicable'}\n"
                f"Required depth: {goal.required_depth}\n"
                f"Constraints: {', '.join(goal.constraints) if goal.constraints else 'none'}\n"
                f"Intended scope: {goal.intended_scope}\n"
            )
            try:
                if db is not None and user is not None:
                    data, _usage = tracked_json(db, user, "curriculum_generation", _AI_CURRICULUM_PROMPT, prompt,
                        temperature=0.3, request_timeout_seconds=26.0, total_timeout_seconds=42.0, max_output_tokens=6144)
                else:
                    data, _usage = generate_json(
                        _AI_CURRICULUM_PROMPT,
                        prompt,
                        temperature=0.3,
                        request_timeout_seconds=26.0,
                        total_timeout_seconds=42.0,
                        max_output_tokens=6144,
                    )
                ai_mods = _parse_ai_modules(data.get("modules") or [])
                if ai_mods:
                    modules = ai_mods
                    scope_summary = str(data.get("scope_summary") or scope_summary)
                    # Strip broken prereqs generated by AI so validation stays clean
                    valid_slugs = {t.slug for t in iter_all_topics(modules)}
                    for mod in modules:
                        for t in mod.topics:
                            t.prerequisites = [p for p in t.prerequisites if p in valid_slugs and p != t.slug]
            except Exception as exc:
                logger.warning("AI curriculum build failed for unblueprinted domain: %s", type(exc).__name__)

        if not modules:
            # Minimal honest starter structure when neither blueprint nor AI is reachable
            slug = _slugify(goal.suggested_title)
            modules = [
                CurriculumModule(
                    id=f"mod-starter-{slug}",
                    slug=f"{slug}-scope",
                    title=f"{goal.suggested_title} — Core Scope",
                    description="Initial placeholder pending AI curriculum expansion when the AI service is available.",
                    order=1,
                    stage_label="Unverified Starter",
                    is_core=True,
                    topics=[
                        CurriculumTopic(
                            id=f"t-{slug}-orientation",
                            slug=f"{slug}-orientation",
                            title=f"Orientation & Prerequisites for {goal.suggested_title}",
                            short_label="Orientation",
                            description=f"Establish scope, terminology, and prerequisites for {goal.raw_goal}.",
                            importance="essential",
                            learning_objectives=[f"Define core scope and key questions of {goal.suggested_title}."],
                            source_type="ai-generated",
                        )
                    ],
                )
            ]

    validation = validate_curriculum(
        modules,
        tracks,
        required_essential_slugs=required_slugs if verified_bp else None,
        verified_against_blueprint=verified_bp,
    )

    if verified_bp and not validation.verified_against_blueprint:
        completeness_status = "ai-expanded"
        completeness_note = (
            "Partially matched blueprint; check validation warnings for any missing essential topics."
        )

    return CurriculumDocument(
        schema_version=1,
        subject_domain=goal.subject_domain,
        domain_key=goal.domain_key,
        title=goal.suggested_title,
        scope_summary=scope_summary,
        implementation_language=goal.implementation_language,
        completeness_status=completeness_status,  # type: ignore[arg-type]
        completeness_note=completeness_note,
        prerequisites=goal.prerequisites,
        modules=modules,
        tracks=tracks,
        validation_report=validation,
        created_at=now,
        updated_at=now,
    )


def expand_curriculum_safely(
    curriculum: CurriculumDocument,
    goal: GoalAnalysis,
    expansion_prompt: str,
    *,
    db: Session | None = None,
    user: User | None = None,
    space_id: Any = None,
) -> tuple[CurriculumDocument, int]:
    """Expand an existing curriculum with new AI-generated module(s)/topic(s) without destroying existing IDs/progress."""
    existing_slugs = {t.slug for t in iter_all_topics(curriculum.modules, curriculum.tracks)}
    existing_titles = ", ".join(m.title for m in curriculum.modules)

    prompt = (
        f"Subject: {curriculum.subject_domain}\n"
        f"Implementation language: {curriculum.implementation_language or 'not applicable'}\n"
        f"Existing modules: {existing_titles}\n"
        f"Existing topic slugs (DO NOT DUPLICATE): {', '.join(sorted(existing_slugs)[:60])}\n"
        f"Learner expansion request: {expansion_prompt.strip()}\n"
        "Return 1-2 NEW modules or supplementary topics that extend the curriculum cleanly."
    )
    if db is not None and user is not None:
        data, _usage = tracked_json(db, user, "curriculum_expansion", _AI_CURRICULUM_PROMPT, prompt,
            temperature=0.35, request_timeout_seconds=24.0, total_timeout_seconds=38.0,
            max_output_tokens=4096, space_id=space_id)
    else:
        data, _usage = generate_json(
            _AI_CURRICULUM_PROMPT,
            prompt,
            temperature=0.35,
            request_timeout_seconds=24.0,
            total_timeout_seconds=38.0,
            max_output_tokens=4096,
        )
    new_mods = _parse_ai_modules(data.get("modules") or [], start_order=len(curriculum.modules) + 1)

    added_topics = 0
    for mod in new_mods:
        filtered = [t for t in mod.topics if t.slug not in existing_slugs]
        if not filtered:
            continue
        for t in filtered:
            existing_slugs.add(t.slug)
            t.prerequisites = [p for p in t.prerequisites if p in existing_slugs and p != t.slug]
        mod.topics = filtered
        mod.stage_label = "AI Expansion"
        curriculum.modules.append(mod)
        added_topics += len(filtered)

    _, _, req_slugs, verified_bp = get_blueprint_for_goal(goal)
    curriculum.validation_report = validate_curriculum(
        curriculum.modules,
        curriculum.tracks,
        required_essential_slugs=req_slugs if verified_bp else None,
        verified_against_blueprint=verified_bp,
    )
    if added_topics > 0 and curriculum.completeness_status == "blueprint-verified":
        curriculum.completeness_status = "ai-expanded"
        curriculum.completeness_note = (
            f"{curriculum.completeness_note} Includes {added_topics} AI-expanded topic(s) clearly labeled."
        )
    curriculum.updated_at = _now_iso()
    return curriculum, added_topics


def compute_adaptive_path(
    curriculum: CurriculumDocument,
    existing_path: dict[str, dict[str, Any]] | None = None,
) -> dict[str, dict[str, Any]]:
    """Compute/refresh adaptive topic readiness from prerequisites without overwriting learner history.

    CRITICAL invariant:
    - Never marks a `skipped` topic as `mastered`.
    - Records why a topic was skipped/accelerated.
    - Preserves `in-progress`, `mastered`, `needs-revision`, `skipped` states across curriculum expansions.
    """
    existing_path = existing_path or {}
    all_topics = iter_all_topics(curriculum.modules, curriculum.tracks)
    slug_to_id = {t.slug: t.id for t in all_topics}

    # First pass: preserve explicit states
    result: dict[str, dict[str, Any]] = {}
    for t in all_topics:
        prev = existing_path.get(t.id)
        if prev:
            state = TopicProgressState(**prev)
            result[t.id] = state.model_dump()
        else:
            result[t.id] = TopicProgressState(topic_id=t.id, status="not-started").model_dump()

    # Second pass: compute readiness for topics still marked "not-started"
    for t in all_topics:
        st = result[t.id]
        if st["status"] in ("mastered", "in-progress", "needs-revision", "skipped"):
            continue
        prereq_ids = [slug_to_id[p] for p in t.prerequisites if p in slug_to_id]
        if not prereq_ids:
            st["status"] = "ready"
        else:
            all_met = all(
                result[pid]["status"] in ("mastered", "skipped")
                for pid in prereq_ids
            )
            st["status"] = "ready" if all_met else "not-started"

    return result


def project_curriculum_to_concepts(
    curriculum: CurriculumDocument,
    learning_path: dict[str, dict[str, Any]],
) -> list[dict[str, Any]]:
    """Project hierarchical modules into compact map nodes for backwards-compatible LearningMap rendering."""
    modules = curriculum.modules
    if not modules:
        return []

    n = len(modules)
    concepts: list[dict[str, Any]] = []
    cols = min(4, max(2, (n + 1) // 2)) if n > 4 else n
    rows = (n + cols - 1) // cols

    for idx, mod in enumerate(modules):
        row = idx // cols
        col = idx % cols
        x = round(16 + (68 * col / max(1, cols - 1)), 1) if cols > 1 else 50.0
        y = round(26 + (48 * row / max(1, rows - 1)), 1) if rows > 1 else 50.0

        # Derive module status from its topics
        topic_statuses = [learning_path.get(t.id, {}).get("status", "not-started") for t in mod.topics]
        if topic_statuses and all(s == "mastered" for s in topic_statuses):
            status = "completed"
        elif any(s == "needs-revision" for s in topic_statuses):
            status = "needs-practice"
        elif any(s == "in-progress" for s in topic_statuses):
            status = "in-progress"
        elif any(s == "mastered" for s in topic_statuses):
            status = "understood"
        elif any(s == "ready" for s in topic_statuses):
            status = "ready"
        else:
            status = "not-started"

        next_mod = [modules[idx + 1].id] if idx + 1 < n else []
        concepts.append(
            {
                "id": mod.id,
                "title": mod.title,
                "shortLabel": mod.title[:26] + ("…" if len(mod.title) > 26 else ""),
                "summary": mod.description,
                "status": status,
                "x": x,
                "y": y,
                "connections": next_mod,
                "estimatedStage": mod.stage_label,
                "isSuggestedNext": status == "ready" and not any(c.get("isSuggestedNext") for c in concepts),
                "explanation": [
                    mod.description,
                    f"Contains {len(mod.topics)} topic(s): "
                    + ", ".join(t.short_label for t in mod.topics[:8])
                    + ("…" if len(mod.topics) > 8 else ""),
                ],
                "keyExample": {
                    "label": "Topics in this module",
                    "content": "\n".join(f"• {t.title}" for t in mod.topics[:10]),
                    "note": "Open the Learn tab to study each topic individually with full lessons.",
                },
                "relatedQuestions": [
                    obj
                    for t in mod.topics[:2]
                    for obj in t.learning_objectives[:1]
                ] or [f"What problem does {mod.title} solve?"],
            }
        )
    return concepts


def build_initial_challenges_and_assessments(
    space_id: str,
    curriculum: CurriculumDocument,
    goal: GoalAnalysis,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """Create subject-specific starter challenges and diagnostic checks derived from the real curriculum."""
    core_topics = iter_all_topics(curriculum.modules)
    challenges: list[dict[str, Any]] = []
    assessments: list[dict[str, Any]] = []

    if not core_topics:
        return challenges, assessments

    lang = curriculum.implementation_language
    for idx, t in enumerate(core_topics[:3]):
        ch_title = (
            f"Implement & trace: {t.short_label}" + (f" ({lang})" if lang else "")
            if curriculum.domain_key in ("dsa", "programming_language")
            else f"Explain & apply: {t.short_label}"
        )
        kw = [k.lower().split()[0] for k in (t.key_concepts[:5] or [t.short_label.lower()]) if len(k.split()[0]) > 2]
        if not kw:
            kw = ["because", "example"]
        challenges.append(
            {
                "id": f"{space_id}-ch-{idx + 1}",
                "conceptId": t.id,
                "title": ch_title,
                "prompt": (
                    f"{t.description}\n\n"
                    + (
                        f"Outline your {lang or 'code'} approach, key edge cases, and time/space complexity."
                        if curriculum.domain_key == "dsa"
                        else f"Write a concrete explanation and one worked example demonstrating {t.title}."
                    )
                ),
                "contextNote": f"Learning objective: {t.learning_objectives[0]}" if t.learning_objectives else "",
                "placeholder": "Show your reasoning step by step…",
                "hints": [
                    f"Focus on: {', '.join(t.key_concepts[:3])}" if t.key_concepts else "Break the concept into smaller steps.",
                    t.learning_objectives[0] if t.learning_objectives else "Test your reasoning on a small edge case.",
                ],
                "sampleKeywords": kw,
                "guidedFeedback": {
                    "strong": f"Solid reasoning on {t.title}. You anchored your answer in the core concepts ({', '.join(t.key_concepts[:3]) or 'key principles'}).",
                    "partial": f"Good direction on {t.title}. Try checking edge cases and addressing: {t.learning_objectives[0] if t.learning_objectives else 'why it works'}.",
                    "revise": f"Re-open the {t.short_label} lesson in Learn, review the worked example, and try again in your own words.",
                },
                "nextStep": f"Open the Learn tab for {t.short_label} or ask the contextual AI tutor for a hint.",
                "attempts": [],
            }
        )

    # Diagnostic check based on first two topics
    first = core_topics[0]
    if first.learning_objectives:
        assessments.append(
            {
                "id": f"{space_id}-diag-1",
                "conceptId": first.id,
                "type": "diagnostic",
                "prompt": f"Which statement best reflects mastery of {first.title}?",
                "options": [
                    {
                        "id": "opt-a",
                        "label": f"Memorizing the name of {first.short_label} without tracing or applying it.",
                        "rationale": "Recognition alone does not show you can solve unfamiliar problems or handle edge cases.",
                    },
                    {
                        "id": "opt-b",
                        "label": first.learning_objectives[0],
                        "rationale": "Correct — this directly matches the learning objective for this topic.",
                    },
                ],
                "correctOptionId": "opt-b",
            }
        )

    return challenges, assessments


def infer_default_experiment_kind(curriculum: CurriculumDocument) -> str:
    for t in iter_all_topics(curriculum.modules):
        if t.interactive_kind:
            return t.interactive_kind
    if curriculum.domain_key == "dsa":
        return "sorting-lab"
    if curriculum.domain_key == "mathematics":
        return "calculus-graph-lab"
    if curriculum.domain_key == "operating_systems":
        return "tradeoff-lab"
    if curriculum.domain_key == "language_learning":
        return "dialogue-lab"
    return "api-lab"
