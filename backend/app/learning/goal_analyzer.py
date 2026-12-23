"""Goal Understanding layer for MOSAIC.

Parses natural-language learner goals into a structured GoalAnalysis that
identifies domain, objective, scope, depth, language/environment, syllabus
constraints, prerequisites, and whether a clarifying question is genuinely needed.
"""

import logging
from fastapi import HTTPException
import re

from app.ai.client import generate_json
from app.ai.usage import tracked_json
from app.models.models import User
from sqlalchemy.orm import Session
from app.ai.config import ai_config
from app.learning.schemas import DomainKey, GoalAnalysis

logger = logging.getLogger("mosaic.learning.goal")

_GOAL_SYSTEM_PROMPT = """You are MOSAIC's Goal Understanding Engine.
Analyze a learner's goal and return ONLY valid JSON matching this schema:
{
  "suggested_title": "concise title (e.g., Data Structures & Algorithms in C)",
  "subject_domain": "human-readable domain name",
  "domain_key": "one of: programming_language | dsa | mathematics | operating_systems | science | economics | language_learning | general_domain",
  "learning_objective": "clear 1-sentence statement of what the learner wants to master",
  "intended_scope": "what is inside and outside scope",
  "required_depth": "one of: introductory | foundational | comprehensive | advanced",
  "implementation_language": "e.g. C, Python, Java, C++, JavaScript, or null if not applicable",
  "constraints": ["any exam, syllabus, timeframe, or tooling constraints mentioned"],
  "prerequisites": ["concise list of realistic prerequisite skills/topics"],
  "focus_type": "one of: foundation | application | exam-prep | syllabus | mastery",
  "needs_clarification": false,
  "clarifying_question": "null unless an ambiguity GENUINELY changes the curriculum structure (e.g. 'Learn coding' without language/goal). Do NOT ask unnecessary questionnaires for clear goals like 'I want to master Python', 'DSA using C', or 'Learn calculus from fundamentals'.",
  "reasoning_notes": ["1-3 brief notes explaining how you interpreted the goal"]
}
Be honest, concise, and do not invent exam constraints that the user did not mention."""


