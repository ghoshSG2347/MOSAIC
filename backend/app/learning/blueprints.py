"""Curated subject-specific structural blueprints for MOSAIC.

These blueprints encode *established essential subject structure* (WHAT must be learned)
rather than generic four-section templates. The curriculum builder combines a blueprint
with goal analysis and Gemini expansion (and validates the merged result).

For domains without a curated blueprint, the builder relies on AI-expanded structure
and honestly marks completeness as `partial-unverified`.
"""

from typing import Any

from app.learning.schemas import (
    ApplicationTrack,
    CurriculumModule,
    CurriculumTopic,
    GoalAnalysis,
    InteractiveKind,
    SubtopicItem,
)


def _sub(tid: str, idx: int, title: str, desc: str = "", objs: list[str] | None = None) -> SubtopicItem:
    return SubtopicItem(
        id=f"{tid}-s{idx}",
        title=title,
        description=desc,
        objectives=objs or [],
        source_type="curated-blueprint",
    )


def _topic(
    slug: str,
    title: str,
    short_label: str,
    desc: str,
    *,
    importance: str = "essential",
    depth: str = "Conceptual understanding and independent application",
    objectives: list[str] | None = None,
    prereqs: list[str] | None = None,
    subtopics: list[tuple[str, str]] | None = None,
    key_concepts: list[str] | None = None,
    examples_hint: str = "",
    criteria: list[str] | None = None,
    related: list[str] | None = None,
    interactive: InteractiveKind | None = None,
    track_id: str | None = None,
) -> CurriculumTopic:
    tid = f"t-{slug}"
    return CurriculumTopic(
        id=tid,
        slug=slug,
        title=title,
        short_label=short_label,
        description=desc,
        importance=importance,  # type: ignore[arg-type]
        expected_depth=depth,
        learning_objectives=objectives or [f"Explain and apply {title.lower()} accurately."],
        prerequisites=prereqs or [],
        subtopics=[_sub(tid, i + 1, st, sd) for i, (st, sd) in enumerate(subtopics or [])],
        key_concepts=key_concepts or [],
        examples_hint=examples_hint,
        assessment_criteria=criteria or [f"Demonstrate accurate reasoning on {title.lower()}."],
        related_topics=related or [],
        interactive_kind=interactive,
        source_type="curated-blueprint",
        track_id=track_id,
    )


