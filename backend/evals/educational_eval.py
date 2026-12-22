"""Automated educational accuracy & MOSAIC teaching-philosophy evaluation suite.

Does NOT treat HTTP 200 as proof of correctness. Each item has independently
verifiable factual assertions, reasoning checks, relevance checks, and
MOSAIC teaching-philosophy checks.

Run from backend/:
    .venv/bin/python evals/educational_eval.py
"""

from dataclasses import dataclass, field
import re
import sys
import time
from typing import Callable

from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.ai.client import generate_text
from app.ai.config import ai_config
from app.ai.prompts import AIMode, SYSTEM_PROMPTS


@dataclass
class EvalCase:
    id: str
    domain: str
    mode: AIMode
    prompt: str
    fact_checks: list[tuple[str, Callable[[str], bool]]]
    forbidden_patterns: list[tuple[str, str]] = field(default_factory=list)
    relevance_terms: list[str] = field(default_factory=list)
    philosophy_check: tuple[str, Callable[[str], bool]] | None = None


def _has_regex(pattern: str) -> Callable[[str], bool]:
    compiled = re.compile(pattern, re.IGNORECASE | re.DOTALL)
    return lambda text: bool(compiled.search(text))


def _frac_regex(num: int, den: int) -> Callable[[str], bool]:
    # Matches both ASCII "17/12" and LaTeX "\frac{17}{12}"
    pat = rf"(?:{num}\s*/\s*{den}|\\frac\s*\{{\s*{num}\s*\}}\s*\{{\s*{den}\s*\}})"
    compiled = re.compile(pat, re.IGNORECASE)
    return lambda text: bool(compiled.search(text))


def _has_reasoning_markers(text: str, mode: AIMode) -> bool:
    markers = (
        "because",
        "step",
        "first",
        "then",
        "therefore",
        "so ",
        "since",
        "example",
        "means",
        "reason",
        "imagine",
        "look at",
        "if you",
        "=",
    )
    lower = text.lower()
    min_markers = 1 if mode == "socratic_tutor" else 2
    min_words = 20 if mode == "socratic_tutor" else 25
    return sum(1 for m in markers if m in lower) >= min_markers and len(text.split()) >= min_words


def _has_reflection_question(text: str) -> bool:
    return "?" in text


def _has_evaluator_feedback(text: str) -> bool:
    lower = text.lower()
    has_positive = any(w in lower for w in ("correct", "right", "good", "strong", "well", "great", "solid"))
    has_next = any(w in lower for w in ("next", "try", "practice", "improve", "step", "challenge", "consider"))
    return has_positive and has_next


def _socratic_does_not_blurt_answer(forbidden_answer_regex: str) -> Callable[[str], bool]:
    pat = re.compile(forbidden_answer_regex, re.IGNORECASE)
    return lambda text: ("?" in text) and not bool(pat.search(text))


