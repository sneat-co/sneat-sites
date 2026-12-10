export const SITE = {
  name: 'Meaningful Engineering',
  domain: 'meaningfulengineering.org',
  url: 'https://meaningfulengineering.org',
  email: 'hello@meaningfulengineering.org',
  fallbackEmail: 'hello@sneat.co',
  attributionLine: 'Founded by Sneat Co. Open to everyone.',
  legalStatusNote:
    'Meaningful Engineering is published openly by Sneat Co. There is no separate independent legal foundation or nonprofit entity at this stage; all manifestos and open standards remain vendor-neutral.',
  thesis: 'The ability to change systems must never outgrow our ability to understand and verify them.',
  systemThesis: 'To understand the semantics of systems, we need a system of semantics.',
  collectiveThesis:
    'Compute privately where necessary. Compute collectively where possible. Never repeat computation unnecessarily.',
  desireThesis: 'No idea is too small if it contributes to the bigger picture.',
};

export interface NavItem {
  id: string;
  label: string;
  href: string;
  matchPrefixes?: string[];
}

export const PRIMARY_NAV: NavItem[] = [
  { id: 'manifesto', label: 'Manifesto', href: '/manifesto/' },
  {
    id: 'desire-driven-development',
    label: 'Desire-Driven',
    href: '/desire-driven-development/',
  },
  {
    id: 'semantics',
    label: 'Semantics',
    href: '/semantics-of-systems/',
    matchPrefixes: [
      '/semantics-of-systems/',
      '/system-of-semantics/',
      '/semantic-systems-engineering/',
      '/architecture/',
    ],
  },
  {
    id: 'assurance',
    label: 'Assurance',
    href: '/systems-assurance/',
    matchPrefixes: ['/systems-assurance/', '/collective-computation/', '/standards/', '/research/'],
  },
  {
    id: 'case-studies',
    label: 'Case Studies',
    href: '/case-studies/',
    matchPrefixes: ['/case-studies/'],
  },
  {
    id: 'about',
    label: 'About',
    href: '/about/',
    matchPrefixes: ['/about/', '/ecosystem/', '/community/'],
  },
];

export const FOOTER_COLUMNS = [
  {
    title: 'Manifestos & Core',
    links: [
      { label: 'Overview', href: '/' },
      { label: 'Meaningful Engineering Manifesto', href: '/manifesto/' },
      { label: 'Desire-Driven Development', href: '/desire-driven-development/' },
      { label: 'Semantics of Systems', href: '/semantics-of-systems/' },
      { label: 'System of Semantics', href: '/system-of-semantics/' },
    ],
  },
  {
    title: 'Discipline & Proof',
    links: [
      { label: 'Semantic Systems Engineering', href: '/semantic-systems-engineering/' },
      { label: 'Systems Assurance', href: '/systems-assurance/' },
      { label: 'Collective Computation', href: '/collective-computation/' },
      { label: 'Federated Architecture', href: '/architecture/' },
      { label: 'Standards & Initiatives', href: '/standards/' },
    ],
  },
  {
    title: 'Evidence & Community',
    links: [
      { label: 'Case Studies', href: '/case-studies/' },
      { label: 'Banking Transaction Feed Demo', href: '/case-studies/transaction-feed/' },
      { label: 'Research & Benchmarks', href: '/research/' },
      { label: 'Open Ecosystem', href: '/ecosystem/' },
      { label: 'Community & Critique', href: '/community/' },
      { label: 'About & Epistemic Commitments', href: '/about/' },
    ],
  },
];
