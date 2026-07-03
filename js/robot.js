"use strict";

// ============================================================
//  ROBOT
// ============================================================
class Robot {
  constructor(i, floor) {
    this.id = i;
    this.name = ROBOT_NAMES[i] || `Bot${i}`;
    this.color = ROBOT_COLORS[i % ROBOT_COLORS.length];
    this.floor = floor;
    this.x = house.x + 120 + i * 130;
    this.y = house.floors[floor].floorY;
    this.w = 24; this.h = 36;
    this.state = 'idle';
    this.stateTimer = 0;
    this.target = null;
    this.pendingTarget = null;
    this.targetX = null;
    this.battery = 60 + Math.random() * 40;  // energy need
    this.fun = 60 + Math.random() * 40;
    this.rest = 60 + Math.random() * 40;
    this.facing = 1;
    this.blink = 0;
    this.thinkTimer = 2 + Math.random() * 3;
    this.climbT = 0;
    this.climbFrom = 0;
    this.climbTo = 0;
    this.time = 0;
    this.coinAcc = 0; // coin accumulator
    // careers
    this.skills = { tech: 0, smarts: 0, vibes: 0 };
    this.job = null;
    this.jobCooldown = 8 + Math.random() * 8;
    this.workIntent = false;
    // physics
    this.falling = false;
    this.vy = 0;
    this.squash = 0;
  }

  get topY() { return this.y - this.h; }
  get floorY() { return house.floors[this.floor].floorY; }
  isSeated() { return ['sit','relax','work','charge','eat','job'].includes(this.state); }

  get happiness() { return (this.battery + this.fun + this.rest) / 3; }
  get mood() { return this.happiness > 60 ? 'happy' : this.happiness > 30 ? 'ok' : 'sad'; }
  get lowestNeed() {
    const needs = { energy: this.battery, fun: this.fun, rest: this.rest };
    let min = Infinity, name = null;
    for (const [k, v] of Object.entries(needs)) { if (v < min) { min = v; name = k; } }
    return { name, value: min };
  }

  update(dt) {
    this.time += dt;
    if (this.squash > 0) this.squash = Math.max(0, this.squash - dt * 1.4);

    // Falling physics — dropped from a drag
    if (this.falling) {
      this.vy += 1500 * dt;
      this.y += this.vy * dt;
      if (this.y >= this.floorY) {
        this.y = this.floorY;
        this.falling = false;
        this.squash = Math.min(0.35, this.vy / 2200);
        this.vy = 0;
        if (this.state !== 'broken') { this.state = 'idle'; this.thinkTimer = 0.6; }
      }
      return;
    }

    this.blink -= dt;
    if (this.blink <= 0) this.blink = 1.5 + Math.random() * 3;
    this.stateTimer += dt;
    if (this.jobCooldown > 0) this.jobCooldown -= dt;
    // Medium drain rates: energy ~2.5min, fun ~3min, rest ~4min
    if (this.state !== 'charge' && this.state !== 'broken') {
      this.battery -= dt * (100 / 150);
      this.fun -= dt * (100 / 180);
      this.rest -= dt * (100 / 240);
    }
    if (this.battery < 0) this.battery = 0;
    if (this.fun < 0) this.fun = 0;
    if (this.rest < 0) this.rest = 0;

    // Battery depleted -> break down
    if (this.battery <= 0 && this.state !== 'broken') {
      this.battery = 0;
      this.breakdown();
    }

    // Learn skills while using skill furniture (faster on a paid shift)
    if (this.target && ITEM_SKILL[this.target.type] &&
        this.state !== 'walking' && this.state !== 'climbing' && this.state !== 'broken') {
      this.gainSkill(ITEM_SKILL[this.target.type], dt * (this.state === 'job' ? 2.2 : 1));
    }

    switch (this.state) {
      case 'idle':    this.upIdle(dt); break;
      case 'walking': this.upWalking(dt); break;
      case 'climbing':this.upClimbing(dt); break;
      case 'sit':     this.upTimed(dt, 5+Math.random()*4, 'rest', 8); break;
      case 'sleep':   this.upSleep(dt); break;
      case 'watch':   this.upTimed(dt, 6+Math.random()*4, 'fun', 15); break;
      case 'eat':     this.upEat(dt); break;
      case 'charge':  this.upCharge(dt); break;
      case 'relax':   this.upTimed(dt, 7+Math.random()*4, 'rest', 12); break;
      case 'work':    this.upTimed(dt, 5+Math.random()*4, 'fun', 8); break;
      case 'read':    this.upTimed(dt, 6+Math.random()*5, 'fun', 8); break;
      case 'play':    this.upTimed(dt, 4+Math.random()*4, 'fun', 18); break;
      case 'dance':   this.upTimed(dt, 4+Math.random()*5, 'fun', 18); break;
      case 'admire':  this.upTimed(dt, 3+Math.random()*3, 'fun', 6); break;
      case 'wash':    this.upTimed(dt, 4+Math.random()*3, 'fun', 6); break;
      case 'job':     this.upJob(dt); break;
      case 'broken':  this.upBroken(dt); break;
    }
  }

