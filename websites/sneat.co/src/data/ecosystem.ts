// Model for the animated "Sneat universe" hero on the home page (see
// src/components/EcosystemHero.astro). Sneat App is the central star; SIX
// product-family "planets" orbit it in a hexagon that mirrors the six outer
// nodes of the Sneat logo (red · orange · yellow · green · cyan · purple),
// each planet carrying its apps as "satellites" that revolve around it.
//
// Where a product already lives in products.ts we reuse its name/emoji/href
// (single source of truth) and add only the hero-only data: colour, orbital
// placement and satellites.
//
// Geometry convention: `angle` is in screen degrees (0 = east, 90 = south,
// 180 = west, 270 = north); `radius` is the distance from the star in viewBox
// units. Positions are computed in the component. Everything here is data — to
// add, remove or re-colour a body, edit this file only.

import { products } from "./products";

export interface Satellite {
  id: string;
  name: string;
  emoji: string;
  href: string;
  color: string;
  /** Orbit radius around the parent planet (viewBox units). */
  orbitR: number;
  /** Seconds per revolution — bigger = calmer. */
  period: number;
  /** Starting angle around the planet (deg), so moons don't line up. */
  phase: number;
}

export interface Planet {
  id: string;
  name: string;
  emoji: string;
  href: string;
  color: string;
  /** Placement around the star: screen degrees (0 = E, 90 = S, 180 = W, 270 = N). */
  angle: number;
  /** Distance from the star (viewBox units). */
  radius: number;
  /** Node radius override (viewBox units). */
  size?: number;
  satellites?: Satellite[];
}

/** The central star — the consumer super-app everything funnels into. */
export const STAR = {
  id: "sneat",
  name: "Sneat App",
  emoji: products.sneat.emoji,
  href: "https://sneat.app",
  description: "The personal super-app for everyday life",
};

// Six family planets on a hexagon, matching the Sneat logo's outer nodes:
//   top = red, upper-left = orange, lower-left = yellow,
//   bottom = green, lower-right = cyan, upper-right = purple.
const R = 188; // shared orbit radius (the hexagon)
const P = 20; // shared planet radius

export const planets: Planet[] = [
  {
    // TOP · red — events & social
    id: "events",
    ...products.eventius,
    color: "#e63946",
    angle: 270,
    radius: R,
    size: P,
    satellites: [
      { ...products.togethered, color: "#ff5538", orbitR: 43, period: 26, phase: 0 },
      { id: "gameboard", name: "GameBoard.live", emoji: "🎮", href: "https://gameboard.live", color: "#f1567f", orbitR: 43, period: 29, phase: 90 },
      { id: "rsvp", name: "RSVP.express", emoji: "✉️", href: "https://rsvp.express", color: "#ff8fab", orbitR: 43, period: 33, phase: 180 },
      { ...products.localius, color: "#ffb3c6", orbitR: 43, period: 37, phase: 270 },
    ],
  },
  {
    // UPPER-RIGHT · purple — the engineering platform + its apps
    id: "work",
    name: "Sneat.Work",
    emoji: "💼",
    href: "https://sneat.work",
    color: "#9b5de5",
    angle: 330,
    radius: R,
    size: P,
    satellites: [
      // Four satellites, so the phases are quartered (45/135/225/315) the way
      // the Open Source planet's four are — three at 0/120/240 would leave the
      // fourth doubled up on one of them.
      { id: "sneat-team", name: "Sneat.Team", emoji: "👥", href: "https://sneat.team", color: "#c084fc", orbitR: 40, period: 26, phase: 45 },
      { id: "datatug", name: "DataTug", emoji: "📊", href: "https://datatug.app", color: "#a78bfa", orbitR: 40, period: 31, phase: 135 },
      { id: "dashboardius", name: "Dashboardius", emoji: "📈", href: "https://dashboardius.com", color: "#b39ddb", orbitR: 40, period: 33, phase: 225 },
      { id: "issuenumber", name: "IssueNumber.one", emoji: "🔢", href: "https://issuenumber.one", color: "#e879f9", orbitR: 40, period: 36, phase: 315 },
    ],
  },
  {
    // LOWER-RIGHT · cyan — the open-source developer tools
    id: "opensource",
    name: "Open Source",
    emoji: "🐙",
    href: "/open-source/",
    color: "#4cc9f0",
    angle: 30,
    radius: R,
    size: P,
    satellites: [
      { id: "openvaultdb", name: "OpenVaultDB.com", emoji: "🔐", href: "https://openvaultdb.com", color: "#4361ee", orbitR: 42, period: 27, phase: 45 },
      { id: "ingitdb", name: "inGitDB.com", emoji: "🌿", href: "https://ingitdb.com", color: "#38bdf8", orbitR: 42, period: 31, phase: 135 },
      { id: "dalgo", name: "DALgo.io", emoji: "⚙️", href: "https://dalgo.io", color: "#22d3ee", orbitR: 42, period: 35, phase: 225 },
      { id: "specscore", name: "SpecsCore.md", emoji: "📐", href: "https://specscore.md", color: "#748ffc", orbitR: 42, period: 39, phase: 315 },
    ],
  },
  {
    // BOTTOM · green — the shared graph everything is built on
    id: "foundation",
    name: "Foundational",
    emoji: "🧱",
    href: "/products/",
    color: "#43aa8b",
    angle: 90,
    radius: R,
    size: P,
    satellites: [
      { ...products.calendarius, color: "#6ee7b7", orbitR: 40, period: 26, phase: 30 },
      { ...products.contactius, color: "#4cc9f0", orbitR: 40, period: 30, phase: 150 },
      { ...products.assetus, color: "#2dd4bf", orbitR: 40, period: 34, phase: 270 },
    ],
  },
  {
    // LOWER-LEFT · yellow — your belongings & records (completes the logo palette)
    id: "belongings",
    name: "Belongings",
    emoji: "📦",
    href: "/products/",
    color: "#f9c74f",
    angle: 150,
    radius: R,
    size: P,
    satellites: [
      { id: "motorius", name: "Motorius", emoji: "🚗", href: "https://motorius.app", color: "#fbbf24", orbitR: 42, period: 27, phase: 45 },
      { id: "yachtius", name: "Yachtius", emoji: "⛵", href: "https://yachtius.com", color: "#fcd34d", orbitR: 42, period: 31, phase: 135 },
      { ...products.documentus, color: "#e0a82e", orbitR: 42, period: 35, phase: 225 },
      { ...products.formius, color: "#f59e0b", orbitR: 42, period: 39, phase: 315 },
    ],
  },
  {
    // UPPER-LEFT · orange — where the graph earns
    id: "money",
    name: "Sneat.Money",
    emoji: "💰",
    href: "https://sneat.money",
    color: "#f3722c",
    angle: 210,
    radius: R,
    size: P,
    satellites: [
      { ...products.debtus, color: "#fb8c3a", orbitR: 42, period: 27, phase: 45 },
      { ...products.splitus, color: "#fdba74", orbitR: 42, period: 31, phase: 135 },
      { ...products.renewon, color: "#f9a03f", orbitR: 42, period: 35, phase: 225 },
      { ...products.taxcalc, color: "#f4a52a", orbitR: 42, period: 39, phase: 315 },
    ],
  },
];
