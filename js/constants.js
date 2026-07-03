"use strict";

// ============================================================
//  CONSTANTS & DEFINITIONS
// ============================================================
const FLOOR_THICKNESS = 26;
const WALL_THICKNESS = 12;

// ============================================================
//  ECONOMY
// ============================================================
// New games start with enough to cover survival basics (bed, charger,
// chair ≈ 20🪙) plus one starter skill item (desk 60 + 12 to place).
const STARTING_COINS = 150;
// One-time bailout for old/broke saves so nobody is soft-locked
const STARTER_GRANT = 120;
// Safety net: if you're broke and nobody has a job, a small grant trickles in
const HARDSHIP_THRESHOLD = 5;   // coins
const HARDSHIP_AMOUNT = 10;
const HARDSHIP_INTERVAL = 12;   // seconds

// Costs form a progression ladder:
//   Tier 0 — survival (free unlock, cheap to place): bed, chair, table, charger, decor
//   Tier 1 — career starters (~60-90): desk, bookshelf, radio → first jobs
//   Tier 2 — comfort & better careers (~120-200): computer, painting, sofa, fridge, TV, arcade
//   Tier 3 — luxury (400+): shower, clock, fast charger
const ITEMS = {
  bed:        { name: 'Bed',         w: 90,  h: 36, reaction: 'sleep',  label: 'sleeping',   color: '#5e60ce',   cat: 'Bedroom',  cost: 0,    placeCost: 5 },
  chair:      { name: 'Chair',       w: 46,  h: 50, reaction: 'sit',    label: 'sitting',    color: '#8d99ae',   cat: 'Living',   cost: 0,    placeCost: 3 },
  table:      { name: 'Table',       w: 80,  h: 44, reaction: 'none',   label: '',           color: '#6c757d',   cat: 'Living',   cost: 0,    placeCost: 8 },
  tv:         { name: 'TV',          w: 70,  h: 52, reaction: 'watch',  label: 'watching',   color: '#212529',   cat: 'Living',   cost: 120,  placeCost: 15, onStand: true },
  plant:      { name: 'Plant',       w: 36,  h: 50, reaction: 'none',   label: '',           color: '#2d6a4f',   cat: 'Decor',    cost: 0,    placeCost: 5 },
  lamp:       { name: 'Lamp',        w: 30,  h: 60, reaction: 'none',   label: '',           color: '#f4a261',   cat: 'Decor',    cost: 0,    placeCost: 5 },
  fridge:     { name: 'Fridge',      w: 54,  h: 80, reaction: 'eat',    label: 'recharging', color: '#dee2e6',   cat: 'Kitchen',  cost: 120,  placeCost: 20 },
  charger:    { name: 'Charger',     w: 44,  h: 20, reaction: 'charge', label: 'charging',   color: '#e63946',   cat: 'Utility',  cost: 0,    placeCost: 10, chargeRate: 25 },
  sofa:       { name: 'Sofa',        w: 100, h: 40, reaction: 'relax',  label: 'relaxing',   color: '#3a86ff',   cat: 'Living',   cost: 130,  placeCost: 15, capacity: 2, seats: [-28, 28] },
  desk:       { name: 'Desk',        w: 86,  h: 50, reaction: 'work',   label: 'working',    color: '#6c757d',   cat: 'Office',   cost: 60,   placeCost: 12 },
  computer:   { name: 'Computer',    w: 60,  h: 44, reaction: 'work',   label: 'computing',  color: '#222',      cat: 'Office',   cost: 160,  placeCost: 15, onTable: true },
  tvstand:    { name: 'TV Stand',    w: 80,  h: 38, reaction: 'none',   label: '',           color: '#4a4a6e',   cat: 'Living',   cost: 70,   placeCost: 12 },
  bookshelf:  { name: 'Bookshelf',   w: 64,  h: 78, reaction: 'read',   label: 'reading',    color: '#7b4a2b',   cat: 'Office',   cost: 80,   placeCost: 15 },
  rug:        { name: 'Rug',         w: 120, h: 14, reaction: 'none',   label: '',           color: '#9d4edd',   cat: 'Decor',    cost: 0,    placeCost: 8 },
  arcade:     { name: 'Arcade',      w: 56,  h: 70, reaction: 'play',   label: 'playing',    color: '#ff006e',   cat: 'Fun',      cost: 200,  placeCost: 25 },
  radio:      { name: 'Radio',       w: 44,  h: 30, reaction: 'dance',  label: 'dancing',    color: '#fb5607',   cat: 'Fun',      cost: 90,   placeCost: 12, onTable: true },
  painting:   { name: 'Painting',    w: 54,  h: 44, reaction: 'admire', label: 'admiring',   color: '#06d6a0',   cat: 'Wall',     cost: 150,  placeCost: 20, wall: true },
  shower:     { name: 'Shower',      w: 50,  h: 76, reaction: 'wash',   label: 'washing',    color: '#90e0ef',   cat: 'Utility',  cost: 400,  placeCost: 35 },
  clock:      { name: 'Clock',       w: 34,  h: 34, reaction: 'none',   label: '',           color: '#ffd60a',   cat: 'Wall',     cost: 400,  placeCost: 20, wall: true },
  plant2:     { name: 'Table Plant', w: 36,  h: 40, reaction: 'none',   label: '',           color: '#2d6a4f',   cat: 'Decor',    cost: 0,    placeCost: 5, onTable: true },
  lamp2:      { name: 'Sconce',      w: 28,  h: 44, reaction: 'none',   label: '',           color: '#f4a261',   cat: 'Decor',    cost: 0,    placeCost: 5, onTable: true },
  fastcharger:{ name: 'Fast Charger',w: 44,  h: 20, reaction: 'charge', label: 'fast-charging', color: '#ffd60a', cat: 'Utility',  cost: 1000, placeCost: 50, chargeRate: 60 },
};