def _heuristic_analyze(raw_goal: str, hint_subject: str = "") -> GoalAnalysis:
    combined = f"{hint_subject} {raw_goal}".strip()
    lower = combined.lower()

    constraints: list[str] = []
    focus_type: str = "mastery"
    if any(k in lower for k in ("jee", "gate", "sat", "exam", "interview", "test prep", "neet")):
        focus_type = "exam-prep"
        for tag, label in (
            ("jee", "JEE exam preparation"),
            ("gate", "GATE exam preparation"),
            ("interview", "Technical interview preparation"),
        ):
            if tag in lower:
                constraints.append(label)
    elif any(k in lower for k in ("syllabus", "university", "semester", "course")):
        focus_type = "syllabus"
        constraints.append("University syllabus alignment requested")

    depth: str = "comprehensive"
    if any(k in lower for k in ("fundamental", "basics", "from scratch", "beginner", "getting started")):
        depth = "foundational" if "master" not in lower else "comprehensive"
    elif any(k in lower for k in ("advanced", "deep dive", "research")):
        depth = "advanced"

    # Detect programming language explicitly
    impl_lang: str | None = None
    if re.search(r"\busing\s+c\b|\bin\s+c\b|\bc\s+language\b|\bwith\s+c\b", lower):
        impl_lang = "C"
    elif re.search(r"\bc\+\+|\bcpp\b", lower):
        impl_lang = "C++"
    elif re.search(r"\bpython\b", lower):
        impl_lang = "Python"
    elif re.search(r"\bjava\b", lower) and "javascript" not in lower:
        impl_lang = "Java"
    elif re.search(r"\bjavascript\b|\bjs\b", lower):
        impl_lang = "JavaScript"
    elif re.search(r"\btypescript\b|\bts\b", lower):
        impl_lang = "TypeScript"
    elif re.search(r"\brust\b", lower):
        impl_lang = "Rust"
    elif re.search(r"\bgo\b|\bgolang\b", lower):
        impl_lang = "Go"

    # Detect domain
    if any(k in lower for k in ("dsa", "data structure", "algorithm", "sorting", "linked list", "binary tree", "dynamic programming")):
        lang_suffix = f" in {impl_lang}" if impl_lang else ""
        prereqs = (
            [
                "Basic C syntax, loops, functions, and arrays",
                "Pointers, addresses, and structs in C",
                "Dynamic memory allocation (malloc/free)",
            ]
            if impl_lang == "C"
            else [
                "Variables, control flow, and functions",
                "Basic arrays/lists and iteration",
            ]
        )
        return GoalAnalysis(
            raw_goal=raw_goal,
            suggested_title=f"Data Structures & Algorithms{lang_suffix}",
            subject_domain="Data Structures & Algorithms",
            domain_key="dsa",
            learning_objective=raw_goal.strip(),
            intended_scope=(
                f"Core data structures, individual sorting/searching algorithms, algorithmic paradigms, complexity analysis, "
                f"and practical implementation{lang_suffix}."
            ),
            required_depth=depth,  # type: ignore[arg-type]
            implementation_language=impl_lang,
            constraints=constraints,
            prerequisites=prereqs,
            focus_type=focus_type,  # type: ignore[arg-type]
            needs_clarification=False,
            clarifying_question=None,
            analysis_source="heuristic-fallback",
            reasoning_notes=[
                "Identified DSA domain with explicit implementation focus." if impl_lang else "Identified DSA domain.",
                "Core sorting algorithms will be expanded as individual learning units.",
            ],
        )

    if any(k in lower for k in ("calculus", "differentiat", "integrat", "linear algebra", "math", "statistics", "probability")):
        is_calc = any(k in lower for k in ("calculus", "differentiat", "integrat", "limit"))
        title = "Calculus Fundamentals & Problem Solving" if is_calc else (hint_subject or raw_goal[:80])
        return GoalAnalysis(
            raw_goal=raw_goal,
            suggested_title=title,
            subject_domain="Mathematics" if not is_calc else "Calculus (Mathematics)",
            domain_key="mathematics",
            learning_objective=raw_goal.strip(),
            intended_scope=(
                "Prerequisite review, limits & continuity, differentiation (meaning, rules, derivations, applications), "
                "integration (Riemann sums, FTC, techniques, applications), and progressive problem patterns."
                if is_calc
                else "Definitions, notation, theorems, derivations, worked examples, and progressive problem patterns."
            ),
            required_depth=depth,  # type: ignore[arg-type]
            implementation_language=None,
            constraints=constraints,
            prerequisites=[
                "Algebraic manipulation, factoring, and equations",
                "Functions, domain/range, and graphing",
                "Basic trigonometry and exponents/logarithms",
            ]
            if is_calc
            else ["Foundational arithmetic and algebra"],
            focus_type=focus_type,  # type: ignore[arg-type]
            needs_clarification=False,
            clarifying_question=None,
            analysis_source="heuristic-fallback",
            reasoning_notes=[
                "Identified Mathematics domain; curriculum organized around definitions, derivations, and problem patterns."
            ],
        )

    if any(k in lower for k in ("operating system", "cpu scheduling", "virtual memory", "deadlock", "paging", "kernel")):
        return GoalAnalysis(
            raw_goal=raw_goal,
            suggested_title="Operating Systems Fundamentals",
            subject_domain="Operating Systems",
            domain_key="operating_systems",
            learning_objective=raw_goal.strip(),
            intended_scope="Processes, threads, CPU scheduling, synchronization, deadlocks, memory & virtual memory, and file systems.",
            required_depth=depth,  # type: ignore[arg-type]
            implementation_language=impl_lang or "C",
            constraints=constraints,
            prerequisites=["Computer architecture basics", "Basic C programming and pointers"],
            focus_type=focus_type,  # type: ignore[arg-type]
            needs_clarification=False,
            clarifying_question=None,
            analysis_source="heuristic-fallback",
            reasoning_notes=["Identified Operating Systems domain with systems-level structure."],
        )

    if impl_lang is not None or any(k in lower for k in ("programming", "coding")):
        if impl_lang is None:
            return GoalAnalysis(
                raw_goal=raw_goal,
                suggested_title="Programming Foundations",
                subject_domain="Programming",
                domain_key="programming_language",
                learning_objective=raw_goal.strip(),
                intended_scope="Core programming concepts; exact language/track not yet specified.",
                required_depth="foundational",
                implementation_language=None,
                constraints=constraints,
                prerequisites=["No prior programming required"],
                focus_type="foundation",
                needs_clarification=True,
                clarifying_question="Which programming language would you like to start with (for example, Python, C, or JavaScript), and do you have a specific goal such as web development, data science, or systems programming?",
                analysis_source="heuristic-fallback",
                reasoning_notes=["No language was specified, so a single clarifying question helps tailor syntax and tooling."],
            )
        return GoalAnalysis(
            raw_goal=raw_goal,
            suggested_title=f"Mastering {impl_lang}",
            subject_domain=f"{impl_lang} Programming",
            domain_key="programming_language",
            learning_objective=raw_goal.strip(),
            intended_scope=(
                f"Complete core {impl_lang} language mastery first, plus optional application tracks "
                f"(Web Development, Machine Learning, Data Science, Automation) chosen by the learner."
            ),
            required_depth=depth,  # type: ignore[arg-type]
            implementation_language=impl_lang,
            constraints=constraints,
            prerequisites=["No prior programming experience required for core foundations"],
            focus_type=focus_type,  # type: ignore[arg-type]
            needs_clarification=False,
            clarifying_question=None,
            analysis_source="heuristic-fallback",
            reasoning_notes=[
                f"Identified core {impl_lang} mastery goal — no clarifying questionnaire needed to start.",
                "Optional specialization tracks will be offered alongside/after core mastery.",
            ],
        )

    # Check if genuinely vague
    word_count = len(raw_goal.split())
    needs_clar = word_count <= 2 and not hint_subject
    return GoalAnalysis(
        raw_goal=raw_goal,
        suggested_title=(raw_goal.strip().title()[:80] or "New Learning Space"),
        subject_domain=hint_subject or "General Subject",
        domain_key="general_domain",
        learning_objective=raw_goal.strip(),
        intended_scope="Domain-specific concepts structured around prerequisites and core skills.",
        required_depth=depth,  # type: ignore[arg-type]
        implementation_language=impl_lang,
        constraints=constraints,
        prerequisites=[],
        focus_type=focus_type,  # type: ignore[arg-type]
        needs_clarification=needs_clar,
        clarifying_question=(
            f"What specifically would you like to achieve with {raw_goal.strip()} — a broad foundation, practical project skills, or exam/syllabus preparation?"
            if needs_clar
            else None
        ),
        analysis_source="heuristic-fallback",
        reasoning_notes=[
            "No specialized subject blueprint matched directly; AI expansion will mark completeness honestly as unverified if no blueprint covers it."
        ],
    )


