// Connected products in the Sneat platform that make sense as distinct
// family-facing utilities. Inclusion + status is accuracy-gated: we only list
// products that genuinely exist, and label them honestly. Products that are
// idea/placeholder-only (Yardius, Surpriseless, Kids-club) or
// business-facing (Schoolus / School Portal) are deliberately omitted. Budgetus,
// Assetus and Debtus are capabilities inside Sneat App (capabilities.ts), not
// listed here as separate products (founder 2026-12-13).
import type { Status } from './capabilities';

export interface Product {
  id: string;
  name: string;
  emoji: string;
  href: string;
  status: Status;
  relation: string; // how it relates to the Sneat family platform
  description: string;
}

export const products: Product[] = [
  { id: 'remindius', name: 'Remindius', emoji: '⏰', href: 'https://remindius.app', status: 'early',
    relation: 'Part of the Sneat Co. platform',
    description: 'Shared reminders that become assignable responsibilities — so tasks don’t quietly land on one person.' },
  { id: 'renewon', name: 'RenewOn', emoji: '🔔', href: 'https://renewon.app', status: 'soon',
    relation: 'From the Sneat Co. platform',
    description: 'All your renewals in one place — passports, insurance and subscriptions — before anything lapses.' },
  { id: 'documentus', name: 'Documentus', emoji: '📄', href: 'https://documentus.app', status: 'soon',
    relation: 'From the Sneat Co. platform',
    description: 'A relationship-first home for family documents: store, request and share what matters.' },
  { id: 'formius', name: 'Formius', emoji: '🪪', href: 'https://formius.app', status: 'soon',
    relation: 'From the Sneat Co. platform',
    description: 'One reusable profile — enter your details once and reuse them, with your consent. You own your data.' },
  { id: 'sizeus', name: 'Sizeus', emoji: '📏', href: 'https://sizechart.app', status: 'soon',
    relation: 'From the Sneat Co. platform',
    description: 'Remember everyone’s clothing and shoe sizes, anchored to the people in your family.' },
  { id: 'anymeter', name: 'AnyMeter', emoji: '📈', href: 'https://anymeter.app', status: 'soon',
    relation: 'From the Sneat Co. platform',
    description: 'Track anything over time — weight, meter readings, mileage — with simple charts and history.' },
  { id: 'requoter', name: 'ReQuoter', emoji: '🔁', href: 'https://requoter.app', status: 'soon',
    relation: 'From the Sneat Co. platform',
    description: 'Fresh insurance and utility quotes from one reusable, privacy-first profile — right on time.' },
  { id: 'bookius', name: 'Bookius', emoji: '📆', href: 'https://bookius.app', status: 'soon',
    relation: 'From the Sneat Co. platform',
    description: 'Simple booking pages and reservations for the people and services you coordinate with.' },
];