def _build_python_blueprint(goal: GoalAnalysis) -> tuple[list[CurriculumModule], list[ApplicationTrack], set[str]]:
    modules = [
        CurriculumModule(
            id="mod-py-foundations",
            slug="python-foundations",
            title="Programming Foundations & Syntax",
            description="Build an accurate mental model of how Python executes code, stores values, and represents basic data.",
            order=1,
            stage_label="Foundation",
            is_core=True,
            topics=[
                _topic(
                    "py-intro-execution",
                    "How Python Works & Development Setup",
                    "Python Execution",
                    "Understand Python as an interpreted, dynamically typed language, the REPL, scripts, and how statements execute line by line.",
                    objectives=[
                        "Explain the difference between source code, bytecode, and the Python VM.",
                        "Run Python scripts from a terminal and inspect errors via tracebacks.",
                    ],
                    subtopics=[
                        ("Interpreter & Bytecode", "CPython execution model and interactive REPL."),
                        ("Syntax, Indentation & Comments", "Block structure via whitespace and readable style (PEP 8)."),
                        ("Reading Tracebacks", "Locating line numbers, exception types, and causes."),
                    ],
                    key_concepts=["CPython", "bytecode", "indentation", "REPL", "traceback"],
                    criteria=["Run a script, intentionally trigger a SyntaxError/NameError, and interpret the traceback."],
                ),
                _topic(
                    "py-variables-types",
                    "Variables, References & Core Data Types",
                    "Variables & Types",
                    "Learn how names bind to objects in memory, dynamic typing, mutability, and core scalar types (int, float, bool, str, None).",
                    prereqs=["py-intro-execution"],
                    objectives=[
                        "Distinguish variable binding (names pointing to objects) from value boxes.",
                        "Convert cleanly between core types and check types/identity.",
                    ],
                    subtopics=[
                        ("Object References & Dynamic Typing", "id(), type(), aliasing, and reassignment."),
                        ("Numbers, Booleans & None", "int precision, float caveats, truthiness, and None checks."),
                        ("Type Conversion & Input/Output", "input(), print(), f-strings, and explicit casting."),
                    ],
                    key_concepts=["object reference", "dynamic typing", "int", "float", "bool", "None", "truthiness"],
                ),
                _topic(
                    "py-operators-expressions",
                    "Operators, Precedence & Expressions",
                    "Operators",
                    "Master arithmetic, comparison, logical, bitwise, membership, and identity operators along with short-circuit evaluation.",
                    prereqs=["py-variables-types"],
                    objectives=[
                        "Predict expression results using operator precedence.",
                        "Explain when to use == vs is, and how short-circuiting works.",
                    ],
                    subtopics=[
                        ("Arithmetic & Floor Division", "+, -, *, /, //, %, ** and precedence rules."),
                        ("Comparison, Chaining & Logical Ops", "and, or, not, short-circuit evaluation."),
                        ("Identity vs Equality & Membership", "is vs ==, in, not in."),
                    ],
                    key_concepts=["precedence", "short-circuit", "==", "is", "modulo"],
                ),
            ],
        ),
        CurriculumModule(
            id="mod-py-control-flow",
            slug="control-flow-iteration",
            title="Control Flow & Iteration",
            description="Express branching logic, loops, and readable iteration patterns without unnecessary complexity.",
            order=2,
            stage_label="Core",
            is_core=True,
            topics=[
                _topic(
                    "py-conditionals",
                    "Conditions, Branching & Pattern Matching",
                    "Conditionals",
                    "Write clear conditional logic with if/elif/else, guard clauses, conditional expressions, and structural match/case.",
                    prereqs=["py-operators-expressions"],
                    objectives=[
                        "Structure mutually exclusive branches without redundant nesting.",
                        "Apply Python truthiness safely in conditionals.",
                    ],
                    subtopics=[
                        ("if / elif / else & Nesting", "Readable branching and early guard clauses."),
                        ("Ternary Conditional Expressions", "When inline conditionals help vs hurt clarity."),
                        ("Structural Pattern Matching (match/case)", "Modern Python 3.10+ branching overview."),
                    ],
                    key_concepts=["if/elif/else", "guard clause", "truthiness", "match/case"],
                ),
                _topic(
                    "py-loops-iteration",
                    "Loops, range(), break, continue & else",
                    "Iteration",
                    "Control repetition with for and while loops, enumerate(), zip(), loop control statements, and avoiding infinite loops.",
                    prereqs=["py-conditionals"],
                    objectives=[
                        "Choose between for and while loops appropriately.",
                        "Use enumerate() and zip() instead of manual index counters.",
                    ],
                    subtopics=[
                        ("for Loops & Iterables", "Iterating directly over sequences and range()."),
                        ("while Loops & Loop Invariants", "Termination conditions and sentinel loops."),
                        ("break, continue, pass & Loop else", "Fine-grained control flow and common bugs."),
                    ],
                    key_concepts=["for", "while", "range", "enumerate", "zip", "break/continue"],
                ),
            ],
        ),
        CurriculumModule(
            id="mod-py-data-structures",
            slug="core-data-structures",
            title="Strings & Built-in Collections",
            description="Choose and manipulate Python's core data structures accurately, understanding mutability and lookup costs.",
            order=3,
            stage_label="Core",
            is_core=True,
            topics=[
                _topic(
                    "py-strings",
                    "Strings, Slicing & Text Processing",
                    "Strings",
                    "Work with immutable Unicode strings, indexing, slicing, common string methods, formatting, and encoding basics.",
                    prereqs=["py-loops-iteration"],
                    objectives=[
                        "Slice and transform strings accurately without mutating in place.",
                        "Use f-strings, split/join, and handle whitespace/case normalization.",
                    ],
                    subtopics=[
                        ("Indexing, Slicing & Immutability", "Positive/negative indices, step slicing."),
                        ("String Methods & Formatting", "f-strings, strip, split, join, replace, find."),
                        ("Unicode & Bytes", "encode()/decode() basics for real-world text."),
                    ],
                    key_concepts=["immutability", "slicing", "f-strings", "Unicode", "bytes"],
                ),
                _topic(
                    "py-lists-tuples",
                    "Lists, Tuples & Mutability Pitfalls",
                    "Lists & Tuples",
                    "Use dynamic lists and immutable tuples, understand shallow vs deep copying, unpacking, and list comprehensions.",
                    prereqs=["py-strings"],
                    objectives=[
                        "Decide when a list vs tuple communicates the right invariant.",
                        "Prevent aliasing bugs when copying nested collections.",
                    ],
                    subtopics=[
                        ("List Operations & Slicing", "append, extend, insert, pop, sort vs sorted."),
                        ("Tuples & Unpacking", "Packing, unpacking, starred assignment, namedtuples."),
                        ("Shallow vs Deep Copy", "Why b = a does not copy a list."),
                        ("List Comprehensions", "Expressive transformations vs readable loops."),
                    ],
                    key_concepts=["mutability", "aliasing", "shallow copy", "unpacking", "comprehension"],
                ),
                _topic(
                    "py-dicts-sets",
                    "Dictionaries, Sets & Hashability",
                    "Dicts & Sets",
                    "Model mappings and unique collections using hash tables, key lookups, set algebra, and dict comprehensions.",
                    prereqs=["py-lists-tuples"],
                    objectives=[
                        "Exploit O(1) average lookup in dicts and sets.",
                        "Explain why dictionary keys and set members must be hashable.",
                    ],
                    subtopics=[
                        ("Dictionaries & Safe Access", "get(), setdefault(), items(), merging dicts."),
                        ("Sets & Set Operations", "Union, intersection, difference, deduplication."),
                        ("Hashability & Performance", "Why lists cannot be dict keys."),
                    ],
                    key_concepts=["hash table", "hashable", "O(1) lookup", "dict views", "set algebra"],
                ),
            ],
        ),
        CurriculumModule(
            id="mod-py-functions",
            slug="functions-scope-recursion",
            title="Functions, Scope & Recursion",
            description="Decompose problems into reusable, testable functions and master Python's scoping and argument model.",
            order=4,
            stage_label="Core",
            is_core=True,
            topics=[
                _topic(
                    "py-functions",
                    "Functions, Parameters & Return Values",
                    "Functions",
                    "Define clean functions using positional, keyword, default, *args, and **kwargs arguments while avoiding mutable default traps.",
                    prereqs=["py-dicts-sets"],
                    objectives=[
                        "Write pure and well-scoped functions with clear inputs and outputs.",
                        "Explain and avoid the mutable default argument bug.",
                    ],
                    subtopics=[
                        ("Arguments & Unpacking", "Positional, keyword, default, *args, **kwargs."),
                        ("Mutable Default Argument Pitfall", "Why def f(x=[]) persists state across calls."),
                        ("Docstrings & First-Class Functions", "Passing functions as arguments, lambda, key= functions."),
                    ],
                    key_concepts=["*args", "**kwargs", "mutable default", "first-class function", "lambda"],
                ),
                _topic(
                    "py-scope-closures",
                    "Scope (LEGB), Closures & Namespaces",
                    "Scope & Closures",
                    "Understand Local, Enclosing, Global, and Built-in name resolution, global/nonlocal, and closures capturing state.",
                    prereqs=["py-functions"],
                    objectives=[
                        "Trace name lookup using the LEGB rule.",
                        "Build and explain a simple closure.",
                    ],
                    subtopics=[
                        ("LEGB Resolution Rule", "How Python locates variable bindings."),
                        ("global & nonlocal Keywords", "Why minimizing shared mutable globals matters."),
                        ("Closures", "Functions remembering their enclosing scope."),
                    ],
                    key_concepts=["LEGB", "namespace", "nonlocal", "closure"],
                ),
                _topic(
                    "py-recursion",
                    "Recursion & the Call Stack",
                    "Recursion",
                    "Design recursive functions with base cases and shrinking subproblems, and recognize Python's recursion depth limits.",
                    prereqs=["py-scope-closures"],
                    objectives=[
                        "Trace stack frames for recursive calls.",
                        "Identify when iteration is safer than recursion in Python.",
                    ],
                    subtopics=[
                        ("Base Case & Recursive Step", "Structural induction on problems."),
                        ("Call Stack & Recursion Limit", "sys.getrecursionlimit() and stack overflow."),
                    ],
                    key_concepts=["base case", "call stack", "RecursionError", "memoization"],
                    interactive="recursion-lab",
                ),
            ],
        ),
        CurriculumModule(
            id="mod-py-modules-oop",
            slug="modules-oop",
            title="Modules, Packages & Object-Oriented Programming",
            description="Organize multi-file Python programs and model domain entities using classes, composition, and dunder methods.",
            order=5,
            stage_label="Intermediate",
            is_core=True,
            topics=[
                _topic(
                    "py-modules-packages",
                    "Modules, Packages & Imports",
                    "Modules & Packages",
                    "Structure projects into modules and packages, use __name__ == '__main__', and understand relative vs absolute imports.",
                    prereqs=["py-functions"],
                    objectives=[
                        "Organize reusable code across multiple .py files cleanly.",
                        "Diagnose circular import and ModuleNotFoundError issues.",
                    ],
                    subtopics=[
                        ("Import Mechanics & sys.path", "Absolute vs relative imports and caching."),
                        ("__init__.py & __name__ Guard", "Making modules importable and executable."),
                    ],
                    key_concepts=["module", "package", "__init__.py", "__name__", "circular import"],
                ),
                _topic(
                    "py-oop-core",
                    "Classes, Instances, Attributes & Methods",
                    "OOP Foundations",
                    "Model data and behavior with classes, __init__, instance vs class attributes, properties, and dataclasses.",
                    prereqs=["py-modules-packages"],
                    objectives=[
                        "Design cohesive classes with clear responsibilities.",
                        "Distinguish instance attributes from shared class attributes.",
                    ],
                    subtopics=[
                        ("Classes, self & __init__", "Constructing objects and instance state."),
                        ("Instance, Class & Static Methods", "@classmethod, @staticmethod, and @property."),
                        ("Dataclasses", "Reducing boilerplate with @dataclass."),
                    ],
                    key_concepts=["class", "self", "instance vs class attribute", "@property", "dataclass"],
                ),
                _topic(
                    "py-oop-design",
                    "Inheritance, Composition & Dunder Methods",
                    "OOP Design",
                    "Use composition over deep inheritance, override methods cleanly, understand MRO, and implement Python's data model methods.",
                    prereqs=["py-oop-core"],
                    objectives=[
                        "Explain when composition is preferable to inheritance.",
                        "Implement __repr__, __eq__, and __len__ correctly.",
                    ],
                    subtopics=[
                        ("Inheritance, super() & MRO", "Method resolution order and polymorphism."),
                        ("Composition & Duck Typing", "Protocols and flexible interfaces."),
                        ("Special (Dunder) Methods", "__str__, __repr__, __eq__, __lt__, __iter__."),
                    ],
                    key_concepts=["composition", "MRO", "super()", "duck typing", "dunder methods"],
                ),
            ],
        ),
        CurriculumModule(
            id="mod-py-robustness",
            slug="exceptions-files",
            title="Exceptions & File Handling",
            description="Write resilient programs that handle errors explicitly and work safely with files and structured formats.",
            order=6,
            stage_label="Intermediate",
            is_core=True,
            topics=[
                _topic(
                    "py-exceptions",
                    "Exceptions & Defensive Error Handling",
                    "Exceptions",
                    "Use try/except/else/finally, raise meaningful custom exceptions, and avoid silently swallowing errors.",
                    prereqs=["py-oop-core"],
                    objectives=[
                        "Catch specific exceptions instead of bare except clauses.",
                        "Define custom exception classes for domain errors.",
                    ],
                    subtopics=[
                        ("try / except / else / finally", "Control flow during exceptions."),
                        ("Raising & Custom Exceptions", "Exception hierarchy and chaining (from)."),
                    ],
                    key_concepts=["try/except", "finally", "raise", "exception chaining"],
                ),
                _topic(
                    "py-file-handling",
                    "File I/O, pathlib & Structured Data",
                    "File Handling",
                    "Read and write text, binary, CSV, and JSON files safely with pathlib.Path and context managers.",
                    prereqs=["py-exceptions"],
                    objectives=[
                        "Manipulate file paths cross-platform using pathlib.",
                        "Serialize and deserialize JSON and CSV safely with UTF-8 encoding.",
                    ],
                    subtopics=[
                        ("Reading/Writing Files Safely", "open(), encoding='utf-8', streaming large files."),
                        ("pathlib", "Modern path manipulation over os.path."),
                        ("JSON & CSV", "Parsing and writing structured data files."),
                    ],
                    key_concepts=["pathlib", "with open()", "UTF-8", "json", "csv"],
                ),
            ],
        ),
        CurriculumModule(
            id="mod-py-pythonic",
            slug="pythonic-advanced",
            title="Iterators, Generators, Decorators & Context Managers",
            description="Master the idioms that make Python expressive, memory-efficient, and maintainable.",
            order=7,
            stage_label="Advanced Core",
            is_core=True,
            topics=[
                _topic(
                    "py-iterators-generators",
                    "Iterators & Generators",
                    "Generators",
                    "Understand the iterator protocol, lazy evaluation with yield, generator expressions, and itertools.",
                    prereqs=["py-loops-iteration", "py-oop-design"],
                    objectives=[
                        "Build memory-efficient data pipelines with yield.",
                        "Distinguish an iterable from an iterator.",
                    ],
                    subtopics=[
                        ("Iterator Protocol", "__iter__ and __next__, StopIteration."),
                        ("Generator Functions & Expressions", "yield, lazy evaluation, single-pass exhaustion."),
                        ("itertools Essentials", "chain, islice, groupby, product."),
                    ],
                    key_concepts=["iterable vs iterator", "yield", "lazy evaluation", "itertools"],
                ),
                _topic(
                    "py-decorators",
                    "Decorators & Higher-Order Functions",
                    "Decorators",
                    "Write clean function decorators using closures and functools.wraps, including parameterized decorators.",
                    prereqs=["py-scope-closures", "py-functions"],
                    objectives=[
                        "Explain what @decorator syntax desugars to.",
                        "Preserve metadata with @functools.wraps.",
                    ],
                    subtopics=[
                        ("Decorator Mechanics", "Wrapping functions for logging, timing, caching."),
                        ("functools.wraps & Arguments", "Preserving __name__/__doc__ and decorator factories."),
                    ],
                    key_concepts=["@decorator", "functools.wraps", "higher-order function"],
                ),
                _topic(
                    "py-context-managers",
                    "Context Managers (with statement)",
                    "Context Managers",
                    "Manage deterministic cleanup of resources using __enter__/__exit__ and contextlib.contextmanager.",
                    prereqs=["py-exceptions", "py-file-handling"],
                    objectives=[
                        "Explain how with guarantees cleanup even when exceptions occur.",
                        "Write a custom context manager using contextlib.",
                    ],
                    subtopics=[
                        ("Protocol (__enter__ / __exit__)", "Exception propagation inside context managers."),
                        ("contextlib.contextmanager", "Concise generator-based context managers."),
                    ],
                    key_concepts=["with", "__enter__/__exit__", "contextlib", "resource safety"],
                ),
            ],
        ),
        CurriculumModule(
            id="mod-py-engineering",
            slug="standard-library-tooling-testing",
            title="Standard Library, Tooling, Type Hints & Software Organization",
            description="Transition from writing scripts to building reliable, testable, well-structured Python software.",
            order=8,
            stage_label="Engineering",
            is_core=True,
            topics=[
                _topic(
                    "py-stdlib",
                    "Essential Standard Library Modules",
                    "Standard Library",
                    "Use collections, datetime, re, math, random, logging, and subprocess effectively instead of reinventing them.",
                    prereqs=["py-modules-packages"],
                    objectives=[
                        "Pick the right stdlib module (Counter, defaultdict, datetime, logging) for common tasks.",
                    ],
                    subtopics=[
                        ("collections & functools", "Counter, defaultdict, deque, lru_cache."),
                        ("datetime, re & logging", "Timezone-aware dates, regex basics, structured logging."),
                    ],
                    key_concepts=["collections", "datetime", "regex", "logging"],
                ),
                _topic(
                    "py-envs-packages",
                    "Virtual Environments & Package Management",
                    "Environments & pip",
                    "Isolate dependencies with venv, pip, pyproject.toml, and reproducible lockfiles.",
                    prereqs=["py-modules-packages"],
                    objectives=[
                        "Create and activate a virtual environment and install pinned dependencies.",
                    ],
                    subtopics=[
                        ("venv & pip", "Why global installs cause dependency conflicts."),
                        ("pyproject.toml & Modern Tooling", "Packaging basics and project metadata."),
                    ],
                    key_concepts=["venv", "pip", "requirements.txt", "pyproject.toml"],
                ),
                _topic(
                    "py-testing-debugging",
                    "Testing, Debugging & Type Hints",
                    "Testing & Types",
                    "Write automated tests with pytest, use debuggers effectively, and add static type hints checked by mypy/pyright.",
                    prereqs=["py-exceptions", "py-envs-packages"],
                    objectives=[
                        "Write focused pytest unit tests with fixtures and assertions.",
                        "Annotate functions and data structures accurately with typing.",
                    ],
                    subtopics=[
                        ("pytest Basics", "Assertions, parametrization, fixtures, edge-case testing."),
                        ("Debugging", "Breakpoints, pdb, inspecting state instead of guess-editing."),
                        ("Type Hints", "list[int], dict[str, Any], Optional, Protocol, static checking."),
                    ],
                    key_concepts=["pytest", "pdb", "type hints", "mypy", "edge cases"],
                ),
                _topic(
                    "py-software-org",
                    "Software Organization & Clean Architecture",
                    "Project Structure",
                    "Separate configuration, domain logic, I/O boundaries, and tests into maintainable Python packages.",
                    prereqs=["py-testing-debugging"],
                    objectives=[
                        "Design a clean src/ package layout with minimal coupling.",
                    ],
                    subtopics=[
                        ("Package Layout", "Separating modules, entrypoints, configs, and tests."),
                        ("Code Quality", "Linting/formatting (ruff), docstrings, and refactoring signals."),
                    ],
                    key_concepts=["separation of concerns", "ruff", "src layout"],
                ),
            ],
        ),
    ]

    tracks = [
        ApplicationTrack(
            id="track-py-web",
            title="Web Development & APIs",
            description="Build backend web services, REST APIs, authentication, and database-backed apps using Python frameworks.",
            prerequisites=["py-oop-core", "py-exceptions", "py-envs-packages", "py-testing-debugging"],
            skills_involved=["HTTP & REST", "FastAPI", "Django", "Flask", "SQL & ORMs", "Authentication & Security"],
            typical_applications=["REST/JSON APIs", "SaaS backends", "Admin dashboards", "Microservices"],
            modules=[
                CurriculumModule(
                    id="mod-py-web-core",
                    slug="web-track-apis",
                    title="Web Frameworks, APIs & Databases",
                    description="Optional application track: compare Flask, FastAPI, and Django and ship a database-backed API.",
                    order=101,
                    stage_label="Optional Track",
                    is_core=False,
                    topics=[
                        _topic(
                            "py-web-http-fastapi",
                            "HTTP, REST APIs & FastAPI",
                            "FastAPI & APIs",
                            "Design endpoints, request validation with Pydantic, status codes, and async handlers in FastAPI.",
                            importance="optional",
                            prereqs=["py-oop-core", "py-envs-packages"],
                            interactive="api-lab",
                            track_id="track-py-web",
                        ),
                        _topic(
                            "py-web-django-flask",
                            "Django & Flask Architecture",
                            "Django & Flask",
                            "Compare batteries-included Django (ORM, auth, admin) with minimal Flask for web applications.",
                            importance="optional",
                            prereqs=["py-web-http-fastapi"],
                            track_id="track-py-web",
                        ),
                        _topic(
                            "py-web-databases",
                            "Databases, SQLAlchemy & Migrations",
                            "Databases & ORM",
                            "Persist application state with relational schemas, parameterized queries, and migrations.",
                            importance="optional",
                            prereqs=["py-web-http-fastapi"],
                            track_id="track-py-web",
                        ),
                    ],
                )
            ],
        ),
        ApplicationTrack(
            id="track-py-ml",
            title="Machine Learning & Deep Learning",
            description="Learn numerical computing, tabular modeling, evaluation, and neural networks using Python's ML ecosystem.",
            prerequisites=["py-lists-tuples", "py-dicts-sets", "py-functions", "py-envs-packages"],
            skills_involved=["NumPy", "pandas", "scikit-learn", "PyTorch", "Model Evaluation", "Feature Engineering"],
            typical_applications=["Classification & regression", "Recommendation systems", "NLP & vision", "Predictive modeling"],
            modules=[
                CurriculumModule(
                    id="mod-py-ml-core",
                    slug="ml-track-core",
                    title="Machine Learning Stack",
                    description="Optional application track for ML/AI engineering in Python.",
                    order=102,
                    stage_label="Optional Track",
                    is_core=False,
                    topics=[
                        _topic(
                            "py-ml-numpy-pandas",
                            "NumPy & pandas for Numerical Data",
                            "NumPy & pandas",
                            "Vectorized arrays, broadcasting, DataFrames, cleaning, and aggregation.",
                            importance="optional",
                            prereqs=["py-lists-tuples", "py-envs-packages"],
                            track_id="track-py-ml",
                        ),
                        _topic(
                            "py-ml-sklearn",
                            "Classical ML with scikit-learn",
                            "scikit-learn",
                            "Train/test splits, pipelines, cross-validation, regression, classification, and avoiding leakage.",
                            importance="optional",
                            prereqs=["py-ml-numpy-pandas"],
                            interactive="distribution-lab",
                            track_id="track-py-ml",
                        ),
                        _topic(
                            "py-ml-pytorch",
                            "Deep Learning Foundations with PyTorch",
                            "PyTorch",
                            "Tensors, autograd, neural network modules, training loops, and GPU awareness.",
                            importance="optional",
                            prereqs=["py-ml-sklearn"],
                            track_id="track-py-ml",
                        ),
                    ],
                )
            ],
        ),
        ApplicationTrack(
            id="track-py-ds",
            title="Data Science & Analytics",
            description="Clean, analyze, visualize, and communicate insights from real-world datasets.",
            prerequisites=["py-dicts-sets", "py-file-handling", "py-envs-packages"],
            skills_involved=["pandas", "SQL", "Matplotlib/Seaborn", "Exploratory Data Analysis", "Statistical Reasoning"],
            typical_applications=["Business analytics", "A/B testing", "Reporting pipelines", "Data storytelling"],
            modules=[
                CurriculumModule(
                    id="mod-py-ds-core",
                    slug="ds-track-core",
                    title="Analytics & Visualization",
                    description="Optional application track for exploratory data analysis and communication.",
                    order=103,
                    stage_label="Optional Track",
                    is_core=False,
                    topics=[
                        _topic(
                            "py-ds-eda-viz",
                            "Exploratory Data Analysis & Visualization",
                            "EDA & Charts",
                            "Distributions, outliers, missing data handling, and truthful visual encoding.",
                            importance="optional",
                            prereqs=["py-file-handling", "py-envs-packages"],
                            interactive="distribution-lab",
                            track_id="track-py-ds",
                        ),
                    ],
                )
            ],
        ),
        ApplicationTrack(
            id="track-py-auto",
            title="Automation & Scripting",
            description="Automate repetitive file operations, CLI workflows, web tasks, and scheduled jobs safely.",
            prerequisites=["py-file-handling", "py-stdlib"],
            skills_involved=["argparse/Typer", "pathlib & shutil", "subprocess", "requests/httpx", "Scheduling"],
            typical_applications=["DevOps scripts", "Data pipelines", "Batch file processing", "Internal CLI tools"],
            modules=[
                CurriculumModule(
                    id="mod-py-auto-core",
                    slug="auto-track-core",
                    title="CLI Tools & Task Automation",
                    description="Optional application track for everyday scripting and workflow automation.",
                    order=104,
                    stage_label="Optional Track",
                    is_core=False,
                    topics=[
                        _topic(
                            "py-auto-cli",
                            "Building CLI Tools & Safe Automation",
                            "CLI & Scripts",
                            "Command-line arguments, dry-run flags, idempotency, retries, and logging for automation.",
                            importance="optional",
                            prereqs=["py-file-handling", "py-stdlib"],
                            track_id="track-py-auto",
                        ),
                    ],
                )
            ],
        ),
    ]

    required = {
        "py-variables-types",
        "py-conditionals",
        "py-loops-iteration",
        "py-strings",
        "py-lists-tuples",
        "py-dicts-sets",
        "py-functions",
        "py-scope-closures",
        "py-modules-packages",
        "py-oop-core",
        "py-exceptions",
        "py-file-handling",
        "py-iterators-generators",
        "py-decorators",
        "py-context-managers",
        "py-testing-debugging",
    }
    return modules, tracks, required


