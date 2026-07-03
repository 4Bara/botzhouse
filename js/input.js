"use strict";

// ============================================================
//  INPUT
// ============================================================
function getMouse(e) {
  const r = canvas.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}

// Compute where an item of `type` would be placed at mouse `m`.
// Returns { x, floor, wallY, valid } or { valid: false }.
function computePlacement(type, m) {
  const def = ITEMS[type];
  const isWall = !!def.wall;
  const onTable = !!def.onTable;
  const onStand = !!def.onStand;
  const floor = house.floorAtY(m.y);
  const surfY = house.floors[floor].floorY;
  const ceilY = house.floors[floor].ceilingY;
  const b = house.boundsX(def.w, floor);
  if (m.x <= b.min || m.x >= b.max) return { valid: false };
  if (isWall) {
    if (m.y < ceilY || m.y > surfY) return { valid: false };
    const wallH = surfY - ceilY;
    const wallY = -(wallH * 0.38);
    return { x: m.x, floor, wallY, valid: true };
  } else if (onTable) {
    const table = findTableAt(m.x, floor);
    if (!table) return { valid: false };
    const tableDef = ITEMS[table.type];
    const onTableY = surfY - tableDef.h;
    return { x: m.x, floor, wallY: -(surfY - onTableY), valid: true, on: table };
  } else if (onStand) {
    const stand = findTableAt(m.x, floor);
    if (stand) {
      const standDef = ITEMS[stand.type];
      const onStandY = surfY - standDef.h;
      return { x: m.x, floor, wallY: -(surfY - onStandY), valid: true, on: stand };
    }
    if (m.y <= ceilY || m.y >= surfY + 6) return { valid: false };
    return { x: m.x, floor, wallY: 0, valid: true };
  } else {
    if (m.y <= ceilY || m.y >= surfY + 6) return { valid: false };
    return { x: m.x, floor, wallY: 0, valid: true };
  }
}

canvas.addEventListener('mousedown', (e) => {
  if (e.button === 2) return;
  const m = getMouse(e);

  // drag robot (search both floors)
  for (const r of state.robots) {
    if (Math.abs(m.x - r.x) < 16 && m.y > r.topY - 6 && m.y < r.y + 6) {
      state.draggingRobot = r;
      if (r.target) { releaseSlot(r.target, r.id); r.target = null; }
      r.pendingTarget = null;
      r.workIntent = false;
      r.falling = false;
      r.vy = 0;
      if (r.state !== 'broken') r.state = 'idle';
      return;
    }
  }

  // If no furniture selected, try dragging an existing item
  if (!state.selected) {
    const it = findItemAt(m.x, m.y);
    if (it) {
      // If a robot is using it, release the robot
      kickOccupants(it);
      // Find items on top of it
      const children = findItemsOnTop(it);
      state.draggingItems = [it, ...children];
      state.dragOffset = m.x - it.x;
      return;
    }
  }

  // place item
  if (state.selected) {
    const def = ITEMS[state.selected];
    const placeCost = def.placeCost || 0;
    const p = computePlacement(state.selected, m);
    if (p.valid) {
      if (state.coins < placeCost) {
        sound.error();
        flashCoins();
        return;
      }
      state.items.push({ id: state.nextId++, type: state.selected, x: p.x, floor: p.floor, wallY: p.wallY });
      state.coins -= placeCost;
      sound.place();
      updateCoinDisplay();
      buildItemList();
      refreshJobsPanel();
      // New workplace in the house? Bots may now qualify for a job there.
      state.robots.forEach(r => r.pickJob());
    } else {
      sound.error();
    }
    return;
  }

  if (e.shiftKey) {
    const it = findItemAt(m.x, m.y);
    if (it) removeItem(it);
  }
});

