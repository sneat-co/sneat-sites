// Single source of truth for every Sneat door — the apps, industry products,
// developer tools and umbrella front doors. Used two ways:
//
//   1. /products/ renders ALL of them as one alphabetical, filterable table.
//   2. <ProductCard> renders a chosen few as cards on the home, verticals and
//      for-investors pages: <ProductCard {...products.debtus} />
//
// Add a door here and it appears in the table automatically. Entries are grouped
// by category below purely for editing sanity — the table sorts alphabetically
// at render time, so the order in this file does not matter.
//
// `category` is exactly one per product and drives the filter chips. `tags` are
// free secondary labels, rendered as chips and matched by the search box — keep
// the vocabulary small or the filter stops being useful.

/** Filter chips on /products/, in the order they are shown. */
export const CATEGORIES = [
  "Front door",
  "Foundation",
  "Everyday",
  "Money",
  "Business",
  "Games",
  "Teams",
  "Developer",
] as const;

export type Category = (typeof CATEGORIES)[number];

export interface Product {
  id: string;
  name: string;
  emoji: string;
  /** Omitted only for doors that have no landing page yet (see `soon`). */
  href?: string;
  description: string;
  category: Category;
  tags?: string[];
  /** The site describes these as upcoming — a landing may exist, the product doesn't. */
  soon?: boolean;
}