def _build_dsa_blueprint(goal: GoalAnalysis) -> tuple[list[CurriculumModule], list[ApplicationTrack], set[str]]:
    lang = goal.implementation_language or "C"
    is_c = lang.strip().lower() == "c"
    c_note = (
        " Implement in C using explicit memory layout, pointers, structs, and malloc/free where needed."
        if is_c
        else f" Implement in {lang} with attention to memory and runtime trade-offs."
    )

    modules: list[CurriculumModule] = [
        CurriculumModule(
            id="mod-dsa-complexity",
            slug="algorithm-analysis",
            title="Algorithm Analysis & Complexity",
            description="Measure time and space growth rigorously before choosing or optimizing any data structure.",
            order=1,
            stage_label="Foundation",
            is_core=True,
            topics=[
                _topic(
                    "dsa-big-o",
                    "Asymptotic Analysis (Big-O, Big-Ω, Big-Θ)",
                    "Big-O Analysis",
                    f"Analyze worst, best, and average-case growth rates, space complexity, and amortized costs.{c_note}",
                    objectives=[
                        "Derive time and space complexity for loops and simple recurrences.",
                        "Compare growth classes: O(1), O(log n), O(n), O(n log n), O(n²), O(2ⁿ).",
                    ],
                    subtopics=[
                        ("Big-O, Ω, Θ Definitions", "Upper, lower, and tight asymptotic bounds."),
                        ("Space Complexity & Auxiliary Memory", "Input size vs extra memory including call stack."),
                        ("Amortized Analysis Intuition", "Why dynamic array resizing averages O(1)."),
                    ],
                    key_concepts=["Big-O", "Big-Theta", "auxiliary space", "amortized"],
                ),
                _topic(
                    "dsa-recurrences",
                    "Solving Recurrences & Master Theorem",
                    "Recurrences",
                    "Analyze recursive algorithms using recursion trees, substitution, and the Master Theorem.",
                    prereqs=["dsa-big-o"],
                    subtopics=[
                        ("Recursion Tree Method", "Summing work per level across depth."),
                        ("Master Theorem", "Quick bounds for divide-and-conquer recurrences."),
                    ],
                    key_concepts=["recurrence", "recursion tree", "Master Theorem"],
                ),
            ],
        ),
        CurriculumModule(
            id="mod-dsa-arrays-strings",
            slug="arrays-and-strings",
            title="Arrays & Strings",
            description="Contiguous memory structures, pointer arithmetic (in C), sliding windows, and in-place patterns.",
            order=2,
            stage_label="Core Data Structures",
            is_core=True,
            topics=[
                _topic(
                    "dsa-arrays",
                    f"Arrays & Contiguous Memory ({lang})" if is_c else "Arrays & Dynamic Arrays",
                    "Arrays",
                    (
                        "Static vs dynamic arrays (malloc/realloc/free), pointer arithmetic, cache locality, insertion/deletion shifts, and boundary safety."
                        if is_c
                        else "Indexing, resizing, cache locality, insertion/deletion costs, and common array bugs."
                    ),
                    prereqs=["dsa-big-o"],
                    subtopics=[
                        ("Contiguous Layout & Pointer Arithmetic", "Address calculation base + i * sizeof(T).") if is_c else ("Indexing & Memory Layout", "Why random access is O(1)."),
                        ("Dynamic Arrays & Resizing", "malloc/realloc/free and capacity doubling.") if is_c else ("Amortized Growth", "Capacity doubling strategy."),
                        ("Prefix Sums & Difference Arrays", "Range queries in O(1) after O(n) preprocessing."),
                        ("Two Pointers & Sliding Window", "Solving subarray problems in O(n) time."),
                    ],
                    key_concepts=["contiguous memory", "pointer arithmetic", "malloc/realloc", "two pointers", "sliding window"] if is_c else ["two pointers", "sliding window", "prefix sum"],
                ),
                _topic(
                    "dsa-strings",
                    f"Strings & Character Arrays ({lang})" if is_c else "Strings & Pattern Matching",
                    "Strings",
                    (
                        "Null-terminated char arrays in C, buffer-overflow prevention, string traversal, frequency arrays, and pattern matching basics."
                        if is_c
                        else "Immutability, character counting, palindromes, anagrams, and substring search."
                    ),
                    prereqs=["dsa-arrays"],
                    subtopics=[
                        ("Null-Terminated Strings & Safety", "strlen, strncpy, avoiding buffer overruns.") if is_c else ("Character Counting", "Frequency maps and arrays."),
                        ("Classic String Patterns", "Two-pointer palindrome, anagram checks, reversal."),
                        ("Naive vs KMP Pattern Matching", "Overview of avoiding redundant comparisons."),
                    ],
                    key_concepts=["null terminator", "buffer safety", "frequency array", "KMP"] if is_c else ["frequency array", "KMP", "substring"],
                ),
            ],
        ),
        CurriculumModule(
            id="mod-dsa-searching",
            slug="searching-algorithms",
            title="Searching Algorithms",
            description="Locate elements and answer monotonic search problems efficiently.",
            order=3,
            stage_label="Algorithms",
            is_core=True,
            topics=[
                _topic(
                    "dsa-linear-search",
                    "Linear Search",
                    "Linear Search",
                    f"Sequential scanning of unsorted data, early exit, sentinel optimization, and complexity.{c_note}",
                    prereqs=["dsa-arrays"],
                    key_concepts=["O(n)", "unsorted data", "sentinel"],
                ),
                _topic(
                    "dsa-binary-search",
                    "Binary Search & Search on Answer",
                    "Binary Search",
                    f"Halve sorted search spaces iteratively and recursively, prevent mid overflow (low + (high-low)/2), and apply lower/upper bound variants.{c_note}",
                    prereqs=["dsa-linear-search", "dsa-big-o"],
                    objectives=[
                        "Implement iterative and recursive binary search in C without mid integer overflow.",
                        "Explain the loop invariant and why time complexity is O(log n).",
                        "Adapt binary search for lower/upper bounds and monotonic search-on-answer problems.",
                    ],
                    subtopics=[
                        ("Iterative & Recursive Binary Search", "Loop invariants and mid-overflow safety."),
                        ("Lower Bound & Upper Bound", "First/last occurrence with duplicates."),
                        ("Binary Search on Answer", "Applying binary search to monotonic feasibility predicates."),
                    ],
                    key_concepts=["O(log n)", "loop invariant", "mid overflow", "lower_bound"],
                    interactive="binary-search-lab",
                ),
            ],
        ),
        CurriculumModule(
            id="mod-dsa-sorting",
            slug="sorting-algorithms",
            title="Sorting Algorithms",
            description="Every major sorting algorithm as an independent unit with mechanics, stability, in-place behavior, C implementation, and trade-offs.",
            order=4,
            stage_label="Algorithms",
            is_core=True,
            topics=[
                _topic(
                    "dsa-bubble-sort",
                    "Bubble Sort",
                    "Bubble Sort",
                    f"Adjacent comparison and swapping passes with early-termination flag. Understand O(n²) vs O(n) best case and stability.{c_note}",
                    prereqs=["dsa-arrays"],
                    objectives=[
                        "Implement Bubble Sort in C with an early-termination swapped flag.",
                        "Trace passes, comparisons, and swaps on a small unsorted array.",
                        "Analyze best (O(n)), average/worst (O(n²)), space (O(1)), and stability.",
                    ],
                    key_concepts=["O(n²)", "stable", "in-place", "early exit"],
                    interactive="sorting-lab",
                ),
                _topic(
                    "dsa-selection-sort",
                    "Selection Sort",
                    "Selection Sort",
                    f"Select minimum element per pass to minimize total swaps (at most n-1). Analyze why it is not stable by default.{c_note}",
                    prereqs=["dsa-arrays"],
                    objectives=[
                        "Implement Selection Sort in C finding the minimum index each pass.",
                        "Explain why it performs at most n-1 swaps and why it is unstable by default.",
                    ],
                    key_concepts=["O(n²)", "minimal swaps", "unstable", "in-place"],
                    interactive="sorting-lab",
                ),
                _topic(
                    "dsa-insertion-sort",
                    "Insertion Sort",
                    "Insertion Sort",
                    f"Build a sorted prefix by shifting elements. Explain why it excels on small or nearly-sorted arrays and inside TimSort/IntroSort.{c_note}",
                    prereqs=["dsa-arrays"],
                    objectives=[
                        "Implement Insertion Sort in C by shifting elements into the sorted prefix.",
                        "Explain why it achieves O(n) best-case time on nearly-sorted inputs.",
                    ],
                    key_concepts=["O(n²)", "O(n) nearly sorted", "stable", "adaptive"],
                    interactive="sorting-lab",
                ),
                _topic(
                    "dsa-merge-sort",
                    "Merge Sort (Divide & Conquer)",
                    "Merge Sort",
                    f"Recursively split and stably merge sorted halves in guaranteed O(n log n) time using O(n) auxiliary memory.{c_note}",
                    prereqs=["dsa-insertion-sort", "dsa-recurrences"],
                    objectives=[
                        "Implement recursive Merge Sort and the merge subroutine in C with proper malloc/free.",
                        "Derive guaranteed O(n log n) time and O(n) auxiliary space using the recurrence T(n) = 2T(n/2) + O(n).",
                        "Explain why Merge Sort is stable and compare its trade-offs against Quick Sort and Heap Sort.",
                    ],
                    key_concepts=["O(n log n)", "divide and conquer", "stable", "O(n) space"],
                    interactive="sorting-lab",
                ),
                _topic(
                    "dsa-quick-sort",
                    "Quick Sort & Partition Schemes",
                    "Quick Sort",
                    f"Partition around a pivot (Lomuto & Hoare), analyze O(n log n) average vs O(n²) worst case, and pivot selection strategies.{c_note}",
                    prereqs=["dsa-merge-sort"],
                    objectives=[
                        "Implement Quick Sort in C using Lomuto and explain how Hoare partitioning differs.",
                        "Analyze O(n log n) average time, O(n²) worst-case triggers, and pivot selection strategies.",
                        "Explain in-place behavior, stack depth, and why Quick Sort is unstable.",
                    ],
                    subtopics=[
                        ("Lomuto vs Hoare Partitioning", "Pointer movement and edge cases."),
                        ("Pivot Choice & Worst Case", "Randomized/median-of-three pivots against sorted input."),
                        ("Tail Call & Stack Depth", "Keeping recursion stack O(log n)."),
                    ],
                    key_concepts=["partition", "pivot", "in-place", "unstable", "O(n log n) avg"],
                    interactive="sorting-lab",
                ),
                _topic(
                    "dsa-heap-sort",
                    "Heap Sort",
                    "Heap Sort",
                    f"Build a max-heap in O(n) and repeatedly extract the maximum for guaranteed O(n log n) time and O(1) extra space.{c_note}",
                    prereqs=["dsa-quick-sort"],
                    key_concepts=["heapify", "O(n log n)", "in-place", "O(1) space"],
                    interactive="sorting-lab",
                ),
                _topic(
                    "dsa-counting-sort",
                    "Counting Sort (Non-Comparison)",
                    "Counting Sort",
                    f"Break the Ω(n log n) comparison lower bound using frequency counting and prefix sums for bounded integer keys.{c_note}",
                    prereqs=["dsa-arrays"],
                    key_concepts=["O(n + k)", "non-comparison", "stable", "prefix sum"],
                ),
                _topic(
                    "dsa-radix-sort",
                    "Radix Sort",
                    "Radix Sort",
                    f"Sort integers digit-by-digit (LSD) using a stable subroutine like Counting Sort in O(d(n + b)) time.{c_note}",
                    prereqs=["dsa-counting-sort"],
                    key_concepts=["LSD", "O(d(n+k))", "stable subroutine"],
                ),
            ],
        ),
        CurriculumModule(
            id="mod-dsa-linked-lists",
            slug="linked-lists",
            title="Linked Lists",
            description="Dynamic pointer-based linear structures: singly, doubly, and circular linked lists with careful memory cleanup.",
            order=5,
            stage_label="Core Data Structures",
            is_core=True,
            topics=[
                _topic(
                    "dsa-singly-linked-list",
                    f"Singly Linked List ({lang})" if is_c else "Singly Linked List",
                    "Singly Linked List",
                    f"Nodes, head/tail pointers, insertion, deletion, traversal, reversal, cycle detection (Floyd's), and avoiding dangling pointers/memory leaks.{c_note}",
                    prereqs=["dsa-arrays"],
                    objectives=[
                        "Define struct Node and allocate/free nodes safely without memory leaks or dangling pointers.",
                        "Implement insertion, deletion, traversal, and iterative reversal handling empty and single-node edge cases.",
                        "Apply fast/slow pointers for finding the middle node and detecting cycles.",
                    ],
                    subtopics=[
                        ("struct Node & Dynamic Allocation", "Creating and freeing nodes safely in C.") if is_c else ("Node Structure", "Value and next reference."),
                        ("Insert/Delete/Reverse", "Head, tail, middle, and iterative/recursive reversal."),
                        ("Fast & Slow Pointers", "Middle node and Floyd's cycle detection."),
                    ],
                    key_concepts=["struct Node", "next pointer", "malloc/free", "Floyd cycle"] if is_c else ["head/tail", "reversal", "Floyd cycle"],
                    interactive="linked-list-lab",
                ),
                _topic(
                    "dsa-doubly-circular-list",
                    "Doubly & Circular Linked Lists",
                    "Doubly & Circular",
                    f"Bidirectional traversal with prev/next pointers, O(1) deletion given a node, circular links, and LRU cache foundation.{c_note}",
                    prereqs=["dsa-singly-linked-list"],
                    key_concepts=["prev/next", "circular link", "sentinel head"],
                    interactive="linked-list-lab",
                ),
            ],
        ),
        CurriculumModule(
            id="mod-dsa-stacks-queues",
            slug="stacks-queues-deques",
            title="Stacks, Queues & Deques",
            description="LIFO and FIFO abstractions implemented with arrays and linked lists, plus monotonic variants.",
            order=6,
            stage_label="Core Data Structures",
            is_core=True,
            topics=[
                _topic(
                    "dsa-stacks",
                    "Stacks & Monotonic Stack",
                    "Stacks",
                    f"LIFO operations (push, pop, peek), overflow/underflow handling, expression evaluation, balanced parentheses, and monotonic stack patterns.{c_note}",
                    prereqs=["dsa-arrays", "dsa-singly-linked-list"],
                    objectives=[
                        "Implement a LIFO stack in C with both an array and a linked list, guarding against overflow and underflow.",
                        "Apply stacks to balanced parentheses and infix-to-postfix expression evaluation.",
                        "Recognize monotonic stack problems such as Next Greater Element.",
                    ],
                    subtopics=[
                        ("Array & Linked-List Stack", "Top index, overflow/underflow checks."),
                        ("Expression & Parenthesis Matching", "Infix to postfix and valid brackets."),
                        ("Monotonic Stack", "Next greater element and histogram area intuition."),
                    ],
                    key_concepts=["LIFO", "push/pop", "overflow/underflow", "monotonic stack"],
                    interactive="stack-lab",
                ),
                _topic(
                    "dsa-queues-deques",
                    "Queues, Circular Queues & Deques",
                    "Queues & Deques",
                    f"FIFO operations, circular buffer wrap-around modulo arithmetic, linked queues, and double-ended queues.{c_note}",
                    prereqs=["dsa-stacks"],
                    key_concepts=["FIFO", "circular queue", "front/rear", "deque"],
                ),
            ],
        ),
        CurriculumModule(
            id="mod-dsa-hashing",
            slug="hashing",
            title="Hashing & Hash Tables",
            description="Achieve average O(1) lookup, insertion, and deletion with hash functions and collision resolution.",
            order=7,
            stage_label="Core Data Structures",
            is_core=True,
            topics=[
                _topic(
                    "dsa-hashing",
                    "Hash Functions & Collision Resolution",
                    "Hash Tables",
                    f"Division/multiplication hashing, separate chaining vs open addressing (linear/quadratic probing, double hashing), load factor, and rehashing.{c_note}",
                    prereqs=["dsa-arrays", "dsa-singly-linked-list"],
                    key_concepts=["hash function", "chaining", "open addressing", "load factor", "rehashing"],
                ),
            ],
        ),
        CurriculumModule(
            id="mod-dsa-trees-heaps",
            slug="trees-bst-heaps",
            title="Trees, Binary Search Trees & Heaps",
            description="Hierarchical structures, recursive traversals, ordering invariants, balancing, and priority queues.",
            order=8,
            stage_label="Hierarchical Structures",
            is_core=True,
            topics=[
                _topic(
                    "dsa-binary-trees",
                    "Trees & Binary Tree Traversals",
                    "Binary Trees",
                    f"Tree terminology, preorder/inorder/postorder (recursive & iterative), level-order BFS, height, diameter, and LCA.{c_note}",
                    prereqs=["dsa-singly-linked-list", "dsa-stacks", "dsa-queues-deques"],
                    interactive="recursion-lab",
                    key_concepts=["preorder", "inorder", "postorder", "level-order", "LCA"],
                ),
                _topic(
                    "dsa-bst",
                    "Binary Search Trees (BST) & Balancing Intuition",
                    "BST & AVL",
                    f"BST invariant, search/insert/delete (0, 1, 2 children), skewing to O(n), and AVL/Red-Black balancing concepts.{c_note}",
                    prereqs=["dsa-binary-trees"],
                    key_concepts=["BST invariant", "successor", "AVL rotation", "O(log n)"],
                ),
                _topic(
                    "dsa-heaps",
                    "Heaps & Priority Queues",
                    "Heaps",
                    f"Binary heap array representation (2i+1, 2i+2), sift-up/sift-down, build-heap in O(n), and top-K problems.{c_note}",
                    prereqs=["dsa-binary-trees", "dsa-arrays"],
                    key_concepts=["min-heap", "max-heap", "sift-down", "priority queue"],
                ),
            ],
        ),
        CurriculumModule(
            id="mod-dsa-graphs",
            slug="graphs",
            title="Graphs & Graph Algorithms",
            description="Model arbitrary relationships with adjacency lists/matrices, traversals, topological sort, shortest paths, and MSTs.",
            order=9,
            stage_label="Graphs",
            is_core=True,
            topics=[
                _topic(
                    "dsa-graph-rep-traversal",
                    "Graph Representations, BFS & DFS",
                    "Graph BFS / DFS",
                    f"Directed/undirected/weighted graphs, adjacency matrix vs list, BFS shortest unweighted path, DFS cycle detection, and connected components.{c_note}",
                    prereqs=["dsa-queues-deques", "dsa-stacks", "dsa-binary-trees"],
                    key_concepts=["adjacency list", "adjacency matrix", "BFS", "DFS", "visited array"],
                ),
                _topic(
                    "dsa-topo-sort",
                    "Topological Sorting (DAGs)",
                    "Topological Sort",
                    f"Ordering dependencies in Directed Acyclic Graphs using Kahn's algorithm (BFS) and DFS finish times.{c_note}",
                    prereqs=["dsa-graph-rep-traversal"],
                    key_concepts=["DAG", "in-degree", "Kahn's algorithm"],
                ),
                _topic(
                    "dsa-shortest-paths",
                    "Shortest Paths: Dijkstra & Bellman-Ford",
                    "Shortest Paths",
                    f"Greedy relaxation with priority queue (Dijkstra for non-negative weights) and negative-weight/cycle handling (Bellman-Ford).{c_note}",
                    prereqs=["dsa-graph-rep-traversal", "dsa-heaps"],
                    key_concepts=["edge relaxation", "Dijkstra", "Bellman-Ford", "negative cycle"],
                ),
                _topic(
                    "dsa-mst",
                    "Minimum Spanning Trees: Kruskal & Prim",
                    "MST (Kruskal/Prim)",
                    f"Connect all vertices at minimum total edge weight using greedy cut/cycle properties (uses Disjoint Set Union for Kruskal's cycle check).{c_note}",
                    prereqs=["dsa-shortest-paths"],
                    related=["dsa-dsu"],
                    key_concepts=["MST", "Kruskal", "Prim", "greedy cut"],
                ),
            ],
        ),
        CurriculumModule(
            id="mod-dsa-paradigms",
            slug="algorithmic-paradigms",
            title="Algorithmic Paradigms & Problem Solving",
            description="Recognize and apply core design strategies: recursion, divide & conquer, greedy, backtracking, and dynamic programming.",
            order=10,
            stage_label="Paradigms",
            is_core=True,
            topics=[
                _topic(
                    "dsa-divide-conquer",
                    "Divide & Conquer Strategy",
                    "Divide & Conquer",
                    "Decompose problems into independent subproblems, solve recursively, and combine results cleanly.",
                    prereqs=["dsa-merge-sort", "dsa-binary-search"],
                    interactive="recursion-lab",
                    key_concepts=["decompose", "conquer", "combine"],
                ),
                _topic(
                    "dsa-greedy",
                    "Greedy Algorithms & Exchange Arguments",
                    "Greedy",
                    "Identify greedy-choice property and optimal substructure (interval scheduling, fractional knapsack, Huffman intuition) and counterexamples where greedy fails.",
                    prereqs=["dsa-sorting-overview" if False else "dsa-quick-sort"],
                    key_concepts=["greedy choice", "interval scheduling", "counterexample"],
                ),
                _topic(
                    "dsa-backtracking",
                    "Backtracking & State Space Search",
                    "Backtracking",
                    f"Explore decision trees with choose → explore → unchoose and pruning (subsets, permutations, N-Queens).{c_note}",
                    prereqs=["dsa-divide-conquer"],
                    key_concepts=["pruning", "choose/unchoose", "decision tree"],
                ),
                _topic(
                    "dsa-dp",
                    "Dynamic Programming (Memoization & Tabulation)",
                    "Dynamic Programming",
                    f"Overlapping subproblems, optimal substructure, defining state & transitions, top-down memoization vs bottom-up tabulation (1D, 2D, knapsack, LIS, LCS).{c_note}",
                    prereqs=["dsa-backtracking", "dsa-recurrences"],
                    subtopics=[
                        ("State, Transition & Base Case", "Formulating DP cleanly before writing code."),
                        ("Memoization vs Tabulation", "Time/space trade-offs and rolling arrays."),
                        ("Classic DP Patterns", "Climbing stairs, coin change, 0/1 knapsack, LCS, LIS."),
                    ],
                    key_concepts=["state transition", "memoization", "tabulation", "optimal substructure"],
                ),
            ],
        ),
        CurriculumModule(
            id="mod-dsa-advanced",
            slug="bit-dsu-advanced",
            title="Bit Manipulation, DSU & Advanced Structures",
            description="Low-level bit tricks, Disjoint Set Union, and optional advanced structures scoped to mastery goals.",
            order=11,
            stage_label="Advanced",
            is_core=True,
            topics=[
                _topic(
                    "dsa-bit-manipulation",
                    "Bit Manipulation",
                    "Bit Manipulation",
                    f"AND, OR, XOR, shifts, masks, checking/setting/clearing bits, power-of-two checks, and XOR cancellation patterns.{c_note}",
                    prereqs=["dsa-arrays"],
                    key_concepts=["bitmask", "XOR", "left/right shift", "n & (n-1)"],
                ),
                _topic(
                    "dsa-dsu",
                    "Disjoint Set Union (Union-Find)",
                    "Union-Find (DSU)",
                    f"Track connected components with path compression and union by rank/size in near-constant amortized time.{c_note}",
                    prereqs=["dsa-arrays"],
                    key_concepts=["path compression", "union by rank", "inverse Ackermann"],
                ),
                _topic(
                    "dsa-tries",
                    "Tries (Prefix Trees)",
                    "Tries",
                    f"Store strings by shared prefixes for fast autocomplete and prefix matching.{c_note}",
                    importance="recommended",
                    prereqs=["dsa-strings", "dsa-binary-trees"],
                    key_concepts=["prefix tree", "end-of-word flag", "O(L) lookup"],
                ),
                _topic(
                    "dsa-segment-tree",
                    "Segment Trees & Fenwick Trees (Overview)",
                    "Segment / Fenwick",
                    "Range queries and point/range updates in O(log n) for advanced problem solving.",
                    importance="advanced",
                    prereqs=["dsa-binary-trees", "dsa-arrays"],
                    key_concepts=["range query", "lazy propagation", "BIT"],
                ),
            ],
        ),
    ]

    required = {
        "dsa-big-o",
        "dsa-arrays",
        "dsa-strings",
        "dsa-linear-search",
        "dsa-binary-search",
        "dsa-bubble-sort",
        "dsa-selection-sort",
        "dsa-insertion-sort",
        "dsa-merge-sort",
        "dsa-quick-sort",
        "dsa-heap-sort",
        "dsa-counting-sort",
        "dsa-radix-sort",
        "dsa-singly-linked-list",
        "dsa-stacks",
        "dsa-queues-deques",
        "dsa-hashing",
        "dsa-binary-trees",
        "dsa-bst",
        "dsa-heaps",
        "dsa-graph-rep-traversal",
        "dsa-shortest-paths",
        "dsa-greedy",
        "dsa-backtracking",
        "dsa-dp",
        "dsa-bit-manipulation",
        "dsa-dsu",
    }
    return modules, [], required


