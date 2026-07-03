"use strict";

// ============================================================
//  SOUND (tiny WebAudio synth, no assets)
// ============================================================
const sound = (() => {
  let ac = null;
  let muted = false;
  function tone(freq, dur = 0.08, type = 'square', vol = 0.035, delay = 0) {
    if (muted) return;
    try {
      if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state === 'suspended') ac.resume();
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type; o.frequency.value = freq;
      o.connect(g); g.connect(ac.destination);
      const s = ac.currentTime + delay;
      g.gain.setValueAtTime(vol, s);
      g.gain.exponentialRampToValueAtTime(0.001, s + dur);
      o.start(s); o.stop(s + dur + 0.02);
    } catch (e) { /* audio unavailable */ }
  }
  return {
    coin()    { tone(880, .07); tone(1320, .09, 'square', .03, .06); },
    levelup() { tone(523, .09); tone(659, .09, 'square', .035, .08); tone(784, .14, 'square', .035, .16); },
    hired()   { tone(392, .1, 'triangle', .05); tone(523, .12, 'triangle', .05, .1); },
    unlock()  { tone(660, .08); tone(990, .1, 'square', .03, .07); },
    place()   { tone(300, .05, 'triangle', .05); },
    error()   { tone(150, .12, 'sawtooth', .03); },
    get muted() { return muted; },
    set muted(v) { muted = v; },
  };
})();

// ============================================================
//  TOASTS
// ============================================================
function toast(msg) {
  const wrap = document.getElementById('toasts');
  if (!wrap) return;
  while (wrap.children.length >= 4) wrap.removeChild(wrap.firstChild);
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  wrap.appendChild(el);
  setTimeout(() => el.classList.add('fade'), 3400);
  setTimeout(() => el.remove(), 4000);
}

// ============================================================
//  COINS & HOUSE LEVEL
// ============================================================
function updateCoinDisplay() {
  document.getElementById('coin-count').textContent = state.coins;
}

// Central place for all income: pays coins, tracks lifetime earnings, levels the house up.
function earnCoins(amount, x, y) {
  state.coins += amount;
  state.totalEarned += amount;
  if (x !== undefined) state.coinPops.push({ x, y, life: 1.6, text: `+${amount}🪙` });
  if (amount > 1) sound.coin();
  coinUIRefresh = 0.3;
  checkHouseLevel();
  updateHouseLevelDisplay();
}

function checkHouseLevel() {
  const lvl = houseLevelFor(state.totalEarned);
  if (lvl > state.houseLevel) {
    state.houseLevel = lvl;
    const bonus = lvl * 15;
    state.coins += bonus;
    triggerCelebration(`🏠 House Level ${lvl}! Bonus +${bonus}🪙`);
    sound.levelup();
  }
}

function updateHouseLevelDisplay() {
  const lvlEl = document.getElementById('house-level');
  const barEl = document.getElementById('house-level-bar');
  if (!lvlEl) return;
  lvlEl.textContent = `🏠 Lv ${state.houseLevel}`;
  barEl.style.width = (houseLevelProgress(state.totalEarned) * 100) + '%';
}

function triggerCelebration(text) {
  state.celebrateTimer = 3;
  state.celebrateText = text || '🎉 All robots are happy! 🎉';
  spawnConfetti();
}

// ============================================================
//  SIDEBAR — SHOP
// ============================================================
const ITEM_CATEGORIES = ['Bedroom', 'Living', 'Kitchen', 'Office', 'Fun', 'Decor', 'Wall', 'Utility'];

function buildItemList() {
  const list = document.getElementById('item-list');
  list.innerHTML = '';
  const collapsedCats = loadCollapsed();
  for (const cat of ITEM_CATEGORIES) {
    const entries = Object.entries(ITEMS).filter(([, def]) => def.cat === cat);
    if (!entries.length) continue;

    const group = document.createElement('div');
    group.className = 'item-group';
    group.dataset.cat = cat;
    if (collapsedCats.includes(cat)) group.classList.add('collapsed');

    const hdr = document.createElement('div');
    hdr.className = 'item-group-header';
    hdr.innerHTML = `<span class="arrow">▼</span> ${cat}`;
    const body = document.createElement('div');
    body.className = 'item-group-body';

    hdr.addEventListener('click', () => {
      group.classList.toggle('collapsed');
      saveCollapsed();
    });

    group.appendChild(hdr);
    group.appendChild(body);

    for (const [key, def] of entries) {
      const locked = !state.unlocked.includes(key);
      const placeCost = def.placeCost || 0;
      const btn = document.createElement('div');
      btn.className = 'item-btn';
      if (locked) {
        btn.classList.add('locked');
        if (state.coins >= def.cost) btn.classList.add('afford');
      }
      // Dim if unlocked but can't afford to place
      if (!locked && placeCost > 0 && state.coins < placeCost) {
        btn.style.opacity = '.55';
      }
      btn.dataset.type = key;
      btn.innerHTML = `<canvas width="40" height="40"></canvas><span>${def.name}</span>` +
        (locked ? `<span class="lock-overlay">🔒 ${def.cost}</span>`
                : (placeCost > 0 ? `<span class="lock-overlay" style="color:#ffd60a;">🪙 ${placeCost}</span>` : ''));
      body.appendChild(btn);
      const mc = btn.querySelector('canvas');
      drawMiniItem(mc.getContext('2d'), key, 40, 40);
      btn.addEventListener('click', () => {
        if (locked) {
          // Try to buy
          if (state.coins >= def.cost) {
            state.coins -= def.cost;
            state.unlocked.push(key);
            sound.unlock();
            toast(`🔓 ${def.name} unlocked!`);
            updateCoinDisplay();
            buildItemList();
          } else {
            sound.error();
            flashCoins();
          }
          return;
        }
        // Can't select if can't afford to place
        if (placeCost > 0 && state.coins < placeCost) { sound.error(); flashCoins(); return; }
        if (state.selected === key) { clearSelection(); }
        else {
          state.selected = key;
          document.querySelectorAll('.item-btn').forEach(b => b.classList.remove('selected'));
          btn.classList.add('selected');
        }
      });
    }
    list.appendChild(group);
  }
}