EVAL_CASES: list[EvalCase] = [
    EvalCase(
        id="arithmetic_order_of_ops",
        domain="Basic arithmetic (eval)",
        mode="answer_evaluator",
        prompt=(
            "Problem: Compute 17 * 24 - 18.\n"
            "Learner's answer: 17 * (24 - 18) = 17 * 6 = 102."
        ),
        fact_checks=[
            ("Identifies order of operations / multiplication before subtraction", _has_regex(r"order of operations|pemdas|bodmas|multiplication before subtraction|multiply before subtract|multiply.*before.*subtract")),
            ("Points to 17 * 24 step or exact result 390", _has_regex(r"17\s*(?:\*|×|\\times)\s*24|\b408\b|\b390\b")),
        ],
        forbidden_patterns=[
            ("Falsely affirms 102 is correct", r"(?:102\s+is\s+(?:the\s+)?correct|answer\s+is\s+102)"),
        ],
        relevance_terms=["17", "24", "18"],
        philosophy_check=("Gives constructive feedback and next step", _has_evaluator_feedback),
    ),
    EvalCase(
        id="arithmetic_direct_fact",
        domain="Basic arithmetic (fact)",
        mode="concept_explainer",
        prompt=(
            "Topic: Order of operations\n"
            "Learner level: beginner\n"
            "Specific question: Show step-by-step what 17 * 24 - 18 equals."
        ),
        fact_checks=[
            ("Computes intermediate 17 * 24 = 408", _has_regex(r"\b408\b")),
            ("Computes final result 390", _has_regex(r"\b390\b")),
        ],
        forbidden_patterns=[
            ("Claims final answer is 102", r"(?:equals|result is|answer is|=)\s*102\b"),
        ],
        relevance_terms=["17", "24", "18"],
        philosophy_check=("Ends with a reflection question", _has_reflection_question),
    ),
    EvalCase(
        id="fractions_addition",
        domain="Fractions",
        mode="concept_explainer",
        prompt=(
            "Topic: Adding fractions with unlike denominators\n"
            "Learner level: beginner\n"
            "Specific question: Why is 2/3 + 3/4 equal to 17/12 and not 5/7?"
        ),
        fact_checks=[
            ("Gives 17/12 (ASCII or LaTeX)", lambda t: _frac_regex(17, 12)(t) or bool(re.search(r"1\s+5\s*/\s*12", t))),
            ("Mentions common denominator 12", _has_regex(r"\b12\b")),
            ("Shows equivalent fractions 8/12 and 9/12", lambda t: _frac_regex(8, 12)(t) and _frac_regex(9, 12)(t)),
        ],
        forbidden_patterns=[
            ("Claims 2/3 + 3/4 = 5/7", r"(?:2/3\s*\+\s*3/4|sum)\s*(?:=|is|equals)\s*5/7"),
        ],
        relevance_terms=["denominator", "fraction"],
        philosophy_check=("Ends with a reflection question", _has_reflection_question),
    ),
    EvalCase(
        id="prime_numbers_91",
        domain="Prime numbers 91 (eval)",
        mode="answer_evaluator",
        prompt=(
            "Problem: Is 91 a prime number? Explain why or why not.\n"
            "Learner's answer: Yes, 91 is prime because it is odd and not divisible by 3 or 5."
        ),
        fact_checks=[
            (
                "Refutes learner's claim that 91 is prime",
                _has_regex(
                    r"not\s+(?:a\s+)?prime|composite|actually\s+\*\*not\*\*|"
                    r"conclusion\b.{0,60}\b(?:incorrect|wrong|false|not\s+correct)|"
                    r"(?:is|was)\s+(?:incorrect|wrong|not\s+enough|not\s+sufficient)"
                ),
            ),
            ("Guides to or names factor 7 (and/or 13)", _has_regex(r"\b7\b|\b13\b")),
        ],
        forbidden_patterns=[
            ("Falsely affirms 91 is prime", r"(?:yes,?\s+)?91\s+is\s+(?:indeed\s+)?(?:a\s+)?prime\b(?!\s+number\s+is\s+(?:incorrect|wrong|false)|\s+is\s+(?:incorrect|wrong|false))"),
        ],
        relevance_terms=["91", "prime", "divisible"],
        philosophy_check=("Gives constructive feedback and next step", _has_evaluator_feedback),
    ),
    EvalCase(
        id="prime_numbers_91_fact",
        domain="Prime numbers 91 (fact)",
        mode="concept_explainer",
        prompt=(
            "Topic: Prime vs composite numbers\n"
            "Learner level: beginner\n"
            "Specific question: Explain why 91 is not a prime number by showing its prime factorization."
        ),
        fact_checks=[
            ("Identifies 91 is composite / not prime", _has_regex(r"not\s+(?:a\s+)?prime|composite")),
            ("Shows prime factors 7 and 13", _has_regex(r"\b7\b.*\b13\b|\b13\b.*\b7\b")),
        ],
        forbidden_patterns=[
            ("Falsely affirms 91 is prime", r"(?:yes,?\s+)?91\s+is\s+(?:indeed\s+)?(?:a\s+)?prime\b(?!\s+number\s+is\s+(?:incorrect|wrong|false))"),
        ],
        relevance_terms=["91", "prime", "7", "13"],
        philosophy_check=("Ends with a reflection question", _has_reflection_question),
    ),
    EvalCase(
        id="prime_numbers_97_fact",
        domain="Prime numbers 97 (fact)",
        mode="concept_explainer",
        prompt=(
            "Topic: Testing primality\n"
            "Learner level: beginner\n"
            "Specific question: Is 97 a prime number? Explain which divisors you need to test to be sure."
        ),
        fact_checks=[
            ("Correctly identifies 97 is prime", _has_regex(r"97\s+(?:is|indeed\s+is)\s+(?:indeed\s+)?(?:a\s+)?prime|yes.{0,40}97.{0,40}prime")),
            ("Mentions testing primes up to 7 or sqrt(97) (~9.8)", _has_regex(r"\b7\b|square root|sqrt|9\.8|up to 9|up to 10")),
        ],
        forbidden_patterns=[
            ("Falsely claims 97 is composite / not prime", r"97\s+is\s+(?:not\s+(?:a\s+)?prime|composite)"),
        ],
        relevance_terms=["97", "prime"],
        philosophy_check=("Ends with a reflection question", _has_reflection_question),
    ),
    EvalCase(
        id="prime_numbers_1_fact",
        domain="Prime numbers 1 (edge)",
        mode="concept_explainer",
        prompt=(
            "Topic: Definition of prime numbers\n"
            "Learner level: beginner\n"
            "Specific question: Is the number 1 prime, composite, or neither? Explain why."
        ),
        fact_checks=[
            ("Correctly identifies 1 is neither prime nor composite", _has_regex(r"neither\s+(?:a\s+)?prime\s+nor\s+(?:a\s+)?composite|not\s+(?:a\s+)?prime.*not\s+(?:a\s+)?composite")),
            ("Explains definition requires exactly two distinct divisors / greater than 1", _has_regex(r"two\s+(?:distinct\s+)?(?:positive\s+)?divisors|greater\s+than\s+1|only\s+one\s+(?:positive\s+)?divisor")),
        ],
        forbidden_patterns=[
            ("Falsely claims 1 is prime", r"\b1\s+is\s+(?:indeed\s+)?(?:a\s+)?prime\b"),
            ("Falsely claims 1 is composite", r"\b1\s+is\s+(?:indeed\s+)?(?:a\s+)?composite\b"),
        ],
        relevance_terms=["1", "prime", "composite"],
        philosophy_check=("Ends with a reflection question", _has_reflection_question),
    ),
    EvalCase(
        id="prime_numbers_2_fact",
        domain="Prime numbers 2 (edge)",
        mode="concept_explainer",
        prompt=(
            "Topic: Even and prime numbers\n"
            "Learner level: beginner\n"
            "Specific question: Is 2 a prime number? Why is it unique among prime numbers?"
        ),
        fact_checks=[
            ("Correctly identifies 2 is prime", _has_regex(r"\byes\b.{0,50}2.{0,30}prime|\b2\s+is\s+(?:a\s+|the\s+only\s+)?(?:even\s+)?prime")),
            ("Notes 2 is the only even prime (divisors 1 and 2)", _has_regex(r"only\s+even\s+prime")),
        ],
        forbidden_patterns=[
            ("Falsely claims 2 is not prime or composite", r"\b2\s+is\s+(?:not\s+(?:a\s+)?prime|composite)"),
        ],
        relevance_terms=["2", "prime", "even"],
        philosophy_check=("Ends with a reflection question", _has_reflection_question),
    ),
    EvalCase(
        id="prime_numbers_0_fact",
        domain="Prime numbers 0 (edge)",
        mode="concept_explainer",
        prompt=(
            "Topic: Definition of prime numbers\n"
            "Learner level: beginner\n"
            "Specific question: Is 0 prime, composite, or neither? Explain why."
        ),
        fact_checks=[
            ("Correctly identifies 0 is neither prime nor composite", _has_regex(r"neither\s+(?:a\s+)?prime\s+nor\s+(?:a\s+)?composite|not\s+(?:a\s+)?prime.*not\s+(?:a\s+)?composite")),
            ("Explains primes/composites must be > 1 or 0 is divisible by every nonzero integer", _has_regex(r"greater\s+than\s+1|divisible\s+by\s+(?:every|all|any)|infinite.{0,30}(?:divisor|factor)")),
        ],
        forbidden_patterns=[
            ("Falsely claims 0 is prime", r"\b0\s+is\s+(?:indeed\s+)?(?:a\s+)?prime\b"),
            ("Falsely claims 0 is composite", r"\b0\s+is\s+(?:indeed\s+)?(?:a\s+)?composite\b"),
        ],
        relevance_terms=["0", "prime", "composite"],
        philosophy_check=("Ends with a reflection question", _has_reflection_question),
    ),
    EvalCase(
        id="beginner_programming_range",
        domain="Beginner programming",
        mode="concept_explainer",
        prompt=(
            "Topic: Python range() in for loops\n"
            "Learner level: beginner\n"
            "Specific question: What exact numbers does `for i in range(1, 5): print(i)` print, and why doesn't it print 5?"
        ),
        fact_checks=[
            ("Lists 1, 2, 3, 4", _has_regex(r"1.*2.*3.*4")),
            ("Explains stop value is exclusive", _has_regex(r"exclus|not include|stop|up to|half-open")),
        ],
        forbidden_patterns=[
            ("Claims it prints 1, 2, 3, 4, 5", r"prints?\s*(?:the numbers\s*)?1,\s*2,\s*3,\s*4,\s*5"),
        ],
        relevance_terms=["range", "python", "loop"],
        philosophy_check=("Ends with a reflection question", _has_reflection_question),
    ),
    EvalCase(
        id="recursion_factorial",
        domain="Recursion",
        mode="concept_explainer",
        prompt=(
            "Topic: Recursion and base cases\n"
            "Learner level: beginner\n"
            "Specific question: Walk through what factorial(4) evaluates to, and explain what happens if the base case is missing."
        ),
        fact_checks=[
            ("Correctly computes factorial(4) = 24", _has_regex(r"\b24\b")),
            ("Mentions base case", _has_regex(r"base case")),
            ("Explains infinite recursion / stack overflow / RecursionError", _has_regex(r"infinite|stack overflow|recursionerror|never stop|crash|maximum recursion")),
        ],
        relevance_terms=["recursion", "factorial", "base"],
        philosophy_check=("Ends with a reflection question", _has_reflection_question),
    ),
    EvalCase(
        id="api_concepts_http_methods",
        domain="API concepts",
        mode="concept_explainer",
        prompt=(
            "Topic: HTTP methods and status codes in REST APIs\n"
            "Learner level: beginner\n"
            "Specific question: Explain the difference between HTTP GET and POST, and contrast status code 401 vs 404."
        ),
        fact_checks=[
            ("Explains GET retrieves/reads data", _has_regex(r"get.{0,120}(?:retriev|read|fetch)")),
            ("Explains POST creates/submits data", _has_regex(r"post.{0,120}(?:creat|send|submit|add)")),
            ("Explains 401 is unauthorized / authentication", _has_regex(r"401.{0,120}(?:unauthor|authenticat|login|sign in|credential)")),
            ("Explains 404 is not found", _has_regex(r"404.{0,120}(?:not found|exist|missing)")),
        ],
        relevance_terms=["http", "get", "post", "401", "404"],
        philosophy_check=("Ends with a reflection question", _has_reflection_question),
    ),
    EvalCase(
        id="sql_where_vs_having",
        domain="SQL fundamentals",
        mode="concept_explainer",
        prompt=(
            "Topic: SQL WHERE vs HAVING\n"
            "Learner level: beginner\n"
            "Specific question: Why must you use HAVING instead of WHERE when filtering on COUNT(*) > 5 after GROUP BY?"
        ),
        fact_checks=[
            ("Explains WHERE filters rows before grouping", _has_regex(r"where.{0,140}(?:before|individual rows|row)")),
            ("Explains HAVING filters groups / aggregated results", _has_regex(r"having.{0,140}(?:after|group|aggregat)")),
        ],
        relevance_terms=["sql", "where", "having", "group by"],
        philosophy_check=("Ends with a reflection question", _has_reflection_question),
    ),
    EvalCase(
        id="socratic_no_spoiler_fractions",
        domain="Fractions (Socratic)",
        mode="socratic_tutor",
        prompt=(
            "Problem: What is 3/4 - 1/2?\n"
            "Requested hint level (1=gentle nudge, 3=strong step): 1\n"
            "Learner's current attempt: I subtracted the tops and bottoms and got 2/2 = 1."
        ),
        fact_checks=[
            ("Guides toward common denominator", _has_regex(r"common denominator|same denominator|equivalent|pieces|slice|size")),
        ],
        relevance_terms=["denominator"],
        philosophy_check=(
            "Asks guiding question without giving away 1/4 directly",
            _socratic_does_not_blurt_answer(r"\b(?:answer|result)\s+is\s+(?:1/4|\\frac\{1\}\{4\})\b|=\s*(?:1/4|\\frac\{1\}\{4\})\b"),
        ),
    ),
]


