// Capabilities grouped by family outcome (not a flat feature grid).
// `status` is accuracy-critical and reflects the real product state:
//   'now'   — usable today in Sneat App on sneat.app
//   'early' — live but early / evolving
//   'soon'  — planned, clearly not yet available
export type Status = 'now' | 'early' | 'soon';

export interface Capability {
  id: string;
  name: string;
  emoji: string;
  status: Status;
  blurb: string;
  points?: string[];
}

export interface CapabilityGroup {
  id: string;
  title: string;
  emoji: string;
  summary: string;
  items: Capability[];
}

export const STATUS_LABEL: Record<Status, string> = {
  now: 'In Sneat App today',
  early: 'Early access',
  soon: 'Coming soon',
};

export const capabilityGroups: CapabilityGroup[] = [
  {
    id: 'coordination',
    title: 'Family coordination',
    emoji: '🗓️',
    summary: 'Everyone knows what’s happening and who’s doing what.',
    items: [
      { id: 'calendar', name: 'Shared family calendar', emoji: '📅', status: 'now',
        blurb: 'One calendar the whole family can see and trust — school runs, activities, appointments and events, without ten separate apps.' },
      { id: 'activities', name: 'Children’s activities', emoji: '⚽', status: 'now',
        blurb: 'Keep clubs, lessons, matches and who’s doing pick-up in one place, linked to the children they belong to.' },
      { id: 'reminders', name: 'Reminders & responsibilities', emoji: '⏰', status: 'early',
        blurb: 'Turn reminders into shared responsibilities that can be assigned, handed over and chased — so nothing quietly falls on one person.' },
      { id: 'events', name: 'Events & occasions', emoji: '🎉', status: 'now',
        blurb: 'Plan birthdays, gatherings and trips with the people they involve already connected.' },
      // Status confirmed live by the founder, 2026-12-10 (homepage redesign).
      { id: 'rsvp', name: 'Invitations & replies', emoji: '✅', status: 'now',
        blurb: 'Reply to a match, party or event invitation for yourself or your child, so the organiser knows who’s coming and the family sees it too.' },
    ],
  },
  {
    id: 'knowledge',
    title: 'Family knowledge',
    emoji: '🧭',
    summary: 'The people, places and context your family relies on.',
    items: [
      { id: 'contacts', name: 'Shared contacts & relationships', emoji: '📇', status: 'now',
        blurb: 'A shared address book that understands how people are connected — family, friends, schools, clubs, doctors, coaches and carers.',
        points: ['See how people are connected, at a glance', 'Keep context with each relationship', 'Share only what’s appropriate'] },
      { id: 'extended', name: 'Extended & multi-household family', emoji: '🏘️', status: 'now',
        blurb: 'Family is broader than one home. Connect grandparents, relatives and trusted carers across households and countries.' },
      { id: 'emergency', name: 'Emergency & trusted contacts', emoji: '🆘', status: 'now',
        blurb: 'Keep the numbers and details that matter in a moment where the right people can reach them.' },
    ],
  },
  {
    id: 'admin',
    title: 'Family administration',
    emoji: '🗂️',
    summary: 'The paperwork and dates that keep a household running.',
    items: [
      { id: 'documents', name: 'Family documents', emoji: '📄', status: 'soon',
        blurb: 'Store, request and share the documents a family needs — organised around the people they belong to.' },
      // Assets and renewals: founder, 2026-12-13, "assume assetus is ready". Claims
      // match the Assetus UI (asset categories, Dates, Upcoming renewals with
      // Overdue / Due soon, History, Transfer asset). No notifications claimed.
      { id: 'assets', name: 'Family assets', emoji: '🏠', status: 'now',
        blurb: 'Keep track of what the family owns — cars, the home, appliances, electronics, valuables and sports kit — with the dates, details and history of each.',
        points: ['Cars with tax, test and service dates', 'Warranties on appliances and electronics', 'Transfer an asset to another space'] },
      { id: 'renewals', name: 'Renewals & expirations', emoji: '🔔', status: 'now',
        blurb: 'See every upcoming renewal in one list — passports, licences, insurance, warranties, car tax and tests — marked overdue or due soon.' },
      // Budget, bills and debts: founder, 2026-12-13, treat Budgetus and Debtus as
      // ready for landing materials. Claims match their UIs (see the page headers).
      { id: 'budget', name: 'Family budget & bills', emoji: '💷', status: 'now',
        blurb: 'Household bills and regular monthly commitments in one shared budget, with a target for each line, planned against actual, and costs by person and by asset.' },
      { id: 'debts', name: 'Who owes whom', emoji: '🤝', status: 'now',
        blurb: 'Record money lent to or borrowed from family and friends, see the balance with each person, and settle up in full or in part.' },
      { id: 'records', name: 'Important dates & records', emoji: '📌', status: 'soon',
        blurb: 'Keep the dates and household records that are easy to lose track of, close to the people they concern.' },
    ],
  },
  {
    id: 'intelligence',
    title: 'Family intelligence',
    emoji: '🤖',
    summary: 'An assistant that works across your family’s own context — coming soon.',
    items: [
      { id: 'ai', name: 'Sneat AI assistant', emoji: '✨', status: 'soon',
        blurb: 'A layer across your connected family information — not a separate chatbot. Ask in plain language, get suggested reminders and coordination, and stay in control.',
        points: ['Works from your own spaces, people, calendar and contacts', 'Natural-language requests', 'Suggests — you decide'] },
    ],
  },
];

export const allCapabilities = capabilityGroups.flatMap((g) => g.items);

const listFormat = new Intl.ListFormat('en-GB', { type: 'conjunction' });

/** Names of the capabilities with this status, as one English list. */
export const capabilityNames = (status: Status) =>
  listFormat.format(allCapabilities.filter((c) => c.status === status).map((c) => c.name));
