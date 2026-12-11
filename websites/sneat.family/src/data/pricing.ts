// Sneat App price, set by the founder on 2026-12-10: one plan per family,
// EUR 11 a month or EUR 99 a year, after a 30-day free trial. No free plan.
// Every page that quotes a price reads it from here.
export const PRICING = {
  currency: 'EUR',
  symbol: '€',
  monthly: 11,
  yearly: 99,
  trialDays: 30,
  // Early adopter lifetime deal (founder, 2026-12-10): one payment, first 500 only.
  lifetime: 242,
  lifetimeCap: 500,
} as const;

const { symbol, monthly, yearly, trialDays } = PRICING;

/** Yearly saving against twelve monthly payments, in whole percent (25). */
export const YEARLY_SAVING_PCT = Math.round((1 - yearly / (monthly * 12)) * 100);

export const PRICE_MONTHLY = `${symbol}${monthly}`;
export const PRICE_YEARLY = `${symbol}${yearly}`;
export const PRICE_LIFETIME = `${symbol}${PRICING.lifetime}`;

/** Hero nudge for the lifetime deal (founder, 2026-12-11). No live count of what's left: nothing tracks it yet. */
export const LIFETIME_LINE = `Or ${PRICE_LIFETIME} once, for good: first ${PRICING.lifetimeCap} families only`;

/** schema.org Offer list for JSON-LD, shared by the homepage and the pricing page. */
// Prices are VAT-inclusive (founder, 2026-12-11): said in every Offer's priceSpecification.
const offer = (name: string, price: number, url: string) => ({
  '@type': 'Offer', name, price: String(price), priceCurrency: PRICING.currency, url,
  priceSpecification: { '@type': 'PriceSpecification', price: String(price), priceCurrency: PRICING.currency, valueAddedTaxIncluded: true },
});
export const offersLd = (url: string) => [
  offer('Monthly', monthly, url),
  offer('Yearly', yearly, url),
  offer('Early adopter lifetime deal', PRICING.lifetime, url),
];

/** "Free for 30 days, then €11 a month or €99 a year per family, VAT included." Prices are VAT-inclusive (founder, 2026-12-11). */
export const PRICE_LINE = `Free for ${trialDays} days, then ${PRICE_MONTHLY} a month or ${PRICE_YEARLY} a year per family, VAT included.`;
