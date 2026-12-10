// /llms.txt, built from a template so prices come from data/pricing.ts.
import type { APIRoute } from 'astro';
import template from '../data/llms.txt?raw';
import { PRICING, PRICE_LINE, PRICE_LIFETIME } from '../data/pricing';

export const GET: APIRoute = () =>
  new Response(
    template
      .replaceAll('{{PRICE_LINE}}', PRICE_LINE)
      .replaceAll('{{PRICE_LIFETIME}}', PRICE_LIFETIME)
      .replaceAll('{{LIFETIME_CAP}}', String(PRICING.lifetimeCap)),
    { headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
  );
