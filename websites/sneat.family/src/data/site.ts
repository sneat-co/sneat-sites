// Navigation + footer structure. Kept small and priority-ordered so the header
// stays uncramped; the full map lives in the footer.
export interface NavItem { id: string; label: string; href: string; }

export const primaryNav: NavItem[] = [
  { id: 'features', label: 'Features', href: '/features/' },
  { id: 'story', label: 'Our story', href: '/story/' },
  { id: 'cards', label: 'Cards', href: '/card/' },
  { id: 'pricing', label: 'Pricing', href: '/pricing/' },
];

export const footerCols: { title: string; links: NavItem[] }[] = [
  {
    title: 'Product',
    links: [
      { id: 'features', label: 'Features', href: '/features/' },
      { id: 'ai', label: 'AI assistant (coming soon)', href: '/features/#ai' },
      { id: 'cards', label: 'Sneat.Family Cards', href: '/card/' },
      { id: 'pricing', label: 'Pricing', href: '/pricing/' },
    ],
  },
  {
    title: 'Families',
    links: [
      { id: 'why', label: 'Why one connected place?', href: '/#why' },
      { id: 'parents', label: 'For parents', href: '/families/parents/' },
      { id: 'children', label: 'Children & activities', href: '/families/children-and-activities/' },
      { id: 'elderly', label: 'Elderly parents', href: '/families/elderly-parents/' },
      { id: 'story', label: 'The origin story', href: '/story/' },
    ],
  },
  {
    title: 'Across Sneat Co.',
    links: [
      { id: 'sneatwork', label: 'Sneat.work — work & business', href: 'https://sneat.work' },
      { id: 'sneatclub', label: 'Sneat.club — sports clubs', href: 'https://sneat.club' },
      { id: 'sneatco', label: 'Sneat Co. — the platform', href: 'https://sneat.co' },
    ],
  },
  {
    title: 'Company',
    links: [
      { id: 'about', label: 'About', href: '/about/' },
      { id: 'contact', label: 'Contact', href: '/contact/' },
      { id: 'faq', label: 'FAQ', href: '/faq/' },
    ],
  },
  {
    title: 'Trust',
    links: [
      { id: 'security', label: 'Security', href: '/security/' },
      { id: 'privacy', label: 'Privacy', href: '/privacy/' },
      { id: 'accessibility', label: 'Accessibility', href: '/accessibility/' },
      { id: 'terms', label: 'Terms', href: '/terms/' },
    ],
  },
];
