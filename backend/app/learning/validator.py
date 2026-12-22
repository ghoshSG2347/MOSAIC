"""Deterministic validation and quality checks for curricula and lessons."""

import re
from collections import defaultdict, deque

from app.learning.schemas import (
    ApplicationTrack,
    CurriculumModule,
    CurriculumTopic,
    CurriculumValidationReport,
    TopicLesson,
)


def _norm(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", text.strip().lower()).strip()


def iter_all_topics(
    modules: list[CurriculumModule],
    tracks: list[ApplicationTrack] | None = None,
) -> list[CurriculumTopic]:
    out: list[CurriculumTopic] = []
    for mod in modules:
        out.extend(mod.topics)
    if tracks:
        for tr in tracks:
            for mod in tr.modules:
                out.extend(mod.topics)
    return out


def _detect_cycles(topics: list[CurriculumTopic]) -> list[list[str]]:
    slug_set = {t.slug for t in topics}
    adj: dict[str, list[str]] = defaultdict(list)
    indeg: dict[str, int] = {t.slug: 0 for t in topics}

    for t in topics:
        for pre in t.prerequisites:
            if pre in slug_set and pre != t.slug:
                adj[pre].append(t.slug)
                indeg[t.slug] += 1

    queue = deque(s for s, d in indeg.items() if d == 0)
    visited = 0
    while queue:
        node = queue.popleft()
        visited += 1
        for nxt in adj[node]:
            indeg[nxt] -= 1
            if indeg[nxt] == 0:
                queue.append(nxt)

    if visited == len(topics):
        return []

    cycle_nodes = [s for s, d in indeg.items() if d > 0]
    return [cycle_nodes[:8]] if cycle_nodes else []


def validate_curriculum(
    modules: list[CurriculumModule],
    tracks: list[ApplicationTrack] | None = None,
    *,
    required_essential_slugs: set[str] | None = None,
    verified_against_blueprint: bool = False,
) -> CurriculumValidationReport:
    tracks = tracks or []
    core_topics = iter_all_topics(modules)
    all_topics = iter_all_topics(modules, tracks)
    all_slugs = {t.slug for t in all_topics}

    seen_titles: dict[str, str] = {}
    duplicate_titles: list[str] = []
    broken_prerequisites: list[str] = []
    ordering_issues: list[str] = []
    superficial_topics: list[str] = []
    warnings: list[str] = []

    # Map topic slug -> (module_order, topic_index) for core topics
    position: dict[str, tuple[int, int]] = {}
    for mod in modules:
        for idx, t in enumerate(mod.topics):
            position[t.slug] = (mod.order, idx)

    total_subtopics = 0
    essential_count = 0

    for t in all_topics:
        total_subtopics += len(t.subtopics)
        if t.importance == "essential":
            essential_count += 1

        norm_title = _norm(t.title)
        if norm_title in seen_titles:
            duplicate_titles.append(f'"{t.title}" duplicates "{seen_titles[norm_title]}"')
        else:
            seen_titles[norm_title] = t.title

        if len(t.description.strip()) < 20 or len(t.learning_objectives) == 0:
            superficial_topics.append(t.title)

        for pre in t.prerequisites:
            if pre not in all_slugs:
                broken_prerequisites.append(f'{t.slug} -> missing prerequisite "{pre}"')
            elif pre in position and t.slug in position:
                if position[pre] > position[t.slug]:
                    ordering_issues.append(
                        f'"{t.title}" appears before its prerequisite "{pre}"'
                    )

    prerequisite_cycles = _detect_cycles(all_topics)

    missing_essential: list[str] = []
    if required_essential_slugs:
        present_slugs = {t.slug for t in core_topics}
        for req in sorted(required_essential_slugs):
            if req not in present_slugs:
                missing_essential.append(req)

    if not core_topics:
        warnings.append("Curriculum has no core topics.")
    if len(core_topics) < 6:
        warnings.append(
            "Curriculum contains fewer than 6 core topics; coverage may be incomplete."
        )
    if missing_essential:
        warnings.append(
            f"Missing {len(missing_essential)} essential topic(s) from the subject blueprint."
        )
    if ordering_issues:
        warnings.append(
            f"{len(ordering_issues)} prerequisite ordering issue(s) detected."
        )
    if not verified_against_blueprint:
        warnings.append(
            "No curated blueprint exists for this exact domain; completeness cannot be verified."
        )

    is_valid = (
        len(core_topics) > 0
        and len(prerequisite_cycles) == 0
        and len(broken_prerequisites) == 0
        and len(duplicate_titles) == 0
    )

    return CurriculumValidationReport(
        is_valid=is_valid,
        verified_against_blueprint=verified_against_blueprint and not missing_essential,
        total_modules=len(modules),
        total_topics=len(core_topics),
        total_subtopics=total_subtopics,
        essential_topics=essential_count,
        optional_tracks=len(tracks),
        duplicate_titles=duplicate_titles,
        missing_essential_topics=missing_essential,
        broken_prerequisites=broken_prerequisites,
        prerequisite_cycles=prerequisite_cycles,
        ordering_issues=ordering_issues,
        superficial_topics=superficial_topics,
        warnings=warnings,
    )


def validate_lesson(lesson: TopicLesson, domain_key: str) -> list[str]:
    """Return honest quality-check notes/warnings for a generated lesson."""
    issues: list[str] = []
    if len(lesson.learning_objectives) < 2:
        issues.append("Fewer than 2 explicit learning objectives.")
    if len(lesson.intuitive_intro.strip()) < 40:
        issues.append("Intuitive introduction is brief.")
    if len(lesson.detailed_explanation) < 2:
        issues.append("Detailed explanation has fewer than 2 structured sections.")
    if not lesson.worked_examples:
        issues.append("No worked examples included.")
    if not lesson.common_mistakes:
        issues.append("Common mistakes section is empty.")
    if not lesson.knowledge_checks:
        issues.append("No knowledge-check questions generated.")
    if domain_key in ("dsa", "programming_language") and lesson.code_implementation is None:
        issues.append("Expected executable code implementation for a programming/DSA topic.")
    if domain_key == "dsa" and lesson.code_implementation is not None:
        if not lesson.code_implementation.complexity_time:
            issues.append("Time complexity analysis missing for DSA implementation.")
        if not lesson.code_implementation.dry_run:
            issues.append("Step-by-step dry run trace missing for DSA implementation.")
    if domain_key == "mathematics" and lesson.math_derivation is None:
        issues.append("Mathematical derivation/definition block not provided.")
    return issues
