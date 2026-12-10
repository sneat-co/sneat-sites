export interface SemanticQuestion {
  num: string;
  question: string;
  meaning: string;
  toolAnchor: string;
  toolAnchors: string[];
}

export const NINE_SEMANTIC_QUESTIONS: SemanticQuestion[] = [
  {
    num: 'Q1',
    question: 'What does this element actually mean in the real domain?',
    meaning: 'Distinguishes an authorization heartbeat (€0.00) from a missing payload or settled charge.',
    toolAnchor: 'MeaningGraph',
    toolAnchors: ['MeaningGraph'],
  },
  {
    num: 'Q2',
    question: 'Who owns the canonical definition and can change it?',
    meaning: 'Establishes sovereign authority over schemas, policies, and deprecation windows.',
    toolAnchor: 'Federated Git / Registry URIs',
    toolAnchors: ['Federated Git', 'Registry URIs'],
  },
  {
    num: 'Q3',
    question: 'What is explicitly guaranteed across this boundary?',
    meaning: 'Captures invariants like non-omission, idempotency, ordering, and currency precision.',
    toolAnchor: 'OpenFlange Contracts',
    toolAnchors: ['OpenFlange Contracts'],
  },
  {
    num: 'Q4',
    question: 'What implicit assumptions are downstream consumers relying on?',
    meaning: 'Surfaces hidden dependencies such as count(events) === total_lifecycle_events.',
    toolAnchor: 'CodeGrapher + SpecsCore',
    toolAnchors: ['CodeGrapher', 'SpecsCore'],
  },
  {
    num: 'Q5',
    question: 'What breaks across repos, pipes, or organizations if this changes?',
    meaning: 'Computes deterministic call-graph and contract blast radius before merge.',
    toolAnchor: 'CodeGrapher Impact',
    toolAnchors: ['CodeGrapher Impact'],
  },
  {
    num: 'Q6',
    question: 'What deterministic evidence proves the guarantee still holds?',
    meaning: 'Executes differential fixtures comparing baseline outputs against proposed changes.',
    toolAnchor: 'Rehearse',
    toolAnchors: ['Rehearse'],
  },
  {
    num: 'Q7',
    question: 'Which claims are authoritative versus AI-inferred hypotheses?',
    meaning: 'Enforces an explicit trust boundary between verified specs and probabilistic guesses.',
    toolAnchor: 'Authority Taxonomy',
    toolAnchors: ['Authority Taxonomy'],
  },
  {
    num: 'Q8',
    question: 'How does behavior degrade across failure, retry, or partial partitions?',
    meaning: 'Defines exact semantics under backpressure, duplicate delivery, and schema evolution.',
    toolAnchor: 'Systems Assurance',
    toolAnchors: ['Systems Assurance'],
  },
  {
    num: 'Q9',
    question: 'What human, financial, or operational outcome depends on it?',
    meaning: 'Anchors technical invariants to real customer pain, billing integrity, or safety.',
    toolAnchor: 'Desire Lifecycle',
    toolAnchors: ['Desire Lifecycle'],
  },
];

export interface StandardEntry {
  name: string;
  domain: string;
  role: string;
  maturity: string;
  badgeType: 'verified' | 'structural' | 'inferred' | 'copper';
  repoUrl: string;
  summary: string;
}

export const STANDARDS_CATALOG: StandardEntry[] = [
  {
    name: 'SpecsCore',
    domain: 'specscore.md',
    role: 'Open Markdown + YAML specification format & lint rules',
    maturity: 'Bootstrap · Active',
    badgeType: 'verified',
    repoUrl: 'https://github.com/specscore/specscore',
    summary:
      'Git-native features, requirements, acceptance criteria, plans, and tasks readable by both engineers and AI agents.',
  },
  {
    name: 'OpenFlange',
    domain: 'openflange.org',
    role: 'Composable pipe ports, schemas, & descriptive semantic contracts (RFC 0005)',
    maturity: 'Draft v0.1 · Experimental',
    badgeType: 'copper',
    repoUrl: 'https://github.com/openflange/spec',
    summary:
      'Language-agnostic specification defining named inputs, outputs, parameters, and cross-pipe execution invariants.',
  },
  {
    name: 'MeaningGraph & DataModel',
    domain: 'meaninggraph.io',
    role: 'Semantic vocabulary & logical DataModel definitions (formerly ModelSpec)',
    maturity: 'Bootstrap · Consolidating',
    badgeType: 'structural',
    repoUrl: 'https://github.com/sneat-co',
    summary:
      'Storage-independent semantic entities, logical records, keys, and domain relationships anchored by URI.',
  },
  {
    name: 'CodeGrapher',
    domain: 'codegrapher.dev',
    role: 'Deterministic SQLite code intelligence & call-graph index',
    maturity: 'Reference Tooling · Active',
    badgeType: 'verified',
    repoUrl: 'https://github.com/code-grapher/codegrapher',
    summary:
      'Single-binary static symbol, edge, coverage, and impact analyzer enabling bounded context for humans and AI agents.',
  },
  {
    name: 'Rehearse',
    domain: 'rehearse.ink / specscore.md/rehearse',
    role: 'Executable acceptance-evidence & differential verification layer',
    maturity: 'Experimental · Consolidating',
    badgeType: 'copper',
    repoUrl: 'https://github.com/specscore/specscore-cli',
    summary:
      'Runs real specification promises and before/after boundary fixtures to detect silent semantic regressions.',
  },
  {
    name: 'OpenVaultDB & inGitDB',
    domain: 'openvaultdb.com / ingitdb.com',
    role: 'User-owned & Git-backed versioned structured data protocols',
    maturity: 'Bootstrap · Open Source',
    badgeType: 'structural',
    repoUrl: 'https://github.com/ingitdb',
    summary:
      'Transparent storage primitives keeping schemas, registries, and evidence auditable under ordinary version control.',
  },
];

