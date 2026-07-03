"use strict";

// ============================================================
//  CANVAS SETUP
// ============================================================
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const tooltip = document.getElementById('tooltip');
const statusEl = document.getElementById('status');

let W = 0, H = 0;
function resize() {
  const r = canvas.getBoundingClientRect();
  canvas.width = r.width * devicePixelRatio;
  canvas.height = r.height * devicePixelRatio;
  ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
  W = r.width; H = r.height;
  house.layout();
}
window.addEventListener('resize', resize);

// ============================================================
//  GAME STATE
// ============================================================
const state = {
  items: [],
  robots: [],
  selected: null,
  draggingRobot: null,
  draggingItems: null, // array of items being dragged (parent + children)
  dragOffset: 0,
  hoverItem: null,
  nextId: 1,
  time: 0,
  coins: STARTING_COINS,
  totalEarned: 0,      // lifetime coins earned (drives house level)
  houseLevel: 0,
  grantGiven: false,   // one-time starter grant for old/broke saves
  hardshipTimer: 0,
  unlocked: ['bed','chair','charger','table','plant','lamp','rug','plant2','lamp2'],
  coinPops: [],   // {x, y, life, text}
  confetti: [],   // {x, y, vx, vy, life, color}
  celebrateTimer: 0,
  celebrateText: '',
  lastCelebrate: 0,
  preview: null,  // {type, x, floor, wallY, valid} ghost placement
  _lastMouse: null,
};

// ============================================================
//  HOUSE LAYOUT  (two stories)
// ============================================================
const house = {
  x: 60, y: 40, w: 0, h: 0,
  floors: [],         // [{floorY, ceilingY}]
  stairsX: 0,
  stairsW: 56,
  layout() {
    this.w = Math.max(560, W - 120);
    this.h = Math.max(440, H - 220); // leave room at bottom for status cards
    const topWallBottom = this.y + WALL_THICKNESS;
    const floor0Surface = this.y + this.h - FLOOR_THICKNESS;
    const storyH = (floor0Surface - topWallBottom - FLOOR_THICKNESS) / 2;
    const floor1Surface = topWallBottom + storyH;
    this.floors = [
      { floorY: floor0Surface, ceilingY: floor1Surface + FLOOR_THICKNESS },
      { floorY: floor1Surface, ceilingY: topWallBottom },
    ];
    this.stairsX = this.x + 70;
  },
  floorAtY(my) {
    const mid = this.floors[1].floorY + FLOOR_THICKNESS; // bottom of upper slab
    return my < mid ? 1 : 0;
  },
  boundsX(defW, floor) {
    return {
      min: this.x + WALL_THICKNESS + defW / 2,
      max: this.x + this.w - WALL_THICKNESS - defW / 2,
    };
  },
};

// ============================================================
//  ITEM QUERIES & OCCUPANCY
// ============================================================
// Compute the y offset for a wall-mounted item on a given floor
function realWallY(wallY, floor) {
  if (wallY !== 'wall') return wallY || 0;
  const fl = house.floors[floor];
  return -((fl.floorY - fl.ceilingY) * 0.38);
}

function findItemAt(mx, my) {
  const floor = house.floorAtY(my);
  const surfY = house.floors[floor].floorY;
  for (let i = state.items.length - 1; i >= 0; i--) {
    const it = state.items[i];
    if (it.floor !== floor) continue;
    const def = ITEMS[it.type];
    const wy = realWallY(it.wallY, floor);
    const baseY = (def.wall || def.onTable || def.onStand) ? surfY + wy : surfY;
    if (mx > it.x - def.w/2 && mx < it.x + def.w/2 &&
        my > baseY - def.h && my < baseY + 6) return it;
  }
  return null;
}

function findTableAt(mx, floor) {
  for (const it of state.items) {
    if (it.floor !== floor) continue;
    if (!['table','desk','tvstand'].includes(it.type)) continue;
    const def = ITEMS[it.type];
    if (mx > it.x - def.w/2 && mx < it.x + def.w/2) return it;
  }
  return null;
}

// ---- multi-occupancy helpers ----
// Items store occupants as it._occupied: single id (capacity 1) or array of ids.
function occupantsOf(item) {
  if (!item._occupied) return [];
  return Array.isArray(item._occupied) ? item._occupied : [item._occupied];
}
function occupantCount(item) { return occupantsOf(item).length; }
function isOccupiedBy(item, id) { return occupantsOf(item).includes(id); }
function hasFreeSlot(item) {
  const cap = ITEMS[item.type].capacity || 1;
  return occupantCount(item) < cap;
}
function claimSlot(item, id) {
  const cap = ITEMS[item.type].capacity || 1;
  const occ = occupantsOf(item);
  if (occ.includes(id)) return occ.indexOf(id);
  if (occ.length >= cap) return -1;
  occ.push(id);
  item._occupied = cap === 1 ? occ[0] : occ;
  return occ.length - 1;
}
function releaseSlot(item, id) {
  const cap = ITEMS[item.type].capacity || 1;
  if (cap === 1) {
    if (item._occupied === id) item._occupied = null;
    return;
  }
  if (Array.isArray(item._occupied)) {
    item._occupied = item._occupied.filter(x => x !== id);
    if (item._occupied.length === 0) item._occupied = null;
  }
}
function seatXFor(item, slot) {
  const def = ITEMS[item.type];
  const seats = def.seats;
  if (seats && slot < seats.length) return item.x + seats[slot];
  return item.x;
}

// Find all items sitting on top of a given item (recursively)
function findItemsOnTop(parent) {
  const result = [];
  const surfY = house.floors[parent.floor].floorY;
  const pBaseY = surfY + realWallY(parent.wallY, parent.floor); // bottom of parent
  const pTopY = pBaseY - ITEMS[parent.type].h;                  // top of parent

  for (const it of state.items) {
    if (it === parent || it.floor !== parent.floor) continue;
    const def = ITEMS[it.type];
    if (!def.onTable && !def.onStand) continue;
    const itBaseY = surfY + realWallY(it.wallY, it.floor);
    // Is it sitting on top of the parent?
    if (Math.abs(itBaseY - pTopY) < 3 && Math.abs(it.x - parent.x) < ITEMS[parent.type].w / 2) {
      result.push(it);
      // Recursively find items on top of this child
      result.push(...findItemsOnTop(it));
    }
  }
  return result;
}

function kickOccupants(it) {
  for (const id of occupantsOf(it)) {
    const r = state.robots.find(r => r.id === id);
    if (r) { r.target = null; r._seatSlot = null; r.state = 'idle'; r.thinkTimer = 1; }
  }
  it._occupied = null;
}

function removeItem(it) {
  kickOccupants(it);
  state.robots.forEach(r => { if (r.pendingTarget === it) { r.pendingTarget = null; r.state = 'idle'; r.thinkTimer = 1; } });
  // Also remove items on top of it
  const children = findItemsOnTop(it);
  for (const child of children) kickOccupants(child);
  state.items = state.items.filter(x => x !== it && !children.includes(x));
  refreshJobsPanel();
}