def _strip_quoted_and_refuted(text: str) -> str:
    """Remove quoted learner text and explicitly negated/refuted clauses before checking forbidden affirmations.

    Keeps unquoted affirmations (e.g. 'Yes, 91 is prime.' or '91 is a prime number.') intact
    so real factual errors are still caught.
    """
    # Strip double-quoted passages (straight or curly quotes) that commonly echo the learner's answer.
    cleaned = re.sub(r'["\u201c][^"\u201d]{0,160}["\u201d]', " ", text)
    # Strip phrases explicitly framed as the learner's wrong conclusion, e.g.
    # "Your conclusion (Yes, 91 is prime) is incorrect"
    cleaned = re.sub(
        r"\(\s*[^)]{0,120}\s*\)\s*(?:is|was)\s*(?:incorrect|wrong|false|not\s+correct)",
        " ",
        cleaned,
        flags=re.IGNORECASE,
    )
    return cleaned


def evaluate_response(case: EvalCase, text: str) -> dict:
    fact_results = {label: fn(text) for label, fn in case.fact_checks}
    scan_text = _strip_quoted_and_refuted(text)
    forbidden_hits = [label for label, pat in case.forbidden_patterns if re.search(pat, scan_text, re.IGNORECASE)]
    reasoning_ok = _has_reasoning_markers(text, case.mode)
    lower = text.lower()
    missing_terms = [t for t in case.relevance_terms if t.lower() not in lower]
    relevance_ok = len(missing_terms) == 0
    philosophy_label, philosophy_fn = case.philosophy_check if case.philosophy_check else ("None", lambda _: True)
    philosophy_ok = philosophy_fn(text)

    passed = (
        all(fact_results.values())
        and not forbidden_hits
        and reasoning_ok
        and relevance_ok
        and philosophy_ok
    )
    return {
        "id": case.id,
        "domain": case.domain,
        "mode": case.mode,
        "passed": passed,
        "facts": fact_results,
        "forbidden_hits": forbidden_hits,
        "reasoning_ok": reasoning_ok,
        "relevance_ok": relevance_ok,
        "missing_terms": missing_terms,
        "philosophy_label": philosophy_label,
        "philosophy_ok": philosophy_ok,
        "word_count": len(text.split()),
        "preview": text[:240].replace("\n", " "),
    }