  // ---- careers ----
  gainSkill(skill, amount) {
    const before = skillLevel(this.skills[skill]);
    this.skills[skill] = Math.min(this.skills[skill] + amount, SKILL_LEVEL_XP[MAX_SKILL_LEVEL - 1]);
    const after = skillLevel(this.skills[skill]);
    if (after > before) {
      toast(`${SKILLS[skill].icon} ${this.name} reached ${SKILLS[skill].name} Lv ${after}!`);
      sound.levelup();
      this.pickJob();
      refreshJobsPanel();
    }
  }

  // Apply for the best-paying job this bot qualifies for (needs the workplace in the house)
  pickJob() {
    let best = null;
    for (const j of JOBS) {
      if (skillLevel(this.skills[j.skill]) < j.level) continue;
      if (!state.items.some(it => it.type === j.workplace)) continue;
      if (!best || j.wage > best.wage) best = j;
    }
    if (best && (!this.job || best.wage > this.job.wage)) {
      const promoted = !!this.job;
      this.job = best;
      toast(promoted
        ? `📈 ${this.name} got promoted: ${best.icon} ${best.name} (🪙${best.wage}/shift)`
        : `💼 ${this.name} was hired as ${best.icon} ${best.name} (🪙${best.wage}/shift)`);
      sound.hired();
      refreshJobsPanel();
    }
  }

  upJob(dt) {
    // Working is tiring — small extra fun drain, but it pays
    this.fun = Math.max(0, this.fun - dt * 1.2);
    if (this.stateTimer > 8) {
      const wage = this.job ? this.job.wage : 0;
      if (wage > 0) earnCoins(wage, this.x, this.y - this.h - 20);
      this.jobCooldown = 22 + Math.random() * 12;
      this.release();
    }
  }

  // ---- state machine ----
  breakdown() {
    if (this.target) { releaseSlot(this.target, this.id); }
    this.target = null;
    this.pendingTarget = null;
    this.targetX = null;
    this.workIntent = false;
    this.state = 'broken';
    this.stateTimer = 0;
    this.sparkTimer = 0;
  }

  upBroken(dt) {
    this.sparkTimer = (this.sparkTimer || 0) - dt;
    if (this.sparkTimer <= 0) {
      this.sparkTimer = 1.5 + Math.random() * 2;
      this.twitch = 0.3;
    }
    if (this.twitch > 0) this.twitch -= dt;
  }

  repair() {
    this.state = 'charge';
    this.stateTimer = 0;
    this.battery = 1;
  }

