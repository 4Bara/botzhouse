"use strict";

// ============================================================
//  MAIN LOOP
// ============================================================
let last = performance.now();
let statusTimer = 0;
let coinUIRefresh = 0;
let saveTimer = 0;

function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.time += dt;

  for (const r of state.robots) if (r !== state.draggingRobot) r.update(dt);

  // Passive income: happy robots (>50% all needs) trickle coins
  for (const r of state.robots) {
    if (r.state === 'broken') continue;
    if (r.battery > 50 && r.fun > 50 && r.rest > 50) {
      r.coinAcc += dt;
      if (r.coinAcc >= 5) {
        r.coinAcc -= 5;
        earnCoins(1, r.x, r.y - r.h - 20);
      }
    }
  }

  // Hardship safety net: broke + nobody employed -> small welfare grants
  if (state.coins < HARDSHIP_THRESHOLD && !state.robots.some(r => r.job)) {
    state.hardshipTimer += dt;
    if (state.hardshipTimer >= HARDSHIP_INTERVAL) {
      state.hardshipTimer = 0;
      state.coins += HARDSHIP_AMOUNT;
      toast(`🆘 Hardship grant: +${HARDSHIP_AMOUNT}🪙 — get a bot a job to earn real wages!`);
      coinUIRefresh = 0.1;
    }
  } else {
    state.hardshipTimer = 0;
  }

  // Celebration: all robots happy (>60%)
  const allHappy = state.robots.length > 0 && state.robots.every(r => r.happiness > 60 && r.state !== 'broken');
  if (allHappy && state.time - state.lastCelebrate > 30) {
    triggerCelebration();
    state.lastCelebrate = state.time;
  }

  drawHouse();
  for (const it of state.items) drawItem(it);
  for (const r of state.robots) r.draw();
  drawPreview();
  drawParticles(dt);

  // Celebration banner
  if (state.celebrateTimer > 0) {
    state.celebrateTimer -= dt;
    const el = document.getElementById('celebration');
    el.style.display = 'block';
    el.textContent = state.celebrateText;
    if (state.celebrateTimer <= 0) el.style.display = 'none';
  }

  statusTimer += dt;
  if (statusTimer > 0.3) { statusTimer = 0; updateStatus(); }

  // Refresh coin display + shop when coins change
  if (coinUIRefresh > 0) {
    coinUIRefresh -= dt;
    if (coinUIRefresh <= 0) { updateCoinDisplay(); buildItemList(); }
  }

  // Auto-save
  saveTimer += dt;
  if (saveTimer > 2 && !state.draggingItems && !state.draggingRobot) {
    saveTimer = 0;
    saveState();
  }

  requestAnimationFrame(loop);
}

// ============================================================
//  INIT
// ============================================================
function defaultFurniture() {
  const f0 = 0, f1 = 1;
  const sx = house.x;
  // Only place items that are unlocked by default
  state.items.push({ id: state.nextId++, type: 'bed',     x: sx + 200, floor: f1 });
  state.items.push({ id: state.nextId++, type: 'lamp',    x: sx + 420, floor: f1 });
  state.items.push({ id: state.nextId++, type: 'chair',   x: sx + 520, floor: f1 });

  state.items.push({ id: state.nextId++, type: 'charger', x: sx + 180, floor: f0 });
  state.items.push({ id: state.nextId++, type: 'table',   x: sx + 300, floor: f0 });
  state.items.push({ id: state.nextId++, type: 'plant2',  x: sx + 300, floor: f0, wallY: -44 });
  state.items.push({ id: state.nextId++, type: 'plant',   x: sx + 400, floor: f0 });
  state.items.push({ id: state.nextId++, type: 'rug',     x: sx + 500, floor: f0 });
  state.items.push({ id: state.nextId++, type: 'chair',   x: sx + 600, floor: f0 });
}

function init() {
  resize();

  const saved = loadState();
  if (saved) {
    applySavedState(saved);
  } else {
    state.robots.push(new Robot(0, 0));
    defaultFurniture();
    state.grantGiven = true; // fresh games already start with a full budget
    setTimeout(() => toast(`👋 Welcome! You have 🪙${STARTING_COINS} — buy a Desk so your bot can start a career.`), 800);
  }
  buildItemList();
  refreshJobsPanel();
  updateRobotCount();
  updateCoinDisplay();
  updateHouseLevelDisplay();
  document.getElementById('mute-btn').textContent = sound.muted ? '🔇 Sound off' : '🔊 Sound on';

  requestAnimationFrame(loop);
}

window.addEventListener('beforeunload', saveState);

init();
