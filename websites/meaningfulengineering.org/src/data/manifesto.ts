export interface PrincipleSpec {
  number: string;
  title: string;
  axiom: string;
  explanation: string;
  tradeOff: string;
  inPractice: string;
  openQuestion?: string;
}

export const MANIFESTO_FOUNDATION = {
  openingParagraphs: [
    'Our ability to create and change systems is accelerating. Our ability to understand their behaviour, interdependencies and consequences must accelerate with it.',
    'Engineering is not merely about building things that work. It is about creating meaningful outcomes through systems that remain understandable, coherent, adaptable and trustworthy throughout their evolution.',
  ],
  centralPrinciple:
    'The ability to change systems must never outgrow our ability to understand and verify them.',
  collectivePrinciple: [
    'Compute privately where necessary.',
    'Compute collectively where possible.',
    'Never repeat computation unnecessarily.',
  ],
};

export const MANIFESTO_PRINCIPLES: PrincipleSpec[] = [
  {
    number: '01',
    title: 'Purpose before implementation',
    axiom:
      'Every engineering effort should serve a meaningful purpose. Success is measured by outcomes, not by the volume of work performed or technology produced.',
    explanation:
      'When generating artifacts becomes fast and inexpensive, activity metrics — lines written, services created, or pull requests merged — cease to measure value. Engineering begins with why a change matters and what outcome would prove it worked.',
    tradeOff:
      'Measuring output volume is immediate; verifying whether a real need was served without creating disproportionate maintenance burden requires patience and judgment.',
    inPractice:
      'Articulate purpose, expected outcomes, and non-goals before committing implementation capacity.',
  },
  {
    number: '02',
    title: 'Make meaning explicit',
    axiom:
      'The meaning of information, decisions, interfaces and relationships should be explicit, human-readable and machine-interpretable.',
    explanation:
      'Implicit assumptions survive only while a system fits in one person’s head. Across teams, organizations, and autonomous tools, unstated units, boundaries, and rationales silently turn into misinterpretation.',
    tradeOff:
      'Implicit conventions feel faster in small prototypes, whereas explicit semantic definitions require upfront clarity that pays dividends every time a system crosses a boundary.',
    inPractice:
      'Express domain concepts, guarantees, units, constraints, and decision rationale in durable, machine-readable representations alongside structural schemas.',
  },
  {
    number: '03',
    title: 'Understand the whole system',
    axiom:
      'No component exists in isolation. Engineering must consider interconnected systems, their dependencies, assumptions, guarantees and emergent behaviour.',
    explanation:
      'Systems of systems — spanning software, hardware, infrastructure, data, human workflows, and AI agents — regularly fail in the seams between locally healthy components.',
    tradeOff:
      'Local optimization simplifies immediate decisions, while whole-system analysis surfaces hidden downstream dependencies and emergent interactions before they become incidents.',
    inPractice:
      'Model producer guarantees, consumer assumptions, and cross-system dependencies across technical and human boundaries.',
  },
  {
    number: '04',
    title: 'Connect intent with reality',
    axiom:
      'What a system should do, what it actually does and what we can prove it does are distinct but inseparable forms of knowledge. Their alignment must be continuously maintained.',
    explanation:
      'Authoritative specifications, deterministically discovered behaviour, probabilistic inference, runtime observations, verification evidence, and known unknowns each carry different epistemic authority.',
    tradeOff:
      'Allowing docs to drift or promoting unverified inference to requirement feels effortless briefly, yet erodes trust when intent and actual execution quietly diverge.',
    inPractice:
      'Keep authoritative intent, empirical reality, and verification evidence explicitly linked and clearly separated from unverified inference.',
  },
  {
    number: '05',
    title: 'Anticipate consequences',
    axiom:
      'Changes must be evaluated beyond their immediate technical effects. Structural compatibility does not guarantee semantic compatibility or correct outcomes.',
    explanation:
      'A change can compile cleanly, keep API signatures and schemas unchanged, pass isolated unit tests, and raise zero exceptions while still corrupting financial, operational, or safety outcomes.',
    tradeOff:
      'Syntactic checks execute cheaply; evaluating behavioural, semantic, and outcome blast radius requires explicit contracts and downstream impact reasoning.',
    inPractice:
      'Assess candidate changes across structural, contractual, behavioural, semantic, and business-consequence dimensions prior to rollout.',
  },
  {
    number: '06',
    title: 'Make understanding cumulative',
    axiom:
      'Understanding is an engineering asset. It should accumulate, evolve, remain traceable to evidence and be reusable by humans and machines.',
    explanation:
      'Modern accelerated workflows routinely discard the system understanding gained during a task once a session ends, forcing every later engineer or agent to re-explore the same ground.',
    tradeOff:
      'Ephemeral exploration carries zero documentation overhead in the moment; cumulative, evidence-backed understanding compounds across people, teams, and sessions.',
    inPractice:
      'Capture system knowledge as incremental, versioned, evidence-linked artifacts with explicit provenance and uncertainty.',
  },
  {
    number: '07',
    title: 'Compute collectively, assure continuously',
    axiom:
      'Reuse knowledge and computation wherever appropriate. Ground confidence in verifiable evidence rather than assumptions.',
    explanation:
      'Compute privately where necessary. Compute collectively where possible. Never repeat computation unnecessarily — recognizing this as an optimization principle, not an absolute rule when correctness, freshness, security, or changed assumptions require recomputation.',
    tradeOff:
      'Recomputing deterministic analysis and verification from scratch wastes energy and latency, yet reusing stale results or mistaking absence of detected errors for proof produces false confidence.',
    inPractice:
      'Share reusable artifacts only under valid dependency, privacy, and licensing boundaries, and run continuous differential verification backed by explicit evidence.',
    openQuestion:
      'Open Review Question (v0.2): Should Principle 07 be separated into distinct principles for computational reuse (Compute Collectively) and evidence-backed verification (Assure Continuously)? The underlying philosophy does not depend on fixing the manifesto at exactly seven principles.',
  },
];

