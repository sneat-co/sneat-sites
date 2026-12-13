// Shared schema.org builders for SEO landing pages (docs/seo-strategy.md).
import { SITE } from '../config';

export interface Crumb { name: string; path: string; }

/** BreadcrumbList JSON-LD; paths are root-relative ("/family-calendar/"). */
export const breadcrumbLd = (crumbs: Crumb[]) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: crumbs.map((c, i) => ({
    '@type': 'ListItem',
    position: i + 1,
    name: c.name,
    item: new URL(c.path, SITE.url).toString(),
  })),
});

export interface Faq { q: string; a: string; }

/** FAQPage JSON-LD built from the same list the page renders, so they always match. */
export const faqLd = (faqs: Faq[]) => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: faqs.map((f) => ({
    '@type': 'Question',
    name: f.q,
    acceptedAnswer: { '@type': 'Answer', text: f.a },
  })),
});