def _build_calculus_blueprint(goal: GoalAnalysis) -> tuple[list[CurriculumModule], list[ApplicationTrack], set[str]]:
    modules = [
        CurriculumModule(
            id="mod-calc-prereqs",
            slug="calculus-prerequisites",
            title="Mathematical Prerequisites & Function Thinking",
            description="Ensure fluency with functions, graphs, rate-of-change intuition, algebra, and trigonometry before taking limits.",
            order=1,
            stage_label="Prerequisites",
            is_core=True,
            topics=[
                _topic(
                    "calc-functions-graphs",
                    "Functions, Domain/Range & Transformations",
                    "Functions & Graphs",
                    "Definitions of functions, composition, inverses, polynomial/rational/exponential/log graphs, and average rate of change.",
                    subtopics=[
                        ("Function Notation & Domain/Range", "Formal mapping intuition and restrictions."),
                        ("Average Rate of Change (Secant Slope)", "(f(b) - f(a)) / (b - a) as a bridge to derivatives."),
                        ("Trig, Exponential & Log Review", "Unit circle, identities, and log laws."),
                    ],
                    key_concepts=["domain/range", "composition", "inverse", "secant slope"],
                    interactive="calculus-graph-lab",
                ),
            ],
        ),
        CurriculumModule(
            id="mod-calc-limits",
            slug="limits-continuity",
            title="Limits & Continuity",
            description="Formalize 'approaching a value' — the conceptual foundation behind both differentiation and integration.",
            order=2,
            stage_label="Foundation",
            is_core=True,
            topics=[
                _topic(
                    "calc-limits-intuition",
                    "Concept of a Limit & Limit Laws",
                    "Limits",
                    "One-sided limits, graphical/numerical intuition, algebraic evaluation (factoring, rationalizing), and indeterminate forms.",
                    prereqs=["calc-functions-graphs"],
                    subtopics=[
                        ("Intuitive & Graphical Meaning", "Approaching a point vs the value at that point."),
                        ("One-Sided Limits & Existence", "When left and right limits agree or diverge."),
                        ("Algebraic Techniques & Squeeze Theorem", "Evaluating 0/0 forms cleanly."),
                        ("Formal ε-δ Definition (Intro)", "Precise quantification of closeness."),
                    ],
                    key_concepts=["one-sided limit", "indeterminate 0/0", "Squeeze Theorem", "ε-δ"],
                    interactive="calculus-graph-lab",
                ),
                _topic(
                    "calc-continuity",
                    "Continuity & Discontinuities",
                    "Continuity",
                    "Three-condition definition of continuity, removable/jump/infinite discontinuities, and the Intermediate Value Theorem.",
                    prereqs=["calc-limits-intuition"],
                    key_concepts=["removable discontinuity", "jump", "IVT"],
                ),
            ],
        ),
        CurriculumModule(
            id="mod-calc-diff",
            slug="differentiation",
            title="Differentiation: Meaning, Definition & Rules",
            description="Understand the derivative geometrically, physically, and formally — then derive and master every differentiation rule.",
            order=3,
            stage_label="Core Calculus",
            is_core=True,
            topics=[
                _topic(
                    "calc-derivative-definition",
                    "The Derivative: Concept, Geometry & Limit Definition",
                    "Derivative Definition",
                    "Instantaneous rate of change, secant approaching tangent, formal difference quotient f'(x) = lim(h→0) [f(x+h)-f(x)]/h, and differentiability vs continuity.",
                    prereqs=["calc-continuity"],
                    subtopics=[
                        ("Geometric Meaning (Tangent Line)", "Limit of secant slopes at a point."),
                        ("Formal Limit Definition", "Computing derivatives from first principles."),
                        ("Differentiability vs Continuity", "Corners, cusps, and vertical tangents."),
                    ],
                    key_concepts=["tangent slope", "difference quotient", "instantaneous rate", "differentiability"],
                    interactive="calculus-graph-lab",
                ),
                _topic(
                    "calc-diff-rules-basic",
                    "Power, Constant, Sum, Product & Quotient Rules",
                    "Core Diff Rules",
                    "Derivations from the limit definition, worked problem patterns, and avoiding the classic (fg)' ≠ f'g' misconception.",
                    prereqs=["calc-derivative-definition"],
                    subtopics=[
                        ("Power, Constant & Linearity Rules", "Proof for positive integer exponents."),
                        ("Product Rule Derivation & Use", "d/dx[fg] = f'g + fg'."),
                        ("Quotient Rule Derivation & Use", "d/dx[f/g] = (f'g - fg') / g²."),
                    ],
                    key_concepts=["power rule", "product rule", "quotient rule"],
                ),
                _topic(
                    "calc-chain-rule",
                    "Chain Rule & Composite Functions",
                    "Chain Rule",
                    "Differentiating nested functions using Leibniz notation dy/dx = (dy/du)(du/dx) and recognizing inner vs outer layers.",
                    prereqs=["calc-diff-rules-basic"],
                    key_concepts=["composite function", "Leibniz notation", "inner/outer derivative"],
                ),
                _topic(
                    "calc-implicit-log-trig",
                    "Trig, Exponential, Log, Implicit & Inverse Differentiation",
                    "Implicit & Trig Diff",
                    "Derivatives of sin/cos/tan/eˣ/ln(x), implicit differentiation for non-functions, logarithmic differentiation, and higher-order derivatives.",
                    prereqs=["calc-chain-rule"],
                    key_concepts=["implicit differentiation", "logarithmic differentiation", "higher-order derivatives"],
                ),
            ],
        ),
        CurriculumModule(
            id="mod-calc-diff-apps",
            slug="applications-of-derivatives",
            title="Applications of Derivatives",
            description="Apply differentiation to analyze motion, curve shape, optimization, linear approximation, and indeterminate limits.",
            order=4,
            stage_label="Applications",
            is_core=True,
            topics=[
                _topic(
                    "calc-mvt-rolle",
                    "Extreme Value, Rolle's & Mean Value Theorems",
                    "MVT & Rolle's",
                    "Connect local behavior (f' = 0) to global function guarantees and monotonicity proofs.",
                    prereqs=["calc-derivative-definition"],
                    key_concepts=["EVT", "Rolle's theorem", "Mean Value Theorem"],
                ),
                _topic(
                    "calc-curve-sketching",
                    "Critical Points, Concavity & Curve Sketching",
                    "Curve Analysis",
                    "First and second derivative tests, inflection points, intervals of increase/decrease, and asymptotic behavior.",
                    prereqs=["calc-diff-rules-basic", "calc-mvt-rolle"],
                    interactive="calculus-graph-lab",
                    key_concepts=["critical point", "inflection point", "concavity", "second derivative test"],
                ),
                _topic(
                    "calc-optimization-rates",
                    "Optimization & Related Rates",
                    "Optimization",
                    "Translate word problems into objective functions, constraints, implicit time derivatives, and verify global extrema.",
                    prereqs=["calc-curve-sketching", "calc-implicit-log-trig"],
                    key_concepts=["objective function", "constraints", "related rates"],
                ),
                _topic(
                    "calc-lhopital-linear",
                    "Linear Approximation & L'Hôpital's Rule",
                    "L'Hôpital & Linearization",
                    "Tangent line approximations, differentials, and evaluating 0/0 and ∞/∞ limits responsibly (checking hypotheses!).",
                    prereqs=["calc-diff-rules-basic"],
                    key_concepts=["linearization", "L'Hôpital's rule", "indeterminate form"],
                ),
            ],
        ),
        CurriculumModule(
            id="mod-calc-integration",
            slug="integration",
            title="Integration & the Fundamental Theorem",
            description="Build from area accumulation and Riemann sums to antiderivatives and the bridge connecting derivatives and integrals.",
            order=5,
            stage_label="Core Calculus",
            is_core=True,
            topics=[
                _topic(
                    "calc-antiderivatives",
                    "Antiderivatives & Indefinite Integrals",
                    "Antiderivatives",
                    "Reversing differentiation, the constant of integration +C, and standard integral formulas.",
                    prereqs=["calc-diff-rules-basic"],
                    key_concepts=["antiderivative", "constant +C", "family of functions"],
                ),
                _topic(
                    "calc-riemann-definite",
                    "Riemann Sums & Definite Integrals",
                    "Definite Integrals",
                    "Accumulation as limits of left/right/midpoint sums, signed area, and properties of definite integrals.",
                    prereqs=["calc-antiderivatives", "calc-limits-intuition"],
                    interactive="calculus-graph-lab",
                    key_concepts=["Riemann sum", "signed area", "definite integral"],
                ),
                _topic(
                    "calc-ftc",
                    "Fundamental Theorem of Calculus (Parts 1 & 2)",
                    "Fundamental Theorem",
                    "Understand why differentiation and integration are inverse operations and evaluate definite integrals efficiently.",
                    prereqs=["calc-riemann-definite", "calc-derivative-definition"],
                    key_concepts=["FTC Part 1", "FTC Part 2", "accumulation function"],
                ),
            ],
        ),
        CurriculumModule(
            id="mod-calc-int-techniques",
            slug="integration-techniques",
            title="Integration Techniques & Problem Patterns",
            description="Recognize which integration method fits a given integrand instead of guessing blindly.",
            order=6,
            stage_label="Techniques",
            is_core=True,
            topics=[
                _topic(
                    "calc-u-sub",
                    "u-Substitution",
                    "u-Substitution",
                    "Reversing the chain rule for indefinite and definite integrals (updating limits of integration properly).",
                    prereqs=["calc-ftc", "calc-chain-rule"],
                    key_concepts=["u-substitution", "differential du", "changing limits"],
                ),
                _topic(
                    "calc-by-parts",
                    "Integration by Parts",
                    "By Parts",
                    "Derived from the product rule: ∫u dv = uv - ∫v du, LIATE heuristic, and tabular integration.",
                    prereqs=["calc-u-sub"],
                    key_concepts=["LIATE", "product rule inverse", "tabular method"],
                ),
                _topic(
                    "calc-partial-trig-improper",
                    "Partial Fractions, Trig Substitution & Improper Integrals",
                    "Partial Frac & Improper",
                    "Decompose rational integrands, handle infinite limits/discontinuities, and test convergence.",
                    importance="recommended",
                    prereqs=["calc-by-parts"],
                    key_concepts=["partial fractions", "trig substitution", "improper integral", "convergence"],
                ),
            ],
        ),
        CurriculumModule(
            id="mod-calc-apps-series",
            slug="integration-applications-series",
            title="Applications of Integration & Series (Optional Extension)",
            description="Geometric/physical accumulation problems plus optional intro to differential equations and Taylor series.",
            order=7,
            stage_label="Applications & Beyond",
            is_core=True,
            topics=[
                _topic(
                    "calc-area-volume",
                    "Area Between Curves, Volumes & Average Value",
                    "Area & Volume",
                    "Set up integrals using vertical/horizontal slices, disks/washers, shells, and average value of a function.",
                    prereqs=["calc-ftc"],
                    key_concepts=["area between curves", "disk/washer method", "average value"],
                ),
                _topic(
                    "calc-taylor-series",
                    "Taylor & Maclaurin Series (Introduction)",
                    "Taylor Series",
                    "Approximate smooth functions as polynomials using higher-order derivatives and radius of convergence.",
                    importance="advanced",
                    prereqs=["calc-implicit-log-trig", "calc-ftc"],
                    key_concepts=["Taylor polynomial", "Maclaurin series", "convergence"],
                ),
                _topic(
                    "calc-separable-odes",
                    "Intro to Separable Differential Equations",
                    "Separable ODEs",
                    "Model exponential growth/decay and Newton's cooling by separating variables and integrating.",
                    importance="optional",
                    prereqs=["calc-u-sub"],
                    key_concepts=["ODE", "separation of variables", "initial condition"],
                ),
            ],
        ),
    ]

    required = {
        "calc-functions-graphs",
        "calc-limits-intuition",
        "calc-continuity",
        "calc-derivative-definition",
        "calc-diff-rules-basic",
        "calc-chain-rule",
        "calc-curve-sketching",
        "calc-optimization-rates",
        "calc-antiderivatives",
        "calc-riemann-definite",
        "calc-ftc",
        "calc-u-sub",
        "calc-by-parts",
    }
    return modules, [], required