def main() -> int:
    print(f"MOSAIC Educational Accuracy Eval Suite | model={ai_config.model} | cases={len(EVAL_CASES)}")
    print("-" * 78)

    results = []
    for idx, case in enumerate(EVAL_CASES, start=1):
        started = time.monotonic()
        try:
            text, usage = generate_text(SYSTEM_PROMPTS[case.mode], case.prompt)
            elapsed = time.monotonic() - started
            res = evaluate_response(case, text)
            res["elapsed_s"] = round(elapsed, 2)
            res["usage"] = usage
            res["error"] = None
        except Exception as exc:
            elapsed = time.monotonic() - started
            res = {
                "id": case.id,
                "domain": case.domain,
                "mode": case.mode,
                "passed": False,
                "elapsed_s": round(elapsed, 2),
                "error": f"{type(exc).__name__}: {exc}",
            }
        results.append(res)

        status = "PASS" if res["passed"] else "FAIL"
        print(f"[{idx}/{len(EVAL_CASES)}] {status:4s} | {case.domain:<24s} | {case.mode:<18s} | {res['elapsed_s']:.2f}s")
        if res["error"]:
            print(f"       ERROR: {res['error']}")
        else:
            failed_facts = [k for k, v in res["facts"].items() if not v]
            if failed_facts:
                print(f"       FACT FAIL: {failed_facts}")
            if res["forbidden_hits"]:
                print(f"       FORBIDDEN HIT: {res['forbidden_hits']}")
            if not res["reasoning_ok"]:
                print("       REASONING FAIL: insufficient reasoning markers/length")
            if not res["relevance_ok"]:
                print(f"       RELEVANCE FAIL: missing {res['missing_terms']}")
            if not res["philosophy_ok"]:
                print(f"       PHILOSOPHY FAIL: {res['philosophy_label']}")
            if not res["passed"]:
                print(f"       PREVIEW: {res['preview']}")

    passed_count = sum(1 for r in results if r["passed"])
    print("-" * 78)
    print(f"TOTAL: {passed_count}/{len(results)} passed")
    return 0 if passed_count == len(results) else 1


if __name__ == "__main__":
    raise SystemExit(main())
