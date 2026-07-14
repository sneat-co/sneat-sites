/**
 * Canonical site constants.
 *
 * The headline and tagline are canonical marketing assets defined by the
 * ToGethered spec (backstage: spec/ideas/togethered.md). Do not paraphrase them
 * here — if they change, they change in the spec first.
 */
export const SITE = {
  name: 'ToGethered',
  domain: 'togethered.app',
  url: 'https://togethered.app',

  /** Canonical headline. */
  headline: 'Making it effortless to get together.',
  /** Canonical tagline. */
  tagline: 'Less coordination. More together.',
  /** Canonical primary call to action. */
  cta: 'Get ToGethered',

  description:
    'ToGethered makes recurring informal gatherings effortless — pickup sports, outdoor sessions, hobby communities and casual get-togethers. Say where you will be, see who else is in, and go.',

  botUrl: 'https://t.me/ToGetheredBot',
  companyUrl: 'https://sneat.co',

  /**
   * GA4 measurement id. Null until a property is provisioned for togethered.app
   * (see backstage: GA4 properties rollout). The analytics component renders
   * nothing while this is null, so the wiring can land ahead of the id.
   */
  gaId: null as string | null,
} as const;
