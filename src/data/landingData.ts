export const JOURNEY_STAGES = [
  {
    id: 'understand',
    index: '01',
    title: 'Understand',
    subtitle: 'Clarity before jargon',
    description:
      'Break an unfamiliar idea into structured explanations, concrete analogies, and visual relationships calibrated to what you already know.',
    previewLabel: 'Concept note',
    previewTitle: 'Why contracts decouple systems',
    previewBody:
      'Two systems agree on what a request looks like and what a reply contains — so either side can evolve internally without breaking the other.',
  },
  {
    id: 'explore',
    index: '02',
    title: 'Explore',
    subtitle: 'Follow genuine curiosity',
    description:
      'Inspect how concepts connect, compare neighbouring ideas, and branch into the edge cases or prerequisites that catch your attention.',
    previewLabel: 'Connected path',
    previewTitle: 'Status Codes → Idempotency',
    previewBody:
      'Inspecting why 429 and 503 trigger retries leads naturally to asking which actions are safe to repeat on an unreliable network.',
  },
  {
    id: 'experiment',
    index: '03',
    title: 'Experiment',
    subtitle: 'Change inputs, observe effects',
    description:
      'Test your mental model inside an interactive space where variables, parameters, or requests actually respond — not just another text box.',
    previewLabel: 'Interactive check',
    previewTitle: 'GET /spaces vs POST /spaces',
    previewBody:
      'Modify the HTTP verb, inspect headers, and compare how the simulated server responds with status codes and payloads.',
  },
  {
    id: 'solve',
    index: '04',
    title: 'Solve',
    subtitle: 'Think before seeing an answer',
    description:
      'Work through realistic problems with staged hints and contextual feedback designed to keep you doing the thinking.',
    previewLabel: 'Guided prompt',
    previewTitle: '401 or 403?',
    previewBody:
      'An authenticated learner requests a private space they do not own. Which code fits, and how should the UI react?',
  },
  {
    id: 'reflect',
    index: '05',
    title: 'Reflect & improve',
    subtitle: 'See what truly stuck',
    description:
      'Review demonstrated skills alongside areas that still feel uncertain, so your next session builds on evidence rather than guesswork.',
    previewLabel: 'Learning reflection',
    previewTitle: 'Ready for synthesis',
    previewBody:
      'Strong on resource verbs and basic payloads. Revisit idempotency keys and retry boundaries before moving on.',
  },
];

export const SUBJECT_MODES = [
  {
    id: 'mathematics',
    label: 'Mathematics',
    environment: 'Distribution & Intuition Canvas',
    headline: 'Manipulate assumptions before memorising proofs.',
    description:
      'Adjust outliers, sample sizes, or parameters directly to see why a formula behaves the way it does and when it misleads.',
    sampleNodes: ['Central tendency', 'Skewness', 'Variance', 'Inference'],
    artifactHeader: 'Sample sensitivity check',
    artifactLines: [
      { label: 'Input set', value: '[12, 14, 15, 16, 18]' },
      { label: 'Outlier added', value: '180' },
      { label: 'Mean shift', value: '15.0 → 42.5' },
      { label: 'Median shift', value: '15.0 → 15.5' },
    ],
  },
  {
    id: 'science',
    label: 'Science',
    environment: 'Causal Model & Variable Lab',
    headline: 'Connect physical laws to observable behaviour.',
    description:
      'Hold one variable steady while changing another, test competing hypotheses, and articulate what changed beneath the surface.',
    sampleNodes: ['Conservation', 'Equilibrium', 'Feedback loops', 'Limits'],
    artifactHeader: 'Hypothesis comparison',
    artifactLines: [
      { label: 'Variable changed', value: 'Temperature gradient' },
      { label: 'Held constant', value: 'Closed volume' },
      { label: 'Observation', value: 'Faster approach to equilibrium' },
      { label: 'Prompt', value: 'Account for entropy direction' },
    ],
  },
  {
    id: 'programming',
    label: 'Programming',
    environment: 'Protocol & Request Sandbox',
    headline: 'Inspect real contracts, state, and edge cases.',
    description:
      'Move past copying snippets by sending modified inputs, reading structured responses, and tracing failure paths step by step.',
    sampleNodes: ['Data contracts', 'State transitions', 'Errors', 'Retries'],
    artifactHeader: 'Request trace',
    artifactLines: [
      { label: 'Method', value: 'PATCH /spaces/12' },
      { label: 'Auth cookie', value: 'Verified session' },
      { label: 'Response', value: '200 OK · Updated' },
      { label: 'Follow-up', value: 'Test missing permission (403)' },
    ],
  },
  {
    id: 'os',
    label: 'Operating Systems',
    environment: 'Trade-off & Scheduling Explorer',
    headline: 'Feel the tension between fairness, safety, and speed.',
    description:
      'Examine how isolation, time-slicing, and virtual memory solve competing engineering constraints simultaneously.',
    sampleNodes: ['Processes', 'Scheduling', 'Virtual memory', 'Concurrency'],
    artifactHeader: 'Scheduler trade-off',
    artifactLines: [
      { label: 'Time slice', value: 'Short quantum' },
      { label: 'Responsiveness', value: 'High' },
      { label: 'Switch overhead', value: 'Elevated' },
      { label: 'Next question', value: 'Impact on cache locality' },
    ],
  },
  {
    id: 'languages',
    label: 'Languages',
    environment: 'Register & Context Exchange',
    headline: 'Practice tone, nuance, and everyday phrasing.',
    description:
      'Compare formal and casual openings, explore realistic dialogue branches, and build comfort forming sentences in context.',
    sampleNodes: ['Polite register', 'Openers', 'Cadence', 'Listening cues'],
    artifactHeader: 'Register shift',
    artifactLines: [
      { label: 'Setting', value: 'Asking a stranger' },
      { label: 'Form', value: 'Vous · Polite' },
      { label: 'Phrase', value: 'Excusez-moi, pourriez-vous…' },
      { label: 'Note', value: 'Begin with greeting first' },
    ],
  },
  {
    id: 'professional',
    label: 'Professional Skills',
    environment: 'Decision & Revision Studio',
    headline: 'Strengthen reasoning, writing, and judgment.',
    description:
      'Draft arguments under realistic constraints, receive structured critique, and refine clarity without handing over your voice.',
    sampleNodes: ['Audience', 'Framing', 'Evidence', 'Precision'],
    artifactHeader: 'Editorial critique',
    artifactLines: [
      { label: 'Draft focus', value: 'Project proposal' },
      { label: 'Strength', value: 'Clear problem statement' },
      { label: 'Gap noted', value: 'Decision trade-offs implicit' },
      { label: 'Try next', value: 'Surface one risk & mitigation' },
    ],
  },
];

