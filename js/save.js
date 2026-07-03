"use strict";

// ============================================================
//  PERSISTENCE (localStorage)
// ============================================================
const STORAGE_KEY = 'robot-house-save';
const COLLAPSE_KEY = 'robot-house-collapsed';

function saveState() {
  const data = {
    items: state.items.map(it => ({
      id: it.id, type: it.type, x: it.x, floor: it.floor,
      wallY: it.wallY || 0,
    })),
    robots: state.robots.map(r => ({
      id: r.id, floor: r.floor, x: r.x, battery: r.battery,
      fun: r.fun, rest: r.rest, facing: r.facing,
      skills: r.skills, job: r.job ? r.job.id : null,
      jobCooldown: Math.max(0, r.jobCooldown),
    })),
    nextId: state.nextId,
    coins: state.coins,
    totalEarned: state.totalEarned,
    houseLevel: state.houseLevel,
    grantGiven: state.grantGiven,
    unlocked: state.unlocked,
    muted: sound.muted,
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (e) { return null; }
}

function applySavedState(saved) {
  state.items = saved.items.map(it => ({ ...it, _occupied: null }));
  state.nextId = saved.nextId || (state.items.length + 1);
  state.coins = saved.coins || 0;
  // Older saves didn't track lifetime earnings — seed from current coins
  state.totalEarned = saved.totalEarned !== undefined ? saved.totalEarned : state.coins;
  state.houseLevel = saved.houseLevel !== undefined ? saved.houseLevel : houseLevelFor(state.totalEarned);
  state.unlocked = saved.unlocked || ['bed','chair','charger','table','plant','lamp','rug','plant2','lamp2'];
  sound.muted = !!saved.muted;
  for (const rd of saved.robots) {
    const r = new Robot(rd.id, rd.floor);
    r.x = rd.x;
    r.battery = rd.battery;
    r.fun = rd.fun || 50;
    r.rest = rd.rest || 50;
    r.facing = rd.facing || 1;
    r.skills = Object.assign({ tech: 0, smarts: 0, vibes: 0 }, rd.skills || {});
    r.job = rd.job ? (JOBS.find(j => j.id === rd.job) || null) : null;
    r.jobCooldown = rd.jobCooldown || 5;
    state.robots.push(r);
  }
  state.grantGiven = !!saved.grantGiven;
  // One-time starter grant: old saves (or broke ones with no working bot)
  // get a bailout so the career ladder is reachable.
  if (!state.grantGiven && state.coins < 50 && !state.robots.some(r => r.job)) {
    state.coins += STARTER_GRANT;
    state.grantGiven = true;
    setTimeout(() => {
      toast(`🎁 Starter grant: +${STARTER_GRANT}🪙 — buy a Desk so your bot can start a career!`);
      sound.coin();
    }, 900);
  }
}

function saveCollapsed() {
  const collapsed = [];
  document.querySelectorAll('.item-group').forEach(g => {
    if (g.classList.contains('collapsed')) collapsed.push(g.dataset.cat);
  });
  localStorage.setItem(COLLAPSE_KEY, JSON.stringify(collapsed));
}

function loadCollapsed() {
  try { return JSON.parse(localStorage.getItem(COLLAPSE_KEY)) || []; }
  catch (e) { return []; }
}