  upTimed(dt, dur, need, rate) {
    if (need && rate) this[need] = Math.min(100, this[need] + dt * rate);
    if (this.stateTimer > dur) this.release();
  }
  upIdle(dt) {
    this.thinkTimer -= dt;
    if (this.thinkTimer <= 0) { this.thinkTimer = 3 + Math.random() * 4; this.decide(); }
  }

  decide() {
    // Priority: seek the lowest need
    const ln = this.lowestNeed;
    if (ln.value < 30) {
      const item = this.findItemForNeed(ln.name);
      if (item) { this.goTo(item); return; }
    }
    // Battery critical -> seek charger/fridge
    if (this.battery < 20) {
      const c = this.findNearest('charger') || this.findNearest('fastcharger') || this.findNearest('fridge');
      if (c) { this.goTo(c); return; }
    }
    // Jobless but qualified? Apply.
    if (!this.job) this.pickJob();
    // Off cooldown, needs are fine -> go do a paid shift
    if (this.job && this.jobCooldown <= 0 && this.battery > 35 && this.rest > 25) {
      const wp = this.findNearest(this.job.workplace);
      if (wp) { this.workIntent = true; this.goTo(wp); return; }
    }
    const reactive = state.items.filter(it => ITEMS[it.type].reaction !== 'none' &&
                                              (hasFreeSlot(it) || isOccupiedBy(it, this.id)));
    if (reactive.length === 0) {
      this.targetX = house.x + 20 + Math.random() * (house.w - 40);
      this.state = 'walking';
      return;
    }
    const pick = reactive[Math.floor(Math.random() * reactive.length)];
    this.goTo(pick);
  }

  findItemForNeed(need) {
    let best = null, bd = Infinity;
    for (const it of state.items) {
      const reaction = ITEMS[it.type].reaction;
      if (reaction === 'none') continue;
      if (REACTION_NEED[reaction] !== need) continue;
      if (!hasFreeSlot(it) && !isOccupiedBy(it, this.id)) continue;
      const d = Math.abs(it.x - this.x) + (it.floor !== this.floor ? 300 : 0);
      if (d < bd) { bd = d; best = it; }
    }
    return best;
  }

  findNearest(type) {
    let best = null, bd = Infinity;
    for (const it of state.items) {
      if (it.type !== type) continue;
      if (!hasFreeSlot(it) && !isOccupiedBy(it, this.id)) continue;
      const d = Math.abs(it.x - this.x) + (it.floor !== this.floor ? 300 : 0);
      if (d < bd) { bd = d; best = it; }
    }
    return best;
  }

  goTo(item) {
    if (item.floor === this.floor) {
      this.target = item;
      this.pendingTarget = null;
      this.targetX = item.x;
      this.state = 'walking';
    } else {
      this.pendingTarget = item;
      this.target = null;
      this.targetX = house.stairsX;
      this.state = 'walking';
    }
  }

  // Low battery = slower walk
  get walkSpeed() { return 42 * (0.55 + 0.45 * Math.min(1, this.battery / 50)); }

  upWalking(dt) {
    if (this.target && !state.items.includes(this.target)) { this.target = null; this.workIntent = false; }
    if (this.pendingTarget && !state.items.includes(this.pendingTarget)) {
      this.pendingTarget = null; this.targetX = null; this.workIntent = false;
      this.state = 'idle'; this.thinkTimer = 1; return;
    }
    if (this.targetX !== null) {
      const dx = this.targetX - this.x;
      this.facing = dx >= 0 ? 1 : -1;
      if (Math.abs(dx) > 4) {
        this.x += Math.sign(dx) * this.walkSpeed * dt;
      } else {
        this.x = this.targetX;
        if (this.pendingTarget) {
          this.climbFrom = this.floor;
          this.climbTo = this.pendingTarget.floor;
          this.climbT = 0;
          this.state = 'climbing';
        } else if (this.target) {
          this.startReaction(this.target);
        } else {
          this.state = 'idle';
          this.thinkTimer = 2 + Math.random() * 3;
        }
        this.targetX = null;
      }
    } else {
      this.state = 'idle';
    }
  }