def analyze_goal(
    raw_goal: str,
    *,
    subject_hint: str = "",
    familiarity: str = "",
    use_ai: bool = True,
    db: Session | None = None,
    user: User | None = None,
) -> GoalAnalysis:
    """Analyze a learner's goal using Gemini when available, falling back cleanly."""
    baseline = _heuristic_analyze(raw_goal, subject_hint)
    if not use_ai or not ai_config.is_configured:
        return baseline

    prompt = (
        f"Learner goal: {raw_goal.strip()}\n"
        f"Subject hint (may be generic): {subject_hint.strip() or 'none'}\n"
        f"Stated familiarity: {familiarity.strip() or 'not stated'}\n"
    )
    try:
        if db is not None and user is not None:
            data, _usage = tracked_json(db, user, "goal_analysis", _GOAL_SYSTEM_PROMPT, prompt,
                temperature=0.2, request_timeout_seconds=12.0, total_timeout_seconds=18.0, max_output_tokens=1024)
        else:
            data, _usage = generate_json(
                _GOAL_SYSTEM_PROMPT,
                prompt,
                temperature=0.2,
                request_timeout_seconds=12.0,
                total_timeout_seconds=18.0,
                max_output_tokens=1024,
            )
        valid_domains = set(DomainKey.__args__)  # type: ignore[attr-defined]
        domain_key = data.get("domain_key", baseline.domain_key)
        if domain_key not in valid_domains:
            domain_key = baseline.domain_key

        # Preserve explicit language detected heuristically if AI missed it
        impl_lang = data.get("implementation_language") or baseline.implementation_language
        if isinstance(impl_lang, str) and impl_lang.strip().lower() in ("null", "none", ""):
            impl_lang = None

        clar_q = data.get("clarifying_question")
        if isinstance(clar_q, str) and clar_q.strip().lower() in ("null", "none", ""):
            clar_q = None

        return GoalAnalysis(
            raw_goal=raw_goal,
            suggested_title=str(data.get("suggested_title") or baseline.suggested_title)[:180],
            subject_domain=str(data.get("subject_domain") or baseline.subject_domain)[:120],
            domain_key=domain_key,
            learning_objective=str(data.get("learning_objective") or baseline.learning_objective),
            intended_scope=str(data.get("intended_scope") or baseline.intended_scope),
            required_depth=data.get("required_depth")
            if data.get("required_depth") in ("introductory", "foundational", "comprehensive", "advanced")
            else baseline.required_depth,
            implementation_language=impl_lang,
            constraints=list(data.get("constraints") or baseline.constraints)[:8],
            prerequisites=list(data.get("prerequisites") or baseline.prerequisites)[:10],
            focus_type=data.get("focus_type")
            if data.get("focus_type") in ("foundation", "application", "exam-prep", "syllabus", "mastery")
            else baseline.focus_type,
            needs_clarification=bool(data.get("needs_clarification")) and bool(clar_q),
            clarifying_question=clar_q if data.get("needs_clarification") else None,
            analysis_source="ai-analyzed",
            reasoning_notes=[str(n) for n in (data.get("reasoning_notes") or [])][:4],
        )
    except Exception as exc:
        if isinstance(exc, HTTPException) and exc.status_code in (413, 429, 503):
            raise
        logger.warning("Goal analysis AI call fell back to heuristic: %s", type(exc).__name__)
        return baseline
