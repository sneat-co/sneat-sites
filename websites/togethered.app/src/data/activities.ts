export interface Activity {
  id: string;
  primarySlug: string;
  emoji: string;
  selectorLabel: string;
  title: string;
  kicker: string;
  headline: string;
  summary: string;
  heroImage: string;
  heroAlt: string;
  accent: string;
  examples: string[];
  spot: string;
  spotMeta: string;
  moment: string;
  momentDetail: string;
  why: string[];
  integration: {
    name: string;
    href: string;
    copy: string;
  };
}

export const activities: Activity[] = [
  {
    id: 'field-games',
    primarySlug: 'basketball',
    emoji: '🏀',
    selectorLabel: 'Field games',
    title: 'Pickup basketball, football & hockey',
    kicker: 'Enough players changes everything',
    headline: 'Know when the game is on.',
    summary: 'A few regulars signal they are likely. The rest of the group sees the momentum and joins — without another group-chat poll.',
    heroImage: '/assets/photos/field-games.jpg',
    heroAlt: 'Friends playing a lively outdoor basketball game on a sunny day',
    accent: '#ff5538',
    examples: ['Pickup basketball', 'Football', 'Hockey'],
    spot: 'Riverside court',
    spotMeta: '12 likely · Saturday 10:30',
    moment: 'The game that nearly did not happen',
    momentDetail: 'Eight players, one late join, and a golden-hour rematch.',
    why: ['See the likely headcount', 'Bring recurring players back', 'Make the meeting spot obvious'],
    integration: {
      name: 'GameBoard.live',
      href: 'https://gameboard.live',
      copy: 'ToGethered assembles the players. GameBoard.live runs the game.',
    },
  },
  {
    id: 'watersports',
    primarySlug: 'kitesurfing',
    emoji: '🪁',
    selectorLabel: 'Watersports',
    title: 'Kitesurfing, windsurfing & paddleboarding',
    kicker: 'Right conditions, right spot, right people',
    headline: 'Turn a weather window into a shared session.',
    summary: 'Signal the spot and time window, see who else is interested, and sort a simple lift when the gear is too much for the bus.',
    heroImage: '/assets/photos/watersports.jpg',
    heroAlt: 'A group of kiteboarders preparing together beside the sea',
    accent: '#117f82',
    examples: ['Kitesurfing', 'Windsurfing', 'Paddleboarding'],
    spot: 'Dollymount launch',
    spotMeta: '7 likely · Wind building after 14:00',
    moment: 'The forecast everyone noticed',
    momentDetail: 'A shared lift, six kites, and the cleanest wind of the month.',
    why: ['Gather around conditions', 'Offer or request a lift', 'Follow the spots you trust'],
    integration: {
      name: 'Lift coordination',
      href: '/how-it-works/#lifts',
      copy: 'Need a lift or have spare seats? Keep it human: area, seats and a note.',
    },
  },
  {
    id: 'board-games',
    primarySlug: 'board-games',
    emoji: '🎲',
    selectorLabel: 'Board games',
    title: 'Board games, chess & D&D',
    kicker: 'A table forms when enough people lean in',
    headline: 'Make “we should play” become tonight.',
    summary: 'Keep a recurring group warm between sessions. Signal what you fancy playing and see when a table is naturally coming together.',
    heroImage: '/assets/photos/board-games.jpg',
    heroAlt: 'Friends laughing together around a board-game table',
    accent: '#8b4cc7',
    examples: ['Catan', 'Chess', 'D&D'],
    spot: 'The Lantern café',
    spotMeta: '5 likely · Friday 19:00',
    moment: 'One more turn became three more hours',
    momentDetail: 'A new player joined, the table expanded, and nobody rushed home.',
    why: ['See when a table will form', 'Keep regular nights informal', 'Escalate only when needed'],
    integration: {
      name: 'RSVP.express',
      href: 'https://rsvp.express',
      copy: 'When the casual night becomes a larger event, collect firm RSVPs without starting over.',
    },
  },
  {
    id: 'outdoor',
    primarySlug: 'hiking',
    emoji: '🥾',
    selectorLabel: 'Outdoor adventures',
    title: 'Hiking, climbing & trail running',
    kicker: 'Flexible plans, shared trailheads',
    headline: 'Find the people who are up for it.',
    summary: 'Follow a trailhead or climbing spot, share a loose arrival window, and let the group come together without appointing an organiser.',
    heroImage: '/assets/photos/outdoor.jpg',
    heroAlt: 'A group of friends hiking together through a green forest',
    accent: '#507225',
    examples: ['Hiking', 'Climbing', 'Trail running'],
    spot: 'Ticknock trailhead',
    spotMeta: '9 likely · Sunday 08:45',
    moment: 'The Sunday everyone nearly slept through',
    momentDetail: 'Misty first kilometre, clear summit, coffee on the way home.',
    why: ['Use flexible time windows', 'Make lift needs visible', 'Discover active trailheads'],
    integration: {
      name: 'Spots',
      href: '/spots/',
      copy: 'Follow the trailheads, crags and parks your community returns to.',
    },
  },
  {
    id: 'cycling',
    primarySlug: 'cycling',
    emoji: '🚲',
    selectorLabel: 'Group rides',
    title: 'Road, gravel & mountain-bike rides',
    kicker: 'Same roads, more shared miles',
    headline: 'Make the next ride easy to join.',
    summary: 'Regular riders signal pace, place and timing. People join the ride that fits without asking the whole group to commit.',
    heroImage: '/assets/photos/cycling.jpg',
    heroAlt: 'A group of cyclists riding together on a scenic road at sunset',
    accent: '#d17718',
    examples: ['Road', 'Gravel', 'MTB'],
    spot: 'Phoenix Park gate',
    spotMeta: '11 likely · Sunday 07:30',
    moment: 'The long way home',
    momentDetail: 'A café stop, a surprise tailwind and two new regulars.',
    why: ['Signal pace and time', 'Keep regular rides discoverable', 'Share the starting spot'],
    integration: {
      name: 'Routes & memories',
      href: '/moments/',
      copy: 'Future ToGethered Moments can carry routes, photos and the story of the ride.',
    },
  },
];

export const activityPages = activities.map((activity) => ({
  params: { slug: activity.primarySlug },
  props: { activity },
}));
