/**
 * Single source of truth for the languages sneat.family is published in.
 *
 * Founder, 2026-12-10: "Add a language selector but have only English in it
 * for now. We'll support up to 10-12 languages shortly after launching."
 *
 * Consumed by LangSwitcher (the header menu) and BaseLayout (html lang and the
 * hreflang alternates). Adding a language = one entry here plus its pages;
 * those surfaces follow.
 *
 * Same pattern as the sneat.app landing (sneat-apps/landings/src/i18n/
 * languages.ts), whose header rationale applies here too: native-language
 * labels, never flag emoji (flags mark countries, not languages; Windows does
 * not render them; screen readers mangle them).
 *
 * URLs: English owns the bare paths it has today (/pricing/), so no existing
 * link breaks; every other language lives under its code (/de/pricing/).
 * Unlike sneat.app, this site shares its origin with no app, so English needs
 * no /en/ prefix.
 */

export type LangCode = 'en';

export interface Lang {
  code: LangCode;
  /** The language's name in its own language. Never a flag, never a code. */
  label: string;
  /** 2-letter badge for the trigger on narrow screens. Latin letters on purpose. */
  short: string;
  /** BCP 47 tag for lang= (British spelling for English). */
  tag: string;
  /** Tag for hreflang=: language-wide, so English targets every English reader, not only the UK. */
  hreflang: string;
}

export const DEFAULT_LOCALE: LangCode = 'en';

/** Default first, then alphabetical by code. */
export const langs: Lang[] = [
  { code: 'en', label: 'English', short: 'EN', tag: 'en-GB', hreflang: 'en' },
];

export const langByCode = (code: LangCode): Lang => langs.find((l) => l.code === code)!;

// Only non-default languages carry a path prefix; with English alone there is none.
const prefixed = langs.filter((l) => l.code !== DEFAULT_LOCALE).map((l) => l.code);
const LOCALE_PREFIX = prefixed.length ? new RegExp(`^/(${prefixed.join('|')})(?=/|$)`) : null;

/** "/de/pricing/" → "de"; anything else → the default. */
export function localeFromPath(path: string): LangCode {
  return ((LOCALE_PREFIX && path.match(LOCALE_PREFIX)?.[1]) as LangCode) || DEFAULT_LOCALE;
}

/** "/de/pricing/" → "/pricing/"; "/pricing/" stays. */
export function routeFromPath(path: string): string {
  return (LOCALE_PREFIX ? path.replace(LOCALE_PREFIX, '') : path) || '/';
}

/** The URL of a route in a language: English bare, others under their code. */
export function localeHref(code: LangCode, route = '/'): string {
  const r = route.startsWith('/') ? route : `/${route}`;
  return code === DEFAULT_LOCALE ? r : `/${code}${r}`;
}
