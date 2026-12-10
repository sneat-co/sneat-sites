// /llms.txt, built from a template so prices and feature statuses come from
// data/pricing.ts and data/capabilities.ts.
import type { APIRoute } from 'astro';
import template from '../data/llms.txt?raw';
import { PRICING, PRICE_LINE, PRICE_LIFETIME } from '../data/pricing';
import { capabilityNames } from '../data/capabilities';

export const GET: APIRoute = () =>
  new Response(
    template
      .replaceAll('{{PRICE_LINE}}', PRICE_LINE)
      .replaceAll('{{PRICE_LIFETIME}}', PRICE_LIFETIME)
      .replaceAll('{{LIFETIME_CAP}}', String(PRICING.lifetimeCap))
      .replaceAll('{{CAPS_NOW}}', capabilityNames('now'))
      .replaceAll('{{CAPS_EARLY}}', capabilityNames('early'))
      .replaceAll('{{CAPS_SOON}}', capabilityNames('soon')),
    { headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
  );