function clearSelection() {
  state.selected = null;
  state.preview = null;
  document.querySelectorAll('.item-btn').forEach(b => b.classList.remove('selected'));
}

function flashCoins() {
  const cd = document.getElementById('coin-display');
  cd.style.borderColor = '#ff6b6b'; cd.style.color = '#ff6b6b';
  setTimeout(() => { cd.style.borderColor = ''; cd.style.color = ''; }, 400);
}

// ============================================================
//  SIDEBAR — CAREERS
// ============================================================
function refreshJobsPanel() {
  const list = document.getElementById('job-list');
  if (!list) return;
  list.innerHTML = '';
  for (const job of JOBS) {
    const skill = SKILLS[job.skill];
    const holders = state.robots.filter(r => r.job === job);
    const hasWorkplace = state.items.some(it => it.type === job.workplace);
    const qualified = state.robots.some(r => skillLevel(r.skills[job.skill]) >= job.level);

    const row = document.createElement('div');
    row.className = 'job-row';
    if (holders.length) row.classList.add('held');
    else if (!hasWorkplace || !qualified) row.classList.add('unavailable');

    row.innerHTML =
      `<span class="job-name">${job.icon} ${job.name}</span>` +
      `<span class="job-req">${skill.icon}Lv${job.level} · 🪙${job.wage}</span>` +
      (holders.length
        ? `<div class="job-holders">${holders.map(r => `<span style="color:${r.color}">● ${r.name}</span>`).join(' ')}</div>`
        : (!hasWorkplace ? `<div class="job-holders">needs a ${ITEMS[job.workplace].name}</div>` : ''));
    list.appendChild(row);
  }
}

// ============================================================
//  STATUS CARDS
// ============================================================
function updateStatus() {
  let html = '';
  for (const r of state.robots) {
    const moodIcon = r.state === 'broken' ? '💀' : r.mood === 'happy' ? '😄' : r.mood === 'sad' ? '😢' : '😐';
    const stateLabel = (r.state === 'idle') ? 'idle' :
                       (r.state === 'walking') ? 'walking' :
                       (r.state === 'climbing') ? 'climbing' :
                       (r.state === 'broken') ? '⚠ BROKEN' :
                       (r.state === 'job') ? `on shift ${r.job ? r.job.icon : ''}` :
                       ((r.target && ITEMS[r.target.type].label) || REACTION_LABEL[r.state] || r.state);
    const stateColor = r.state === 'broken' ? '#e63946' : r.state === 'job' ? '#ffd60a' : '#aaa';
    const bar = (label, val, color) =>
      `<div style="font-size:9px;color:#888;margin-top:2px;">${label}</div>` +
      `<div class="bar"><div style="width:${val|0}%;background:${val<25?'#e63946':color}"></div></div>`;
    const skillChips = Object.entries(SKILLS).map(([k, s]) => {
      const lvl = skillLevel(r.skills[k]);
      const pct = skillProgress(r.skills[k]) * 100;
      return `<span class="skill-chip" title="${s.name}">
        ${s.icon}${lvl}<span class="skill-mini"><span style="width:${pct|0}%;background:${s.color}"></span></span>
      </span>`;
    }).join('');
    html += `<div class="robot-card">
      <div class="name">${moodIcon} ${r.name} <span style="font-size:9px;color:#666;float:right">F${r.floor+1}</span></div>
      <div class="state" style="color:${stateColor}">${stateLabel}</div>
      <div class="job-line">${r.job ? `${r.job.icon} ${r.job.name}` : '— unemployed —'}</div>
      <div class="skills-line">${skillChips}</div>
      ${bar('🔋 Energy', r.battery, '#00d2ff')}
      ${bar('🎮 Fun', r.fun, '#51cf66')}
      ${bar('😴 Rest', r.rest, '#f72585')}
    </div>`;
  }
  statusEl.innerHTML = html;
}

function updateRobotCount() {
  document.getElementById('robot-count').textContent =
    `${state.robots.length} robot${state.robots.length !== 1 ? 's' : ''}`;
}