  upClimbing(dt) {
    this.x = house.stairsX;
    const climbSpeed = 0.7;
    this.climbT += dt / climbSpeed;
    const f0 = house.floors[this.climbFrom].floorY;
    const f1 = house.floors[this.climbTo].floorY;
    this.y = f0 + (f1 - f0) * Math.min(1, this.climbT);
    this.facing = 1;
    if (this.climbT >= 1) {
      this.floor = this.climbTo;
      this.y = f1;
      if (this.pendingTarget && state.items.includes(this.pendingTarget)) {
        this.target = this.pendingTarget;
        this.pendingTarget = null;
        this.targetX = this.target.x;
        this.state = 'walking';
      } else {
        this.pendingTarget = null;
        this.state = 'idle';
        this.thinkTimer = 1;
      }
    }
  }

  startReaction(item) {
    const def = ITEMS[item.type];
    // If already occupied by this bot, keep slot; else claim a free slot
    let slot = isOccupiedBy(item, this.id) ? occupantsOf(item).indexOf(this.id) : claimSlot(item, this.id);
    if (slot < 0) {
      // No free slot — another bot got there first; give up
      this.target = null;
      this.workIntent = false;
      this.state = 'idle';
      this.thinkTimer = 1 + Math.random() * 2;
      return;
    }
    this._seatSlot = slot;
    if (this.workIntent && this.job && item.type === this.job.workplace) {
      this.state = 'job';
    } else {
      this.state = def.reaction === 'none' ? 'idle' : def.reaction;
    }
    this.workIntent = false;
    this.stateTimer = 0;
    const sx = seatXFor(item, slot);
    this.facing = sx >= this.x ? 1 : -1;
    this.x = sx;
  }

  upSleep(dt) {
    if (this.stateTimer > 8 + Math.random() * 5) this.release();
    this.rest = Math.min(100, this.rest + dt * 15);
  }
  upEat(dt) {
    if (this.stateTimer > 4 + Math.random() * 2) this.release();
    this.battery = Math.min(100, this.battery + dt * 20);
  }
  upCharge(dt) {
    if (this.battery >= 99) this.release();
    const rate = (this.target && ITEMS[this.target.type].chargeRate) || 25;
    this.battery = Math.min(100, this.battery + dt * rate);
  }

  release() {
    if (this.target) releaseSlot(this.target, this.id);
    this.target = null;
    this._seatSlot = null;
    this.workIntent = false;
    this.state = 'idle';
    this.thinkTimer = 1 + Math.random() * 2;
  }