export const PRICING_TIERS = [
  {
    id: 'free',
    name: 'Free',
    tagline: 'Begin exploring MOSAIC',
    priceNote: 'Pricing coming soon',
    description: 'Start with core Learning Spaces, guided explanations, and foundational interactive exercises.',
    highlights: [
      'Personal Learning Spaces',
      'Interactive concept maps',
      'Guided explanations and hints',
      'Progress tracking on demonstrated skills',
    ],
    ctaLabel: 'Get started',
    ctaTo: '/signup',
  },
  {
    id: 'plus',
    name: 'Plus',
    tagline: 'For consistent independent study',
    priceNote: 'Pricing coming soon',
    description: 'Designed for learners building deeper fluency across multiple subjects and ongoing projects.',
    highlights: [
      'Expanded interactive environments',
      'Deeper adaptive branching',
      'Broader challenge & feedback history',
      'Extended diagnostic reviews',
    ],
    ctaLabel: 'Join waitlist',
    ctaTo: '/signup?plan=plus',
  },
  {
    id: 'pro',
    name: 'Pro',
    tagline: 'For intensive mastery & synthesis',
    priceNote: 'Pricing coming soon',
    description: 'Built for demanding goals requiring custom study routes, complex scenarios, and full revision depth.',
    highlights: [
      'Advanced subject sandboxes',
      'Cross-topic synthesis assessments',
      'Detailed uncertainty & readiness mapping',
      'Priority access to new learning modes',
    ],
    ctaLabel: 'Join waitlist',
    ctaTo: '/signup?plan=pro',
  },
  {
    id: 'teams',
    name: 'Teams / Education',
    tagline: 'For cohorts, studios & classrooms',
    priceNote: 'Custom details coming soon',
    description: 'Shared Learning Spaces and thoughtful oversight for universities, study groups, and learning organisations.',
    highlights: [
      'Shared curriculum frameworks',
      'Cohort progress visibility',
      'Custom subject environments',
      'Dedicated onboarding & governance',
    ],
    ctaLabel: 'Get in touch',
    ctaTo: '/signup?plan=teams',
  },
];

export const FAQ_ITEMS = [
  {
    q: 'What makes MOSAIC different from a chatbot or notes generator?',
    a: 'Chatbots answer questions linearly and notes generators compress reading material. MOSAIC organises everything inside a Learning Space built around your goal, connecting structured understanding, interactive exploration, practical experiments, guided problem-solving, and demonstrated progress.',
  },
  {
    q: 'What is a Learning Space?',
    a: 'A Learning Space is your dedicated environment for a single subject, skill, or goal. It holds your learning map, current understanding, interactive experiments, practice challenges, assessments, and an honest picture of what still needs work.',
  },
  {
    q: 'Can I use MOSAIC for subjects outside programming?',
    a: 'Yes. While Web APIs are used here as one interactive example, MOSAIC is designed to be subject-independent — adapting its teaching interface and experiments across mathematics, science, languages, systems thinking, operating systems, and professional skills.',
  },
  {
    q: 'How does MOSAIC measure progress?',
    a: 'Reading an explanation is not treated as mastery. MOSAIC distinguishes between concepts you have merely opened, concepts you understand conceptually, areas needing practice, and skills you have demonstrated independently through challenges and checks.',
  },
  {
    q: 'Does MOSAIC give away answers immediately?',
    a: 'No. During problem-solving, MOSAIC responds to your attempt with contextual feedback and staged hints — gradually stepping back as your independence grows so you build genuine reasoning ability.',
  },
  {
    q: 'How do subscriptions and pricing work?',
    a: 'Plan tiers (Free, Plus, Pro, and Teams / Education) are outlined above. Final pricing and billing limits are being finalised and are not yet active in this frontend build.',
  },
];