export const products: Record<string, Product> = {
  // ── Front doors — the umbrella entry points ────────────────────────────────
  sneat:       { id: "sneat",       name: "Sneat App",    emoji: "🏡", href: "https://sneat.app",       category: "Front door", tags: ["Family"],      description: "The personal super-app for everyday life" },
  sneatFamily: { id: "sneatFamily", name: "Sneat.Family", emoji: "👨‍👩‍👧‍👦", href: "https://sneat.family",    category: "Front door", tags: ["Family"],      description: "One connected place for family life" },
  sneatMoney:  { id: "sneatMoney",  name: "Sneat.Money",  emoji: "💰", href: "https://sneat.money",     category: "Front door", tags: ["Money"],       description: "The money & finance side of the Sneat Co. graph" },
  sneatDev:    { id: "sneatDev",    name: "Sneat Dev",    emoji: "🧰", href: "https://sneat.dev",       category: "Front door", tags: ["Open source"], description: "The developer tools we built to ship an entire ecosystem" },
  sneatSemantics: { id: "sneatSemantics", name: "Sneat Semantics", emoji: "🧬", href: "https://sneat.co/semantics/", category: "Developer", tags: ["Open source", "AI"], description: "Understand systems. Anticipate consequences. Assure outcomes." },

  // ── Foundation — the graph primitives (who · what · when & where) ──────────
  calendarius: { id: "calendarius", name: "Calendarius",  emoji: "📅", href: "https://calendarius.app", category: "Foundation", tags: ["Events"],      description: "Your shared calendar" },
  contactius:  { id: "contactius",  name: "Contactius",   emoji: "📇", href: "https://contactius.app",  category: "Foundation",                        description: "Contacts graph management" },
  assetus:     { id: "assetus",     name: "Assetus",      emoji: "📦", href: "https://assetus.app",     category: "Foundation",                        description: "The OS for ownership" },

  // ── Everyday — everyday jobs on the graph ─────────────────────────────────
  listus:      { id: "listus",      name: "Listus",       emoji: "📋", href: "https://listus.app",      category: "Everyday", tags: ["Open source"],           description: "Shared lists, instantly" },
  askstage:    { id: "askstage",    name: "AskStage.TV",  emoji: "🎙️", href: "https://askstage.tv",     category: "Everyday", tags: ["Events", "Community"],   description: "Live video Q&A and audience call-in shows" },
  documentus:  { id: "documentus",  name: "Documentus",   emoji: "📄", href: "https://documentus.app",  category: "Everyday", tags: ["Family"],                description: "Family documents, organized" },
  eventius:    { id: "eventius",    name: "Eventius",     emoji: "🎉", href: "https://eventius.app",    category: "Everyday", tags: ["Events"],                description: "Relationship-aware events" },
  togethered:  { id: "togethered",  name: "ToGethered",   emoji: "🤝", href: "https://togethered.app",  category: "Everyday", tags: ["Events", "Community"],   description: "Less coordination. More together." },
  rsvp:        { id: "rsvp",        name: "RSVP",         emoji: "✉️", href: "https://rsvp.express",    category: "Everyday", tags: ["Events"],                description: "Channel-neutral RSVP links — no account needed" },
  bookius:     { id: "bookius",     name: "Bookius",      emoji: "📆", href: "https://bookius.app",     category: "Everyday", tags: ["Bookings"],              description: "Booking pages and reservations" },
  remindius:   { id: "remindius",   name: "Remindius",    emoji: "⏰", href: "https://remindius.app",   category: "Everyday",                                  description: "Shared reminders & responsibilities" },
  yardius:     { id: "yardius",     name: "Yardius",      emoji: "🛠️", href: "https://yardius.app",     category: "Everyday", tags: ["Community"],             description: "Borrow, lend & share" },
  localius:    { id: "localius",    name: "Localius",     emoji: "🏘️", href: "https://localius.app",    category: "Everyday", tags: ["Community"],             description: "Local context for the places you belong to" },
  formius:     { id: "formius",     name: "Formius",      emoji: "🪪", href: "https://formius.app",     category: "Everyday", tags: ["Privacy"],               description: "One reusable profile — you own your data" },
  motorius:    { id: "motorius",    name: "Motorius",     emoji: "🚗", href: "https://motorius.app",    category: "Everyday", tags: ["Vehicles"],              description: "Everything about your vehicles in one place" },
  yachtius:    { id: "yachtius",    name: "Yachtius",     emoji: "⛵", href: "https://yachtius.com",    category: "Everyday", tags: ["Vehicles"],              description: "Everything about your boat in one place" },
  anymeter:    { id: "anymeter",    name: "AnyMeter",     emoji: "📈", href: "https://anymeter.app",    category: "Everyday",                                  description: "Measure anything that matters, over time" },
  sizechart:   { id: "sizechart",   name: "SizeChart",    emoji: "📏", href: "https://sizechart.app",   category: "Everyday", tags: ["Family"],                description: "Everyone's sizes, one shared record" },

  // ── Money — where the graph earns ──────────────────────────────────────────
  debtus:       { id: "debtus",       name: "Debtus",       emoji: "💸", href: "https://debtus.app",       category: "Money",                           description: "Track who owes whom" },
  splitus:      { id: "splitus",      name: "Splitus",      emoji: "➗", href: "https://splitus.app",      category: "Money",                           description: "Split bills fairly" },
  renewon:      { id: "renewon",      name: "RenewOn",      emoji: "🔔", href: "https://renewon.app",      category: "Money",                           description: "All your renewals in one place — never let anything expire" },
  requoter:     { id: "requoter",     name: "ReQuoter",     emoji: "🔁", href: "https://requoter.app",     category: "Money",                           description: "Better quotes for insurance & utilities — right on time" },
  sourcer:      { id: "sourcer",      name: "Sourcer",      emoji: "🔎", href: "https://sourcer.express",  category: "Money", tags: ["AI"],             description: "Hard to find? Tell Sourcer — AI sources it for you" },
  taxcalc:      { id: "taxcalc",      name: "TaxCalc",      emoji: "🧮", href: "https://taxcalc.pro",      category: "Money",                           description: "Tax calculations and optimization" },
  surpriseless: { id: "surpriseless", name: "Surpriseless", emoji: "🎁", href: "https://surpriseless.com", category: "Money", soon: true,               description: "Prevent financial surprises" },
  committed:    { id: "committed",    name: "Committed",    emoji: "🤞", href: "https://committedme.com",  category: "Money",                           description: "Keep your promises with a stake and a witness" },
  budgetus:     { id: "budgetus",     name: "Budgetus",     emoji: "💵",                                   category: "Money", soon: true,               description: "Budgeting, the Sneat App way" },
  // Trackus is the extension/engine; AnyMeter.app is its product door and is
  // live — so the catalogue lists AnyMeter (Everyday) rather than a Trackus row.

  // ── Business — industry apps sold to an operator ───────────────────────────
  onlinecheckin:     { id: "onlinecheckin",     name: "OnlineCheckin",     emoji: "🏨", href: "https://onlinecheckin.app",     category: "Business", tags: ["Hospitality"],                     description: "The digital guest journey for hotels, resorts & holiday parks" },
  precheckin:        { id: "precheckin",        name: "PreCheckIn",        emoji: "🛎️", href: "https://precheckin.app",        category: "Business", tags: ["Hospitality"],                     description: "The shortest way to check in before you arrive" },
  guestregistration: { id: "guestregistration", name: "GuestRegistration", emoji: "📝", href: "https://guestregistration.app", category: "Business", tags: ["Hospitality"],                     description: "Free guest-registration forms for your reception iPad" },
  accommops:         { id: "accommops",         name: "AccommOps",         emoji: "🛏️", href: "https://accommops.com",         category: "Business", tags: ["Hospitality"],                     description: "The operating system for accommodation operators" },
  kidsclub:          { id: "kidsclub",          name: "Kids-Club",         emoji: "🧒", href: "https://kids-club.app",         category: "Business", tags: ["Hospitality", "Education"],        description: "Paperless kids-club registration" },
  schoolPortal:      { id: "schoolPortal",      name: "School-Portal",     emoji: "🏫", href: "https://school-portal.app",     category: "Business", tags: ["Education"],                       description: "Students, classes, timetables, attendance & fees" },
  bookOnline:        { id: "bookOnline",        name: "book-online",       emoji: "🗓️", href: "https://book-online.app",       category: "Business", tags: ["Bookings"],                        description: "Book online with local vendors, teams and services" },
  gameboard:         { id: "gameboard",         name: "GameBoard",         emoji: "🎮", href: "https://gameboard.live",        category: "Business", tags: ["Sport", "Gaming"],                 description: "Live scoreboards for every game" },
  sneatClub:         { id: "sneatClub",         name: "Sneat Club",        emoji: "⚽", href: "https://sneat.club",            category: "Business", tags: ["Sport"],                           description: "Management software and a members' app for sports clubs" },
  gametable:         { id: "gametable",         name: "GameTable",         emoji: "🎲", href: "https://gametable.space",       category: "Business", tags: ["Gaming", "Community", "Bookings"], description: "Run your gaming venue — tables, game nights, libraries & tournaments" },
  noticeboard:       { id: "noticeboard",       name: "NoticeBoard.cc",       emoji: "📌", href: "https://noticeboard.cc",        category: "Business", tags: ["Community", "Bookings"],           description: "Run your community centre in one place" },
  competios:         { id: "competios",         name: "Competios",         emoji: "🏆", href: "https://competios.com",         category: "Business", tags: ["Sport", "Gaming", "Community"],    description: "Run the competition — we'll run the bracket" },
  logistus:          { id: "logistus",          name: "Logistus",          emoji: "🚢", href: "https://logistus.app",          category: "Business",                                            description: "Freight & container logistics, orchestrated" },

  // ── Games — playable, not tooling ─────────────────────────────────────────
  sneatGames:   { id: "sneatGames",   name: "Sneat Games",   emoji: "🕹️", href: "https://sneat.games",      category: "Games", tags: ["Gaming"], description: "Casual games in Telegram and your browser" },
  chessraiders: { id: "chessraiders", name: "Chess Raiders", emoji: "♟️", href: "https://chessraiders.com", category: "Games", tags: ["Gaming"], description: "Real-time team strategy on a chessboard" },

  // ── Teams — team & engineering tools ──────────────────────────────────────
  sneatWork:   { id: "sneatWork",   name: "Sneat.Work",  emoji: "💼", href: "https://sneat.work",      category: "Teams",                        description: "Software delivery from idea to release — AI-native" },
  sneatTeam:   { id: "sneatTeam",   name: "Sneat.Team",  emoji: "👥", href: "https://sneat.team",      category: "Teams",                        description: "Team rituals — sprints & retros, standups, mood pulse" },
  issuenumber: { id: "issuenumber", name: "IssueNumber.one", emoji: "🎯", href: "https://issuenumber.one", category: "Teams", tags: ["Open source"], description: "Identify & address the single top-priority issue" },
  prioritarius: { id: "prioritarius", name: "Prioritarius", emoji: "🧭", href: "https://prioritarius.com", category: "Teams", soon: true, description: "Know what to work on next — tasks, projects & goals as one flowing graph" },
  // datatug.io is the product site; datatug.app is the app shell it links into.
  datatug:     { id: "datatug",     name: "DataTug",     emoji: "📊", href: "https://datatug.io",      category: "Teams",                        description: "Explore, share and automate your data" },
  // The presentation half of the DataTug pair: DataTug gets the data, Dashboardius shows it.
  dashboardius: { id: "dashboardius", name: "Dashboardius", emoji: "📈", href: "https://dashboardius.com", category: "Teams",                     description: "Any data. Your metrics. One view." },
  agendum:     { id: "agendum",     name: "Agendum",     emoji: "🗒️", href: "https://agendum.app",     category: "Teams", tags: ["Events"], soon: true, description: "Meeting & meetup agendas, managed" },

  // ── Developer — the open foundations (see /open-source/) ──────────────────
  openvaultdb: { id: "openvaultdb", name: "OpenVaultDB", emoji: "🗄️", href: "https://openvaultdb.com", category: "Developer", tags: ["Open source", "Privacy"], description: "An open protocol for user-owned application databases" },
  ingitdb:     { id: "ingitdb",     name: "inGitDB",     emoji: "🔖", href: "https://ingitdb.com",     category: "Developer", tags: ["Open source"],           description: "A Git-backed, versioned database — full history and revert" },
  dalgo:       { id: "dalgo",       name: "DALgo",       emoji: "🔀", href: "https://dalgo.io",        category: "Developer", tags: ["Open source"],           description: "Database abstraction layer for Go — one interface, many stores" },
  specscore:   { id: "specscore",   name: "SpecsCore",   emoji: "📐", href: "https://specscore.org",    category: "Developer", tags: ["Open source", "AI"],     description: "A lintable spec format for AI-assisted development" },
  specstudio:  { id: "specstudio",  name: "SpecsCore Studio", emoji: "🎛️", href: "https://specscore.studio", category: "Developer", tags: ["AI"],           description: "The authoring surface for the SpecsCore format" },
  rehearse:    { id: "rehearse",    name: "Rehearse",    emoji: "🎬", href: "https://rehearse.ink",    category: "Developer", tags: ["AI"],                    description: "Markdown scenarios that run real commands as proof" },
  meaninggraph: { id: "meaninggraph", name: "MeaningGraph", emoji: "🧬", href: "https://meaninggraph.io",   category: "Developer", tags: ["Open source"],           description: "Open registry for logical data models and semantic definitions — links between models and meanings are optional" },
  tugql:       { id: "tugql",       name: "TugQL",       emoji: "⌨️", href: "https://tugql.org",       category: "Developer",                                  description: "One portable query language across Git, SQLite, Postgres & Firestore" },
  codegrapher: { id: "codegrapher", name: "CodeGrapher", emoji: "🕸️", href: "https://codegrapher.dev", category: "Developer", tags: ["AI"],                    description: "Sub-millisecond code intelligence in one pure-Go binary" },
  ingr:        { id: "ingr",        name: "INGR",        emoji: "🗜️", href: "https://ingr.io",         category: "Developer",                                  description: "A compact, Git-friendly record format" },
  cover100:    { id: "cover100",    name: "cover100",    emoji: "🛡️", href: "https://cover100.dev",    category: "Developer", tags: ["AI"],                    description: "100% test coverage, or a documented reason why not" },
  synchestra:  { id: "synchestra",  name: "Synchestra",  emoji: "🎼", href: "https://synchestra.io",   category: "Developer", tags: ["AI"],                    description: "Spec-driven coordination for AI agents & humans" },
  chatwright:  { id: "chatwright",  name: "Chatwright",  emoji: "💬", href: "https://chatwright.dev",  category: "Developer", tags: ["Open source", "AI"],     description: "Learn, design, test and compare conversational UX" },
};

/** Every product, sorted alphabetically by name — the order /products/ renders. */
export const productsAlphabetical: Product[] = Object.values(products).sort((a, b) =>
  a.name.localeCompare(b.name),
);

/** Tag vocabulary actually in use, alphabetical — derived, never hand-maintained. */
export const TAGS: string[] = [
  ...new Set(Object.values(products).flatMap((p) => p.tags ?? [])),
].sort((a, b) => a.localeCompare(b));