canvas.addEventListener('mousemove', (e) => {
  const m = getMouse(e);
  state._lastMouse = m;
  if (state.draggingRobot) {
    const r = state.draggingRobot;
    const floor = house.floorAtY(m.y);
    r.floor = floor;
    // Hold the robot at the cursor — it will drop with gravity on release
    r.x = Math.max(house.x + 20, Math.min(house.x + house.w - 20, m.x));
    r.y = Math.max(house.y + WALL_THICKNESS + r.h, Math.min(house.floors[floor].floorY, m.y));
    return;
  }

  if (state.draggingItems) {
    const parent = state.draggingItems[0];
    const def = ITEMS[parent.type];
    // Floor items (and their stacks) can be carried to the other floor
    const newFloor = house.floorAtY(m.y);
    if (newFloor !== parent.floor && !def.onTable) {
      for (const it of state.draggingItems) it.floor = newFloor;
    }
    const b = house.boundsX(def.w, parent.floor);
    const newX = Math.max(b.min, Math.min(b.max, m.x - state.dragOffset));
    const dx = newX - parent.x;
    for (const it of state.draggingItems) it.x += dx;
    return;
  }

  const it = state.selected ? null : findItemAt(m.x, m.y);
  state.hoverItem = it;

  // Update placement preview when in add mode
  if (state.selected) {
    const p = computePlacement(state.selected, m);
    const placeCost = ITEMS[state.selected].placeCost || 0;
    state.preview = p.valid
      ? { type: state.selected, x: p.x, floor: p.floor, wallY: p.wallY, valid: state.coins >= placeCost }
      : { type: state.selected, valid: false };
  } else {
    state.preview = null;
  }

  if (it) {
    const def = ITEMS[it.type];
    const occIds = occupantsOf(it);
    const occNames = occIds.map(id => state.robots.find(r => r.id === id)).filter(Boolean).map(r => r.name);
    const skill = ITEM_SKILL[it.type];
    tooltip.style.display = 'block';
    tooltip.style.left = (m.x + 14) + 'px';
    tooltip.style.top = (m.y - 10) + 'px';
    tooltip.innerHTML = `<b>${def.name}</b> <span style="color:#888">(F${it.floor+1})</span>` +
      (skill ? `<br><span style="color:${SKILLS[skill].color}">${SKILLS[skill].icon} trains ${SKILLS[skill].name}</span>` : '') +
      (occNames.length ? `<br>${occNames.join(', ')}: ${def.label}` : '');
  } else tooltip.style.display = 'none';
  canvas.style.cursor = state.selected ? 'crosshair' : (it ? 'grab' : 'default');
});

canvas.addEventListener('mouseleave', () => {
  state.preview = null;
  tooltip.style.display = 'none';
});

canvas.addEventListener('mouseup', (e) => {
  if (state.draggingRobot) {
    const r = state.draggingRobot;
    const m = getMouse(e);
    // If broken, check if dropped on a charger to repair
    if (r.state === 'broken') {
      const charger = findItemAt(m.x, m.y);
      if (charger && (charger.type === 'charger' || charger.type === 'fastcharger') && hasFreeSlot(charger)) {
        r.floor = charger.floor;
        r.x = charger.x;
        r.y = house.floors[charger.floor].floorY;
        r.falling = false;
        r.repair();
        r.target = charger;
        r._seatSlot = claimSlot(charger, r.id);
        toast(`🔧 ${r.name} is being repaired`);
      } else {
        // stays broken — drop with gravity
        r.falling = true;
        r.vy = 0;
      }
    } else {
      // Drop with gravity to the floor below
      r.falling = true;
      r.vy = 0;
      r.thinkTimer = 1;
    }
    state.draggingRobot = null;
  }

  if (state.draggingItems) {
    state.draggingItems = null;
    refreshJobsPanel();
  }
});

canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  const m = getMouse(e);
  const it = findItemAt(m.x, m.y);
  if (it) removeItem(it);
});

// ESC cancels placement mode
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') clearSelection();
});

// ============================================================
//  SIDEBAR BUTTONS
// ============================================================
document.getElementById('clear-btn').addEventListener('click', () => {
  state.items.forEach(it => it._occupied = null);
  state.items = [];
  state.robots.forEach(r => { r.target = null; r.pendingTarget = null; r._seatSlot = null; r.state = 'idle'; r.thinkTimer = 1; });
  refreshJobsPanel();
  saveState();
});

document.getElementById('add-robot-btn').addEventListener('click', () => {
  if (state.robots.length >= ROBOT_COLORS.length) { toast('🤖 The house is full!'); return; }
  if (state.coins < 15) { sound.error(); flashCoins(); return; }
  state.coins -= 15;
  const i = state.robots.length;
  const floor = Math.floor(Math.random() * 2);
  const r = new Robot(i, floor);
  r.x = house.x + 60 + Math.random() * (house.w - 120);
  state.robots.push(r);
  toast(`🤖 ${r.name} moved in!`);
  sound.hired();
  updateRobotCount();
  updateCoinDisplay();
  refreshJobsPanel();
});

document.getElementById('remove-robot-btn').addEventListener('click', () => {
  if (state.robots.length <= 1) return;
  const r = state.robots.pop();
  if (r && r.target) releaseSlot(r.target, r.id);
  if (r) toast(`👋 ${r.name} moved out`);
  updateRobotCount();
  refreshJobsPanel();
});

document.getElementById('mute-btn').addEventListener('click', (e) => {
  sound.muted = !sound.muted;
  e.target.textContent = sound.muted ? '🔇 Sound off' : '🔊 Sound on';
  saveState();
});