  // ---- drawing ----
  draw() {
    const cx = this.x;
    const feetY = this.y;
    const held = state.draggingRobot === this;
    if (!held && !this.falling) {
      ctx.fillStyle = 'rgba(0,0,0,.3)';
      ctx.beginPath();
      ctx.ellipse(cx, feetY + 2, 16, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const sleeping = this.state === 'sleep';
    const seated = this.isSeated();
    const broken = this.state === 'broken';

    ctx.save();
    // landing squash & stretch
    if (this.squash > 0) {
      ctx.translate(cx, feetY);
      ctx.scale(1 + this.squash, 1 - this.squash);
      ctx.translate(-cx, -feetY);
    } else if (this.falling || held) {
      // slight stretch while airborne / dangle while held
      ctx.translate(cx, feetY);
      ctx.rotate(held ? Math.sin(this.time * 4) * 0.08 : 0);
      ctx.scale(0.96, 1.05);
      ctx.translate(-cx, -feetY);
    }
    if (broken) {
      const tilt = 0.35;
      ctx.translate(cx, feetY - 6);
      ctx.rotate(this.facing * tilt);
      this.drawBody(-this.w / 2, -this.h + 2, this.w, this.h, false, true);
    } else if (sleeping) {
      ctx.translate(cx, feetY - 8);
      ctx.rotate(this.facing > 0 ? -0.05 : Math.PI - 0.05);
      this.drawBody(-this.w / 2, -10, this.w, 18, true);
    } else if (seated) {
      const sitH = (this.state === 'charge' || this.state === 'eat') ? 20 : 22;
      this.drawBody(cx - this.w/2, feetY - sitH, this.w, sitH, false);
    } else {
      const bob = this.state === 'walking' ? Math.sin(this.time * 10) * 1.5
                : this.state === 'dance' ? Math.sin(this.time * 8) * 3
                : this.state === 'climbing' ? Math.sin(this.time * 12) * 2 : 0;
      this.drawBody(cx - this.w/2, feetY - this.h + bob, this.w, this.h, false);
    }
    ctx.restore();

    // Bubbles
    if (broken) {
      this.drawBubble(cx, feetY - this.h - 14, 'broken');
      if (this.twitch > 0) {
        ctx.fillStyle = 'rgba(255,200,0,.8)';
        for (let i = 0; i < 5; i++) {
          const ang = Math.random() * Math.PI * 2;
          const r = Math.random() * 10;
          ctx.fillRect(cx + Math.cos(ang)*r, feetY - this.h/2 + Math.sin(ang)*r, 2, 2);
        }
      }
    } else if (this.state === 'job') {
      this.drawBubble(cx, feetY - this.h - 14, this.job ? this.job.icon : '💼');
    } else if (this.state !== 'idle' && this.state !== 'walking' && this.state !== 'climbing') {
      const label = (this.target && ITEMS[this.target.type].label) || REACTION_LABEL[this.state] || this.state;
      this.drawBubble(cx, feetY - this.h - 14, label);
    } else if (this.state === 'idle' || this.state === 'walking') {
      // Show need bubble if a need is low
      const ln = this.lowestNeed;
      if (ln.value < 30) {
        this.drawBubble(cx, feetY - this.h - 14, NEED_EMOJI[ln.name]);
      } else if (this.state === 'idle' && this.happiness > 80 && Math.random() < 0.01) {
        this.drawBubble(cx, feetY - this.h - 14, '😄');
      }
    }
  }

  drawBody(x, y, w, h, lying, broken) {
    // Legs
    if (!lying && !this.isSeated()) {
      ctx.fillStyle = '#333';
      const legSwing = this.state === 'walking' || this.state === 'climbing' ? Math.sin(this.time * 10) * 4 : 0;
      ctx.fillRect(x + 4, y + h - 8, 5, 8 + legSwing * 0.3);
      ctx.fillRect(x + w - 9, y + h - 8, 5, 8 - legSwing * 0.3);
    } else if (this.isSeated() && !lying) {
      ctx.fillStyle = '#333';
      ctx.fillRect(x + 3, y + h - 4, 5, 8);
      ctx.fillRect(x + w - 8, y + h - 4, 5, 8);
    }

    // Body
    ctx.fillStyle = broken ? this.mutedColor() : this.color;
    roundRect(x, y, w, h, [6,6,6,6]); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.15)';
    ctx.fillRect(x, y + 3, w, 3);

    // Antenna
    if (!lying) {
      ctx.strokeStyle = broken ? '#555' : this.color; ctx.lineWidth = 2;
      ctx.beginPath();
      if (broken) { ctx.moveTo(x + w/2, y); ctx.lineTo(x + w/2 - 6, y - 4); }
      else { ctx.moveTo(x + w/2, y); ctx.lineTo(x + w/2, y - 8); }
      ctx.stroke();
      ctx.fillStyle = broken ? '#666' : '#fff';
      ctx.beginPath(); ctx.arc(x + w/2 + (broken ? -6 : 0), y + (broken ? -4 : -9), 2.5, 0, Math.PI*2); ctx.fill();
      if (this.state === 'dance') {
        ctx.fillStyle = 'rgba(255,212,59,.6)';
        ctx.beginPath(); ctx.arc(x + w/2, y - 9, 4 + Math.sin(this.time*8)*1.5, 0, Math.PI*2); ctx.fill();
      }
    }

    // Eyes
    const eyeY = y + h * 0.35;
    const eyeW = w - 8;
    ctx.fillStyle = '#0a0a0a';
    roundRect(x + 4, eyeY, eyeW, h * 0.35, 4); ctx.fill();

    if (broken) {
      ctx.strokeStyle = '#ff4444'; ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(x + 7, eyeY + 3); ctx.lineTo(x + 13, eyeY + 9);
      ctx.moveTo(x + 13, eyeY + 3); ctx.lineTo(x + 7, eyeY + 9);
      ctx.moveTo(x + w - 13, eyeY + 3); ctx.lineTo(x + w - 7, eyeY + 9);
      ctx.moveTo(x + w - 7, eyeY + 3); ctx.lineTo(x + w - 13, eyeY + 9);
      ctx.stroke();
    } else {
      const blinking = this.blink < 0.15;
      if (!blinking) {
        const px = this.facing > 0 ? 3 : -3;
        ctx.fillStyle = this.color;
        ctx.fillRect(x + 7 + px, eyeY + 3, 4, 4);
        ctx.fillRect(x + w - 13 + px, eyeY + 3, 4, 4);
      } else {
        ctx.strokeStyle = this.color; ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x + 7, eyeY + 6); ctx.lineTo(x + 11, eyeY + 6);
        ctx.moveTo(x + w - 13, eyeY + 6); ctx.lineTo(x + w - 9, eyeY + 6);
        ctx.stroke();
      }
    }

    // Mouth — mood-based
    ctx.strokeStyle = broken ? '#ff4444' : this.color; ctx.lineWidth = 1.5;
    ctx.beginPath();
    const my = eyeY + h * 0.35 + 2;
    if (broken) {
      ctx.moveTo(x + 7, my); ctx.lineTo(x + 10, my - 2); ctx.lineTo(x + 13, my); ctx.lineTo(x + 16, my - 2); ctx.lineTo(x + w - 7, my);
    } else if (this.state === 'sleep') {
      ctx.moveTo(x + 8, my); ctx.lineTo(x + w - 8, my);
    } else if (this.state === 'charge' || this.state === 'eat') {
      ctx.arc(x + w/2, my, 3, 0, Math.PI);
    } else if (this.state === 'play' || this.state === 'dance') {
      ctx.arc(x + w/2, my-1, 3, 0, Math.PI);
    } else if (this.mood === 'happy') {
      ctx.arc(x + w/2, my - 1, 4, 0, Math.PI);
    } else if (this.mood === 'sad') {
      ctx.arc(x + w/2, my + 3, 3, Math.PI, Math.PI * 2);
    } else {
      ctx.moveTo(x + 9, my); ctx.lineTo(x + w - 9, my);
    }
    ctx.stroke();
  }

  mutedColor() {
    return '#' + this.color.replace('#', '').match(/.{2}/g)
      .map(h => Math.floor(parseInt(h, 16) * 0.35).toString(16).padStart(2, '0'))
      .join('');
  }

  drawBubble(cx, y, text) {
    const icons = {
      sleeping:'💤', sitting:'🪑', watching:'📺', recharging:'🔋', charging:'🔌',
      'fast-charging':'⚡', eating:'⚡', relaxing:'😌', working:'💼', computing:'💻', reading:'📖',
      playing:'🎮', dancing:'🎵', admiring:'🖼️', washing:'🚿', broken:'💀',
    };
    const icon = icons[text] || text;
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff';
    ctx.font = '18px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(icon, cx, y - 4);
    ctx.textBaseline = 'alphabetic';
  }
}