def _build_os_blueprint(goal: GoalAnalysis) -> tuple[list[CurriculumModule], list[ApplicationTrack], set[str]]:
    modules = [
        CurriculumModule(
            id="mod-os-core",
            slug="os-foundations",
            title="OS Architecture, Processes & Threads",
            description="How an operating system abstracts hardware, manages execution units, and isolates user/kernel modes.",
            order=1,
            stage_label="Foundation",
            is_core=True,
            topics=[
                _topic("os-intro-syscalls", "OS Roles, Kernel/User Mode & System Calls", "Kernel & Syscalls", "Privilege rings, interrupts, traps, and how programs request OS services.", key_concepts=["kernel mode", "syscall", "interrupt"]),
                _topic("os-processes-threads", "Processes, Threads & Context Switching", "Processes & Threads", "PCB, address space, thread-shared vs private state, and context switch overhead.", prereqs=["os-intro-syscalls"], key_concepts=["PCB", "thread", "context switch"]),
            ],
        ),
        CurriculumModule(
            id="mod-os-scheduling",
            slug="os-scheduling",
            title="CPU Scheduling",
            description="Balance throughput, turnaround time, waiting time, response time, and fairness.",
            order=2,
            stage_label="Core",
            is_core=True,
            topics=[
                _topic("os-cpu-scheduling", "Scheduling Algorithms (FCFS, SJF, RR, MLFQ)", "CPU Scheduling", "Compare preemptive vs non-preemptive scheduling, convoy effect, starvation, and quantum trade-offs.", prereqs=["os-processes-threads"], interactive="tradeoff-lab", key_concepts=["FCFS", "SJF", "Round Robin", "MLFQ", "quantum"]),
            ],
        ),
        CurriculumModule(
            id="mod-os-sync",
            slug="os-synchronization",
            title="Concurrency, Synchronization & Deadlocks",
            description="Coordinate concurrent execution safely without race conditions, livelock, or deadlock.",
            order=3,
            stage_label="Core",
            is_core=True,
            topics=[
                _topic("os-critical-section", "Race Conditions, Mutexes & Semaphores", "Synchronization", "Critical section problem, mutual exclusion, atomicity, producer-consumer, and readers-writers.", prereqs=["os-processes-threads"], key_concepts=["race condition", "mutex", "semaphore", "atomic"]),
                _topic("os-deadlocks", "Deadlocks: Conditions, Prevention & Banker's", "Deadlocks", "Four Coffman conditions, resource allocation graphs, prevention, avoidance, and recovery.", prereqs=["os-critical-section"], key_concepts=["mutual exclusion", "hold and wait", "circular wait", "Banker's"]),
            ],
        ),
        CurriculumModule(
            id="mod-os-memory",
            slug="os-memory-storage",
            title="Memory Management, Virtual Memory & File Systems",
            description="Address translation, paging, page replacement, and persistent storage organization.",
            order=4,
            stage_label="Systems",
            is_core=True,
            topics=[
                _topic("os-paging-vm", "Paging, TLB & Virtual Memory", "Virtual Memory", "Logical vs physical addresses, page tables, TLB hits/misses, page faults, and thrashing.", prereqs=["os-processes-threads"], key_concepts=["page table", "TLB", "page fault", "thrashing"]),
                _topic("os-page-replacement", "Page Replacement (FIFO, LRU, Optimal, Clock)", "Page Replacement", "Compare miss rates, Belady's anomaly, and practical approximations of LRU.", prereqs=["os-paging-vm"], key_concepts=["LRU", "FIFO", "Belady's anomaly", "Clock"]),
                _topic("os-file-systems", "File Systems, Inodes & Disk Scheduling", "File Systems", "Directories, inodes, allocation methods, journaling, and crash consistency.", prereqs=["os-intro-syscalls"], key_concepts=["inode", "journaling", "block allocation"]),
            ],
        ),
    ]
    required = {"os-intro-syscalls", "os-processes-threads", "os-cpu-scheduling", "os-critical-section", "os-deadlocks", "os-paging-vm"}
    return modules, [], required


def get_blueprint_for_goal(
    goal: GoalAnalysis,
) -> tuple[list[CurriculumModule], list[ApplicationTrack], set[str], bool]:
    """Return (modules, tracks, required_essential_slugs, is_verified_blueprint)."""
    if goal.domain_key == "programming_language":
        mods, tracks, req = _build_python_blueprint(goal)
        # If the user asked for a non-Python language, tailor module labels & don't claim Python-blueprint completeness
        if goal.implementation_language and goal.implementation_language.lower() != "python":
            return [], [], set(), False
        return mods, tracks, req, True
    if goal.domain_key == "dsa":
        mods, tracks, req = _build_dsa_blueprint(goal)
        return mods, tracks, req, True
    if goal.domain_key == "mathematics":
        lower = f"{goal.raw_goal} {goal.subject_domain}".lower()
        if any(k in lower for k in ("calc", "differentiat", "integrat", "limit")):
            mods, tracks, req = _build_calculus_blueprint(goal)
            return mods, tracks, req, True
        return [], [], set(), False
    if goal.domain_key == "operating_systems":
        mods, tracks, req = _build_os_blueprint(goal)
        return mods, tracks, req, True
    return [], [], set(), False
