// Single source of truth for cross-domain URLs and site-wide constants.
// sneat.family is marketing only — every product action leads to the app on
// sneat.app. We never proxy or iframe the application.

export const SITE = {
  name: 'sneat.family',
  url: 'https://sneat.family',
  tagline: 'One connected place for your family life.',
  // Marketing description reused as the default meta description.
  description:
    'sneat.family brings calendars, children’s activities, contacts, reminders, documents and family coordination into one connected place — with an AI assistant on the way. Currently in private beta.',
  // The application lives on sneat.app. The PWA front door is /pwa/.
  appUrl: 'https://sneat.app',
  openAppUrl: 'https://sneat.app/pwa/',
  signUpUrl: 'https://sneat.app/pwa/',
  signInUrl: 'https://sneat.app/pwa/',
  companyUrl: 'https://sneat.co',
  // GA4 property for sneat.family (dedicated property in the Sneat GA account).
  // Wired into BaseLayout on every page via the consent-gated GoogleAnalytics
  // component (EU/UK cookieless until consent; Google Signals + ads off).
  gaId: 'G-9QBZDX0PHP' as string | null,
} as const;