// reaction -> need mapping: which need each reaction refills
const REACTION_NEED = {
  charge: 'energy', eat: 'energy',
  sleep: 'rest', relax: 'rest',
  watch: 'fun', play: 'fun', dance: 'fun',
  work: 'fun', read: 'fun', admire: 'fun', wash: 'fun', sit: 'rest',
};

// need -> emoji for need bubbles
const NEED_EMOJI = { energy: '🔋', fun: '🎮', rest: '😴' };

// reaction -> label map for status display
const REACTION_LABEL = {};
for (const [k, d] of Object.entries(ITEMS)) if (d.reaction !== 'none') REACTION_LABEL[d.reaction] = d.label;

const ROBOT_COLORS = ['#00d2ff', '#ff6b6b', '#51cf66', '#ffd43b', '#f72585', '#7209b7', '#4cc9f0', '#f77f00'];
const ROBOT_NAMES = ['Bolt', 'Spark', 'Gears', 'Pixel', 'Nova', 'Zip', 'Echo', 'Rivet'];

// ============================================================
//  SKILLS & CAREERS
// ============================================================
const SKILLS = {
  tech:   { name: 'Tech',   icon: '🔧', color: '#00d2ff' },
  smarts: { name: 'Smarts', icon: '📚', color: '#51cf66' },
  vibes:  { name: 'Vibes',  icon: '🎨', color: '#f72585' },
};

// which furniture trains which skill (bots learn while using them)
const ITEM_SKILL = {
  desk: 'tech', computer: 'tech',
  bookshelf: 'smarts',
  radio: 'vibes', arcade: 'vibes', painting: 'vibes', tv: 'vibes',
};

// XP needed to reach each level (level = # of thresholds passed)
const SKILL_LEVEL_XP = [12, 35, 70, 125, 200, 300];
const MAX_SKILL_LEVEL = SKILL_LEVEL_XP.length;

function skillLevel(xp) {
  let lvl = 0;
  for (const t of SKILL_LEVEL_XP) { if (xp >= t) lvl++; else break; }
  return lvl;
}
// progress 0..1 towards next level
function skillProgress(xp) {
  const lvl = skillLevel(xp);
  if (lvl >= MAX_SKILL_LEVEL) return 1;
  const lo = lvl === 0 ? 0 : SKILL_LEVEL_XP[lvl - 1];
  const hi = SKILL_LEVEL_XP[lvl];
  return (xp - lo) / (hi - lo);
}

// Jobs unlock at a skill level and need a workplace item in the house.
// Bots auto-apply for the best job they qualify for.
const JOBS = [
  { id: 'intern',    name: 'Office Intern', icon: '🗂️', skill: 'tech',   level: 1, workplace: 'desk',      wage: 10 },
  { id: 'coder',     name: 'Programmer',    icon: '💻', skill: 'tech',   level: 3, workplace: 'computer',  wage: 26 },
  { id: 'aieng',     name: 'AI Engineer',   icon: '🤖', skill: 'tech',   level: 5, workplace: 'computer',  wage: 55 },
  { id: 'librarian', name: 'Librarian',     icon: '📖', skill: 'smarts', level: 2, workplace: 'bookshelf', wage: 16 },
  { id: 'author',    name: 'Author',        icon: '✍️', skill: 'smarts', level: 4, workplace: 'bookshelf', wage: 34 },
  { id: 'professor', name: 'Professor',     icon: '🎓', skill: 'smarts', level: 6, workplace: 'bookshelf', wage: 62 },
  { id: 'dj',        name: 'DJ',            icon: '🎧', skill: 'vibes',  level: 2, workplace: 'radio',     wage: 16 },
  { id: 'artist',    name: 'Artist',        icon: '🎨', skill: 'vibes',  level: 4, workplace: 'painting',  wage: 34 },
  { id: 'progamer',  name: 'Pro Gamer',     icon: '🕹️', skill: 'vibes',  level: 6, workplace: 'arcade',    wage: 62 },
];

// House levels from lifetime earnings — each level up pays a bonus.
const HOUSE_LEVEL_XP = [40, 120, 300, 650, 1200, 2200, 4000, 7000, 12000, 20000];
function houseLevelFor(totalEarned) {
  let lvl = 0;
  for (const t of HOUSE_LEVEL_XP) { if (totalEarned >= t) lvl++; else break; }
  return lvl;
}
function houseLevelProgress(totalEarned) {
  const lvl = houseLevelFor(totalEarned);
  if (lvl >= HOUSE_LEVEL_XP.length) return 1;
  const lo = lvl === 0 ? 0 : HOUSE_LEVEL_XP[lvl - 1];
  const hi = HOUSE_LEVEL_XP[lvl];
  return (totalEarned - lo) / (hi - lo);
}
