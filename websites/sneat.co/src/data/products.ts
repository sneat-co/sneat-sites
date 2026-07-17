// Single source of truth for Sneat product cards, reused across the home,
// products and for-investors pages via <ProductCard>. Add or edit a product
// here and every page that lists it updates.

export interface Product {
  id: string;
  name: string;
  emoji: string;
  href: string;
  description: string;
}

export const products: Record<string, Product> = {
  // Foundation — the graph primitives (who · what · when & where)
  calendarius: { id: "calendarius", name: "Calendarius", emoji: "📅", href: "https://calendarius.app", description: "Your shared calendar" },
  contactius:  { id: "contactius",  name: "Contactius",  emoji: "📇", href: "https://contactius.app",  description: "Contacts graph management" },
  assetus:     { id: "assetus",     name: "Assetus",     emoji: "📦", href: "https://assetus.app",     description: "The OS for ownership" },

  // Built on it — everyday jobs on the graph
  listus:      { id: "listus",      name: "Listus",      emoji: "📋", href: "https://listus.app",      description: "Shared lists, instantly" },
  documentus:  { id: "documentus",  name: "Documentus",  emoji: "📄", href: "https://documentus.app",  description: "Family documents, organized" },
  debtus:      { id: "debtus",      name: "Debtus",      emoji: "💸", href: "https://debtus.app",      description: "Track who owes whom" },
  splitus:     { id: "splitus",     name: "Splitus",     emoji: "➗", href: "https://splitus.app",     description: "Split bills fairly" },
  eventius:    { id: "eventius",    name: "Eventius",    emoji: "🎉", href: "https://eventius.app",    description: "Relationship-aware events" },
  togethered:  { id: "togethered",  name: "ToGethered",  emoji: "🤝", href: "https://togethered.app",  description: "Less coordination. More together." },
  bookius:     { id: "bookius",     name: "Bookius",     emoji: "📆", href: "https://bookius.app",     description: "Booking pages and reservations" },
  remindius:   { id: "remindius",   name: "Remindius",   emoji: "⏰", href: "https://remindius.app",   description: "Shared reminders & responsibilities" },
  yardius:     { id: "yardius",     name: "Yardius",     emoji: "🛠️", href: "https://yardius.app",     description: "Borrow, lend & share" },
  localius:    { id: "localius",    name: "Localius",    emoji: "🏘️", href: "https://localius.app",    description: "Local context for the places you belong to" },
  formius:    { id: "formius",    name: "Formius",    emoji: "🪪", href: "https://formius.app",    description: "One reusable profile — you own your data" },

  // Revenue drivers — where the graph earns
  renewon:     { id: "renewon",     name: "RenewOn",     emoji: "🔔", href: "https://renewon.app",     description: "All your renewals in one place — never let anything expire" },
  sourcer:     { id: "sourcer",     name: "Sourcer",     emoji: "🔎", href: "https://sourcer.express", description: "Hard to find? Tell Sourcer — AI sources it for you" },
  requoter:    { id: "requoter",    name: "ReQuoter",    emoji: "🔁", href: "https://requoter.app",    description: "Better quotes for insurance & utilities — right on time" },
  taxcalc:     { id: "taxcalc",     name: "TaxCalc",     emoji: "🧮", href: "https://taxcalc.pro",     description: "Tax calculations and optimization" },

  // Super app — the consumer front door
  sneat:       { id: "sneat",       name: "Sneat",       emoji: "🏡", href: "https://sneat.app",       description: "The personal super-app for everyday life" },
};