export interface MethodologyRow {
  method: string;
  primaryAnchor: string;
  strength: string;
  blindSpot: string;
  dddBridge: string;
}

export const METHODOLOGY_COMPARISON: MethodologyRow[] = [
  {
    method: 'Test-Driven Development (TDD)',
    primaryAnchor: 'Unit behaviour & local API ergonomics',
    strength: 'Tight red-green-refactor discipline and modular design.',
    blindSpot: 'Tests developer assumptions rather than real demand or cross-system semantics.',
    dddBridge: 'Validates desire & boundary expectations before writing the first unit test.',
  },
  {
    method: 'Behaviour-Driven Development (BDD)',
    primaryAnchor: 'Shared Given / When / Then examples',
    strength: 'Readable scenarios connecting domain experts and engineers.',
    blindSpot: 'Step-definition glue decays and rarely tracks upstream demand or post-release outcomes.',
    dddBridge: 'Binds behavioural scenarios directly to upstream demand evidence and outcome learning.',
  },
  {
    method: 'Domain-Driven Design',
    primaryAnchor: 'Bounded contexts & ubiquitous language',
    strength: 'Sharp domain boundaries and explicit models across teams.',
    blindSpot: 'Modeling workshops can stay in prose diagrams disconnected from runtime contracts.',
    dddBridge: 'Encodes ubiquitous domain meaning in machine-interpretable semantic definitions.',
  },
  {
    method: 'Specification-Driven Development (SDD)',
    primaryAnchor: 'Structured specs for humans & agents',
    strength: 'Prevents AI coding agents from inventing ungrounded requirements.',
    blindSpot: 'Specs alone can still specify the wrong problem or miss downstream semantic breaks.',
    dddBridge: 'Wraps explicit specifications with upstream demand validation and downstream outcome proof.',
  },
  {
    method: 'Acceptance Test-Driven Development (ATDD)',
    primaryAnchor: 'Automated acceptance gates before implementation',
    strength: 'Clarifies done criteria at feature boundaries prior to build.',
    blindSpot: 'Assumes the accepted requirement already reflects verified user value.',
    dddBridge: 'Extends acceptance gates backward into demand disproof and forward into real-world outcomes.',
  },
  {
    method: 'Lean Startup',
    primaryAnchor: 'Build–Measure–Learn MVP hypotheses',
    strength: 'Disciplined empirical rejection of unvalidated product assumptions.',
    blindSpot: 'Throwaway MVPs often accrue implicit semantic shortcuts that fracture as systems scale.',
    dddBridge: 'Keeps proportionate empirical validation while recording minimal explicit contracts early.',
  },
  {
    method: 'Continuous Discovery',
    primaryAnchor: 'Ongoing user touchpoints & assumption testing',
    strength: 'Keeps product teams continuously grounded in observed behaviour.',
    blindSpot: 'Discovery insights rarely stay causally linked to architecture and release verification.',
    dddBridge: 'Connects small observed signals directly to explicit intent and verified outcomes.',
  },
  {
    method: 'Outcome-Driven Innovation (ODI)',
    primaryAnchor: 'Customer jobs and measurable outcome metrics',
    strength: 'Rigorous quantification of underserved customer needs.',
    blindSpot: 'Strategic segmentation framework rather than a continuous engineering loop.',
    dddBridge: 'Translates target outcomes into verifiable system invariants and post-release feedback.',
  },
  {
    method: 'Intent-Driven Development (IDD)',
    primaryAnchor: 'Declarative intent over manual syntax authoring',
    strength: 'Keeps humans and AI agents focused on verifiable goals rather than boilerplate.',
    blindSpot: 'Starts once intent is formed, leaving desire discovery and downstream outcomes outside.',
    dddBridge: 'Completes the iterative loop: Desire -> Validation -> Intent -> Build -> Verify -> Outcomes -> Learning.',
  },
];