export const COMPATIBILITY_DIMENSIONS = [
  { group: 'Structural', name: 'Wire Syntax & Field Types', check: 'JSON Schema / Protobuf / Type checker' },
  { group: 'Structural', name: 'Nullability & Optionality', check: 'Distinguishes absent vs zero vs unknown' },
  { group: 'Contractual', name: 'Cardinality & Omission', check: 'Preserves expected record counts across filters' },
  { group: 'Contractual', name: 'Units, Scale & Currency', check: 'Cents vs EUR, UTC vs local, SI units' },
  { group: 'Contractual', name: 'Pre- & Post-Conditions', check: 'Input eligibility and guaranteed output invariants' },
  { group: 'Behavioural', name: 'Windowing & Watermarks', check: 'Event-time vs processing-time cutoff rules' },
  { group: 'Behavioural', name: 'Ordering & Idempotency', check: 'Deterministic replay and duplicate suppression' },
  { group: 'Behavioural', name: 'Error & Fallback Semantics', check: 'Fail-closed vs silent drop vs dead-letter' },
  { group: 'Semantic', name: 'Domain Concept Identity', check: 'Same field name never shifts entity meaning' },
  { group: 'Semantic', name: 'Lifecycle State Continuity', check: 'Zero-value markers retain audit meaning' },
  { group: 'Operational', name: 'Authority & Provenance', check: 'Authoritative intent separated from AI guesses' },
  { group: 'Operational', name: 'Privacy & Egress Boundary', check: 'No secret or PII leakage into shared artifacts' },
  { group: 'Economic', name: 'Downstream Cost & Settlement', check: 'Fee, billing, and ledger totals stay invariant' },
];

export const INCOMPATIBILITY_CLASSES = [
  {
    id: 'C1',
    name: 'Silent Zero-Value Omission',
    example: 'Filtering amount == 0 breaks downstream per-event clearing count (-EUR 100.00).',
    whySchemaMisses: 'Every remaining record is valid; schema never inspects omitted events.',
  },
  {
    id: 'C2',
    name: 'Unit or Currency Scale Drift',
    example: 'Producer switches amount from minor units (cents) to major units (EUR).',
    whySchemaMisses: 'Number/integer fields still match numeric JSON or float types.',
  },
  {
    id: 'C3',
    name: 'Null vs Zero Conflation',
    example: 'Missing telemetry reading serialized as 0.0 instead of null/absent.',
    whySchemaMisses: 'Both serialize cleanly; downstream averages collapse silently.',
  },
  {
    id: 'C4',
    name: 'Window & Timezone Cutoff Shift',
    example: 'Daily aggregation shifts from UTC midnight to local server timezone.',
    whySchemaMisses: 'ISO-8601 timestamp format remains valid while daily totals diverge.',
  },
  {
    id: 'C5',
    name: 'Idempotency Key Loss',
    example: 'Retry path emits fresh UUIDs instead of deterministic event identity.',
    whySchemaMisses: 'String UUID regex still validates while duplicate charges occur.',
  },
  {
    id: 'C6',
    name: 'Ordering Assumption Break',
    example: 'Parallel worker reorders lifecycle events before stateful consumer.',
    whySchemaMisses: 'Individual event payloads are identical; state transitions corrupt.',
  },
  {
    id: 'C7',
    name: 'Enum Semantic Overload',
    example: 'Reusing status="CANCELLED" for both user void and bank expiry.',
    whySchemaMisses: 'Enum member stays inside allowed string set while refund rules misfire.',
  },
  {
    id: 'C8',
    name: 'Hidden Filter Side-Effect',
    example: 'Deduplication drops legitimate repeated micro-transactions in same second.',
    whySchemaMisses: 'Output list obeys record schema while losing valid customer activity.',
  },
  {
    id: 'C9',
    name: 'Denominator Definition Mismatch',
    example: 'Producer computes success rate over attempted jobs; BI excludes aborted.',
    whySchemaMisses: 'Percentage float stays within 0..100 while executive KPIs contradict.',
  },
];

export const COLLECTIVE_CACHE_CATEGORIES = [
  {
    code: 'K1',
    title: 'Open Specification & Schema Validations',
    detail: 'Canonical JSON Schema / SpecsCore / OpenFlange lint results keyed by exact spec sha256.',
  },
  {
    code: 'K2',
    title: 'Public Package Symbol & ABI Graphs',
    detail: 'Deterministic CodeGrapher structural indexes for versioned open-source dependencies.',
  },
  {
    code: 'K3',
    title: 'Portable Conformance Fixtures',
    detail: 'Standardized input/output edge-case suites proving pipe and protocol compliance.',
  },
  {
    code: 'K4',
    title: 'Domain Vocabulary & Unit Mappings',
    detail: 'Shared MeaningGraph semantic definitions (ISO currencies, SI units, standard ledger states).',
  },
  {
    code: 'K5',
    title: 'Differential Benchmark Baselines',
    detail: 'Reproducible deterministic reference runs across known semantic regression classes.',
  },
  {
    code: 'K6',
    title: 'Public Tooling & Compiler Profiles',
    detail: 'Content-addressed build capabilities, static-analysis invariants, and runtime constraints.',
  },
  {
    code: 'K7',
    title: 'Open Failure Pattern Catalogs',
    detail: 'Anonymized structural-pass / semantic-break taxonomies shared across engineering communities.',
  },
];
