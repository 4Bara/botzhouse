"use strict";

// ============================================================
//  DRAWING HELPERS
// ============================================================
function roundRect(x, y, w, h, r) {
  if (typeof r === 'number') r = [r,r,r,r];
  ctx.beginPath();
  ctx.moveTo(x + r[0], y);
  ctx.arcTo(x + w, y, x + w, y + h, r[1]);
  ctx.arcTo(x + w, y + h, x, y + h, r[2]);
  ctx.arcTo(x, y + h, x, y, r[3]);
  ctx.arcTo(x, y, x + w, y, r[0]);
  ctx.closePath();
}

// ============================================================
//  DRAWING — HOUSE
// ============================================================
function drawHouse() {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0f0c29'); g.addColorStop(0.5, '#24243e'); g.addColorStop(1, '#1a1a2e');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = 'rgba(255,255,255,.3)';
  for (let i = 0; i < 40; i++) {
    const sx = (i * 137.5) % W;
    const sy = (i * 73.3) % (house.y + 20);
    ctx.fillRect(sx, sy, 1.5, 1.5);
  }

  // exterior wall
  ctx.fillStyle = '#2a2a3e';
  ctx.fillRect(house.x, house.y, house.w, house.h);

  // interior for each story
  for (let f = 0; f < 2; f++) {
    const fl = house.floors[f];
    ctx.fillStyle = f === 0 ? '#3a3a52' : '#3f3f5a';
    ctx.fillRect(house.x + WALL_THICKNESS, fl.ceilingY,
                 house.w - WALL_THICKNESS*2, fl.floorY - fl.ceilingY);
  }

  // mid slab (ceiling of floor 0 / floor of floor 1)
  const midTop = house.floors[1].floorY;
  const midBot = midTop + FLOOR_THICKNESS;
  ctx.fillStyle = '#5c3a21';
  ctx.fillRect(house.x, midTop, house.w, FLOOR_THICKNESS);
  ctx.fillStyle = '#7a4f30';
  ctx.fillRect(house.x, midTop, house.w, 5);

  // ground floor slab
  const f0 = house.floors[0].floorY;
  ctx.fillStyle = '#5c3a21';
  ctx.fillRect(house.x, f0, house.w, FLOOR_THICKNESS);
  ctx.fillStyle = '#7a4f30';
  ctx.fillRect(house.x, f0, house.w, 5);

  // planks for both floor surfaces
  ctx.strokeStyle = 'rgba(0,0,0,.2)'; ctx.lineWidth = 1;
  [f0, midTop].forEach(surfY => {
    for (let px = house.x + 30; px < house.x + house.w; px += 40) {
      ctx.beginPath(); ctx.moveTo(px, surfY + 5); ctx.lineTo(px, surfY + FLOOR_THICKNESS); ctx.stroke();
    }
  });

  // stairs
  drawStairs();

  // windows per story
  drawWindow(house.x + house.w - 110, house.floors[1].ceilingY + 26, 60, 50);
  drawWindow(house.x + house.w - 250, house.floors[1].ceilingY + 26, 60, 50);
  drawWindow(house.x + house.w - 110, house.floors[0].ceilingY + 30, 60, 60);

  // story divider line accent
  ctx.fillStyle = 'rgba(0,0,0,.3)';
  ctx.fillRect(house.x, midBot, house.w, 2);
}

function drawWindow(wx, wy, ww, wh) {
  ctx.fillStyle = '#1a1a3e'; ctx.fillRect(wx, wy, ww, wh);
  ctx.fillStyle = '#0f3460'; ctx.fillRect(wx + 3, wy + 3, ww - 6, wh - 6);
  ctx.fillStyle = '#fffbe7';
  ctx.beginPath(); ctx.arc(wx + ww - 14, wy + 14, 7, 0, Math.PI*2); ctx.fill();
  ctx.fillStyle = '#0f3460';
  ctx.beginPath(); ctx.arc(wx + ww - 11, wy + 12, 5, 0, Math.PI*2); ctx.fill();
  ctx.strokeStyle = '#1a1a3e'; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(wx + ww/2, wy); ctx.lineTo(wx + ww/2, wy + wh);
  ctx.moveTo(wx, wy + wh/2); ctx.lineTo(wx + ww, wy + wh/2);
  ctx.stroke();
}

function drawStairs() {
  const f0 = house.floors[0].floorY;
  const f1 = house.floors[1].floorY;
  const sx = house.stairsX;
  const sw = house.stairsW;
  const totalH = f0 - f1;
  const steps = 7;
  const stepH = totalH / steps;
  const stepW = sw / steps;
  ctx.fillStyle = '#8a8a9e';
  for (let i = 0; i < steps; i++) {
    const topY = f0 - (i + 1) * stepH;
    const leftX = sx + i * stepW;
    ctx.fillStyle = i % 2 ? '#7a7a8e' : '#8a8a9e';
    ctx.fillRect(leftX, topY, stepW + 1, stepH + 1);
  }
  // railing
  ctx.strokeStyle = '#555'; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(sx, f0); ctx.lineTo(sx, f1); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(sx + sw, f0 - stepH); ctx.lineTo(sx + sw, f1); ctx.stroke();
}

// ============================================================
//  DRAWING — ITEMS
// ============================================================
function drawItem(item) {
  const def = ITEMS[item.type];
  const surfY = house.floors[item.floor].floorY;
  const wallY = realWallY(item.wallY, item.floor);
  const baseY = (def.wall || def.onTable || def.onStand) ? surfY + wallY : surfY;
  const x = item.x - def.w / 2;
  const y = baseY - def.h;
  ctx.save();

  switch (item.type) {
    case 'bed':
      ctx.fillStyle = '#4a4a6e'; ctx.fillRect(x, y + 14, def.w, def.h - 14);
      ctx.fillStyle = def.color; roundRect(x + 4, y, def.w - 8, 18, 4); ctx.fill();
      ctx.fillStyle = '#fff'; roundRect(x + 6, y + 2, 20, 14, 3); ctx.fill();
      break;
    case 'chair':
      ctx.fillStyle = def.color; roundRect(x, y + 18, def.w, 14, 3); ctx.fill();
      ctx.fillRect(x + 2, y, 6, 22); ctx.fillRect(x + def.w - 8, y, 6, 22);
      ctx.fillStyle = '#555'; ctx.fillRect(x + 4, y + 32, 4, 18); ctx.fillRect(x + def.w - 8, y + 32, 4, 18);
      break;
    case 'table':
      ctx.fillStyle = def.color; roundRect(x, y, def.w, 8, 2); ctx.fill();
      ctx.fillRect(x + 4, y + 8, 5, 36); ctx.fillRect(x + def.w - 9, y + 8, 5, 36);
      break;
    case 'tv': {
      ctx.fillStyle = '#333'; ctx.fillRect(x + def.w/2 - 10, y + def.h - 8, 20, 8);
      ctx.fillStyle = '#111'; roundRect(x, y, def.w, def.h - 8, 4); ctx.fill();
      const on = item._occupied != null;
      ctx.fillStyle = on ? '#1a1a4e' : '#222';
      roundRect(x + 4, y + 4, def.w - 8, def.h - 20, 3); ctx.fill();
      if (on) {
        // screen content — colorful animated bars (TV signal)
        const barColors = ['#00d2ff','#ff006e','#ffd60a','#51cf66'];
        for (let i = 0; i < 5; i++) {
          ctx.fillStyle = barColors[(i + Math.floor(state.time*3)) % barColors.length];
          ctx.fillRect(x + 6, y + 7 + i * 5, def.w - 12, 3);
        }
        // small glow around TV
        ctx.fillStyle = 'rgba(0,210,255,.05)'; ctx.fillRect(x - 15, y - 8, def.w + 30, def.h + 16);
      }
      break;
    }
    case 'plant':
      ctx.fillStyle = '#b5651d'; roundRect(x, y + 30, def.w, 20, [4,4,0,0]); ctx.fill();
      ctx.fillStyle = def.color; ctx.beginPath(); ctx.arc(x + def.w/2, y + 10, 16, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = '#52b788';
      ctx.beginPath(); ctx.arc(x + def.w/2 - 4, y + 6, 10, 0, Math.PI*2); ctx.fill();
      ctx.beginPath(); ctx.arc(x + def.w/2 + 6, y + 8, 9, 0, Math.PI*2); ctx.fill();
      break;
    case 'lamp':
      ctx.fillStyle = '#444'; ctx.fillRect(x + def.w/2 - 8, y + def.h - 4, 16, 4);
      ctx.fillStyle = '#888'; ctx.fillRect(x + def.w/2 - 2, y + 14, 4, def.h - 18);
      ctx.fillStyle = def.color;
      ctx.beginPath(); ctx.moveTo(x, y + 14); ctx.lineTo(x + def.w, y + 14);
      ctx.lineTo(x + def.w - 6, y); ctx.lineTo(x + 6, y); ctx.closePath(); ctx.fill();
      { const grad = ctx.createRadialGradient(x + def.w/2, y + 14, 2, x + def.w/2, y + 14, 60);
        grad.addColorStop(0,'rgba(244,162,97,.25)'); grad.addColorStop(1,'rgba(244,162,97,0)');
        ctx.fillStyle = grad; ctx.fillRect(x - 40, y - 30, def.w + 80, 80); }
      break;
    case 'fridge':
      ctx.fillStyle = def.color; roundRect(x, y, def.w, def.h, 6); ctx.fill();
      ctx.strokeStyle = '#999'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x + def.w/2, y + 4); ctx.lineTo(x + def.w/2, y + def.h - 4); ctx.stroke();
      ctx.fillStyle = '#888';
      ctx.fillRect(x + def.w - 10, y + 20, 4, 16); ctx.fillRect(x + def.w - 10, y + 50, 4, 16);
      break;
    case 'charger':
      ctx.fillStyle = def.color; roundRect(x, y, def.w, def.h, 4); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x + def.w/2, y + def.h/2, 12, 0, Math.PI*2); ctx.stroke();
      if (item._occupied != null) {
        ctx.fillStyle = 'rgba(230,57,70,.2)'; ctx.fillRect(x - 6, y - 6, def.w + 12, def.h + 12);
      }
      break;
    case 'fastcharger':
      ctx.fillStyle = def.color; roundRect(x, y, def.w, def.h, 4); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x + def.w/2, y + def.h/2, 12, 0, Math.PI*2); ctx.stroke();
      // lightning bolt
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.moveTo(x + def.w/2 - 3, y + 3);
      ctx.lineTo(x + def.w/2 + 4, y + 3);
      ctx.lineTo(x + def.w/2, y + def.h/2);
      ctx.lineTo(x + def.w/2 + 4, y + def.h/2);
      ctx.lineTo(x + def.w/2 - 4, y + def.h - 3);
      ctx.lineTo(x + def.w/2 - 1, y + def.h/2 + 1);
      ctx.lineTo(x + def.w/2 - 5, y + def.h/2 + 1);
      ctx.closePath(); ctx.fill();
      if (item._occupied != null) {
        ctx.fillStyle = 'rgba(255,214,10,.25)'; ctx.fillRect(x - 6, y - 6, def.w + 12, def.h + 12);
      }
      break;
    case 'sofa':
      // base
      ctx.fillStyle = def.color; roundRect(x, y + 14, def.w, def.h - 14, 6); ctx.fill();
      // back
      ctx.fillStyle = '#2f6bd6'; roundRect(x, y, def.w, 16, [6,6,2,2]); ctx.fill();
      // arms
      ctx.fillStyle = '#3a86ff'; roundRect(x, y + 6, 10, def.h - 6, [6,2,2,6]); ctx.fill();
      roundRect(x + def.w - 10, y + 6, 10, def.h - 6, [2,6,6,2]); ctx.fill();
      // cushions
      ctx.fillStyle = 'rgba(255,255,255,.1)';
      ctx.fillRect(x + 14, y + 18, def.w/2 - 18, 10);
      ctx.fillRect(x + def.w/2 + 4, y + 18, def.w/2 - 18, 10);
      break;
    case 'desk':
      ctx.fillStyle = def.color; roundRect(x, y, def.w, 8, 2); ctx.fill();
      ctx.fillRect(x + 4, y + 8, 5, 42); ctx.fillRect(x + def.w - 9, y + 8, 5, 42);
      // drawer
      ctx.fillStyle = '#555'; ctx.fillRect(x + 12, y + 12, 20, 16);
      break;
    case 'computer': {
      // monitor stand
      ctx.fillStyle = '#333'; ctx.fillRect(x + def.w/2 - 6, y + def.h - 8, 12, 8);
      // screen
      ctx.fillStyle = '#111'; roundRect(x, y, def.w, def.h - 8, 4); ctx.fill();
      const cmOn = item._occupied != null;
      ctx.fillStyle = cmOn ? '#0a2a4e' : '#1a1a1a';
      roundRect(x + 3, y + 3, def.w - 6, def.h - 16, 3); ctx.fill();
      if (cmOn) {
        ctx.fillStyle = 'rgba(0,255,150,.5)';
        ctx.font = '9px monospace'; ctx.textAlign = 'left';
        ctx.fillText('>_ 0101', x + 6, y + 14);
        ctx.fillText('  1010', x + 6, y + 24);
      }
      break;
    }
    case 'bookshelf': {
      ctx.fillStyle = def.color; roundRect(x, y, def.w, def.h, 3); ctx.fill();
      // shelves
      ctx.fillStyle = '#5a3a1f';
      for (let s = 1; s < 4; s++) ctx.fillRect(x + 2, y + (def.h/4)*s, def.w - 4, 3);
      // books
      const bookColors = ['#e63946','#06d6a0','#ffd60a','#3a86ff','#ff006e','#fb5607'];
      for (let s = 0; s < 4; s++) {
        const sy = y + (def.h/4)*s + 3;
        let bx = x + 4;
        for (let b = 0; b < 5; b++) {
          const bw = 7 + (b%2)*2;
          ctx.fillStyle = bookColors[(s*5+b) % bookColors.length];
          ctx.fillRect(bx, sy + 2, bw, (def.h/4) - 6);
          bx += bw + 1;
          if (bx > x + def.w - 6) break;
        }
      }
      break;
    }
    case 'rug':
      ctx.fillStyle = def.color; roundRect(x, y, def.w, def.h, 4); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.15)';
      ctx.fillRect(x + 6, y + 3, def.w - 12, def.h - 6);
      ctx.fillStyle = def.color; ctx.fillRect(x + 12, y + 5, def.w - 24, def.h - 10);
      break;
    case 'arcade': {
      // base
      ctx.fillStyle = '#222'; ctx.fillRect(x, y + def.h - 14, def.w, 14);
      // body
      ctx.fillStyle = def.color; roundRect(x, y, def.w, def.h - 14, [6,6,0,0]); ctx.fill();
      // screen
      const arcOn = item._occupied != null;
      ctx.fillStyle = arcOn ? '#1a0033' : '#330033';
      roundRect(x + 6, y + 6, def.w - 12, 24, 3); ctx.fill();
      if (arcOn) {
        ctx.fillStyle = '#ff006e'; ctx.font = '8px monospace'; ctx.textAlign = 'center';
        ctx.fillText('INSERT COIN', x + def.w/2, y + 20);
      }
      // joystick
      ctx.fillStyle = '#444'; ctx.beginPath(); ctx.arc(x + def.w/2, y + def.h - 22, 5, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = '#ff006e'; ctx.beginPath(); ctx.arc(x + def.w/2, y + def.h - 22, 2.5, 0, Math.PI*2); ctx.fill();
      break;
    }
    case 'radio':
      ctx.fillStyle = def.color; roundRect(x, y, def.w, def.h, 5); ctx.fill();
      // speaker
      ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(x + 12, y + def.h/2, 8, 0, Math.PI*2); ctx.fill();
      // grille dots
      ctx.fillStyle = '#666';
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++)
        ctx.fillRect(x + 8 + i*3, y + def.h/2 - 4 + j*3, 1.5, 1.5);
      // knob
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x + def.w - 10, y + 10, 4, 0, Math.PI*2); ctx.fill();
      // antenna with wave when on
      ctx.strokeStyle = '#888'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x + def.w - 4, y); ctx.lineTo(x + def.w + 8, y - 10); ctx.stroke();
      if (item._occupied != null) {
        ctx.strokeStyle = 'rgba(251,86,7,.5)'; ctx.lineWidth = 1.5;
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.arc(x + def.w + 8, y - 10, 4 + i*4 + Math.sin(state.time*6+i)*2, -0.6, 0.6); ctx.stroke();
        }
      }
      break;
    case 'painting':
      // frame
      ctx.fillStyle = '#8b5a2b'; roundRect(x - 2, y - 2, def.w + 4, def.h + 4, 3); ctx.fill();
      // canvas
      ctx.fillStyle = '#06d6a0'; ctx.fillRect(x, y, def.w, def.h);
      // abstract art
      ctx.fillStyle = '#ffd60a'; ctx.beginPath(); ctx.arc(x + def.w*0.3, y + def.h*0.4, 8, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = '#ff006e'; ctx.fillRect(x + def.w*0.5, y + def.h*0.5, 16, 10);
      ctx.fillStyle = '#3a86ff'; ctx.beginPath(); ctx.moveTo(x + 4, y + def.h - 6); ctx.lineTo(x + def.w - 8, y + 6); ctx.lineTo(x + def.w - 4, y + def.h - 4); ctx.fill();
      break;
    case 'shower':
      // stall frame
      ctx.fillStyle = 'rgba(144,224,239,.2)'; roundRect(x, y, def.w, def.h, 4); ctx.fill();
      // showerhead
      ctx.fillStyle = '#aaa'; ctx.fillRect(x + def.w/2 - 6, y, 12, 6);
      ctx.fillStyle = '#888'; ctx.fillRect(x + def.w/2 - 2, y + 6, 4, 8);
      // water when on
      if (item._occupied != null) {
        ctx.fillStyle = 'rgba(144,224,239,.5)';
        for (let i = 0; i < 6; i++) {
          const wx = x + def.w/2 - 4 + Math.random()*8;
          ctx.fillRect(wx, y + 16 + i*9, 2, 7);
        }
      }
      // base
      ctx.fillStyle = '#ccc'; ctx.fillRect(x - 2, y + def.h - 4, def.w + 4, 4);
      break;
    case 'clock':
      ctx.fillStyle = def.color; ctx.beginPath(); ctx.arc(x + def.w/2, y + def.h/2, def.h/2 - 2, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x + def.w/2, y + def.h/2, def.h/2 - 5, 0, Math.PI*2); ctx.fill();
      // hands — real browser time
      { const now = new Date();
        const hh = now.getHours() % 12, mm = now.getMinutes(), ss = now.getSeconds();
        const cx2 = x + def.w/2, cy = y + def.h/2;
        ctx.strokeStyle = '#222'; ctx.lineWidth = 2;
        // hour hand
        const ha = (hh + mm/60) / 12 * Math.PI * 2 - Math.PI/2;
        ctx.beginPath(); ctx.moveTo(cx2, cy); ctx.lineTo(cx2 + Math.cos(ha)*(def.h/2-10), cy + Math.sin(ha)*(def.h/2-10)); ctx.stroke();
        // minute hand
        ctx.lineWidth = 1.5;
        const ma = (mm + ss/60) / 60 * Math.PI * 2 - Math.PI/2;
        ctx.beginPath(); ctx.moveTo(cx2, cy); ctx.lineTo(cx2 + Math.cos(ma)*(def.h/2-5), cy + Math.sin(ma)*(def.h/2-5)); ctx.stroke();
        // second hand
        ctx.strokeStyle = '#e63946'; ctx.lineWidth = 1;
        const sa = ss / 60 * Math.PI * 2 - Math.PI/2;
        ctx.beginPath(); ctx.moveTo(cx2, cy); ctx.lineTo(cx2 + Math.cos(sa)*(def.h/2-3), cy + Math.sin(sa)*(def.h/2-3)); ctx.stroke();
      }
      // ticks
      ctx.fillStyle = '#666';
      for (let i = 0; i < 12; i++) {
        const ang = (i/12)*Math.PI*2;
        ctx.fillRect(x + def.w/2 + Math.cos(ang)*(def.h/2-4) - 1, y + def.h/2 + Math.sin(ang)*(def.h/2-4) - 1, 2, 2);
      }
      break;
    case 'plant2': // wall plant
      // bracket
      ctx.fillStyle = '#666'; ctx.fillRect(x + def.w/2 - 3, y + def.h - 4, 6, 4);
      // pot
      ctx.fillStyle = '#b5651d'; roundRect(x, y + 20, def.w, 20, [4,4,0,0]); ctx.fill();
      // leaves draping
      ctx.fillStyle = def.color; ctx.beginPath(); ctx.arc(x + def.w/2, y + 10, 14, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = '#52b788';
      ctx.beginPath(); ctx.arc(x + def.w/2 - 5, y + 6, 8, 0, Math.PI*2); ctx.fill();
      ctx.beginPath(); ctx.arc(x + def.w/2 + 5, y + 8, 7, 0, Math.PI*2); ctx.fill();
      // hanging vine
      ctx.strokeStyle = '#2d6a4f'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x + 4, y + 22); ctx.quadraticCurveTo(x - 6, y + 30, x - 2, y + 38); ctx.stroke();
      break;
    case 'lamp2': // wall sconce
      // mount plate
      ctx.fillStyle = '#555'; ctx.fillRect(x + def.w/2 - 4, y + def.h - 6, 8, 6);
      // arm
      ctx.fillStyle = '#888'; ctx.fillRect(x + def.w/2 - 2, y + 14, 4, def.h - 20);
      // shade
      ctx.fillStyle = def.color;
      ctx.beginPath(); ctx.moveTo(x, y + 14); ctx.lineTo(x + def.w, y + 14);
      ctx.lineTo(x + def.w - 4, y); ctx.lineTo(x + 4, y); ctx.closePath(); ctx.fill();
      // glow
      { const grad = ctx.createRadialGradient(x + def.w/2, y + 14, 2, x + def.w/2, y + 14, 50);
        grad.addColorStop(0,'rgba(244,162,97,.25)'); grad.addColorStop(1,'rgba(244,162,97,0)');
        ctx.fillStyle = grad; ctx.fillRect(x - 35, y - 25, def.w + 70, 70); }
      break;
    case 'tvstand':
      // cabinet body
      ctx.fillStyle = def.color; roundRect(x, y, def.w, def.h, 3); ctx.fill();
      // doors
      ctx.fillStyle = '#3a3a5e';
      ctx.fillRect(x + 4, y + 4, def.w/2 - 6, def.h - 8);
      ctx.fillRect(x + def.w/2 + 2, y + 4, def.w/2 - 6, def.h - 8);
      // handles
      ctx.fillStyle = '#888';
      ctx.fillRect(x + def.w/2 - 8, y + def.h/2 - 4, 3, 8);
      ctx.fillRect(x + def.w/2 + 5, y + def.h/2 - 4, 3, 8);
      // legs
      ctx.fillStyle = '#333';
      ctx.fillRect(x + 4, y + def.h, 5, 6);
      ctx.fillRect(x + def.w - 9, y + def.h, 5, 6);
      break;
  }
  if (def.wall) {
    ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x, baseY); ctx.lineTo(x + def.w, baseY); ctx.stroke();
  }

  ctx.restore();
}

// ============================================================
//  PLACEMENT PREVIEW (ghost)
// ============================================================
function drawPreview() {
  const p = state.preview;
  if (!p || !p.type) return;
  const def = ITEMS[p.type];
  ctx.save();
  if (p.valid) {
    ctx.globalAlpha = 0.55;
    // draw the item ghost
    const ghost = { id: -1, type: p.type, x: p.x, floor: p.floor, wallY: p.wallY };
    drawItem(ghost);
    // green outline box
    const surfY = house.floors[p.floor].floorY;
    const wy = realWallY(p.wallY, p.floor);
    const baseY = (def.wall || def.onTable || def.onStand) ? surfY + wy : surfY;
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = '#51cf66';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.strokeRect(p.x - def.w / 2, baseY - def.h, def.w, def.h);
    ctx.setLineDash([]);
  } else if (state._lastMouse) {
    // invalid — red marker at cursor with a hint of why
    ctx.globalAlpha = 0.85;
    ctx.font = '20px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#ff6b6b';
    ctx.fillText('🚫', state._lastMouse.x, state._lastMouse.y);
    const why = def.onTable ? 'needs a table / desk / stand'
              : def.wall ? 'place on a wall'
              : def.onStand ? 'floor or TV stand'
              : 'inside the house only';
    ctx.font = '11px sans-serif';
    ctx.fillText(why, state._lastMouse.x, state._lastMouse.y + 16);
  }
  ctx.restore();
}

// ============================================================
//  PARTICLES (coin pops & confetti)
// ============================================================
function drawParticles(dt) {
  // Coin pops
  for (let i = state.coinPops.length - 1; i >= 0; i--) {
    const p = state.coinPops[i];
    p.life -= dt;
    p.y -= 30 * dt;
    if (p.life <= 0) { state.coinPops.splice(i, 1); continue; }
    ctx.globalAlpha = Math.min(1, p.life);
    ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd60a';
    ctx.fillText(p.text || '+1🪙', p.x, p.y);
    ctx.globalAlpha = 1;
  }

  // Confetti
  for (let i = state.confetti.length - 1; i >= 0; i--) {
    const c = state.confetti[i];
    c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 200 * dt; c.life -= dt;
    if (c.life <= 0) { state.confetti.splice(i, 1); continue; }
    ctx.globalAlpha = Math.min(1, c.life);
    ctx.fillStyle = c.color;
    ctx.fillRect(c.x, c.y, 6, 6);
    ctx.globalAlpha = 1;
  }
}

function spawnConfetti(n = 60) {
  const colors = ['#ff006e','#ffd60a','#00d2ff','#51cf66','#f72585','#fb5607'];
  for (let i = 0; i < n; i++) {
    state.confetti.push({
      x: W / 2 + (Math.random() - 0.5) * 200,
      y: H / 2,
      vx: (Math.random() - 0.5) * 300,
      vy: -150 - Math.random() * 200,
      life: 2 + Math.random() * 2,
      color: colors[Math.floor(Math.random() * colors.length)],
    });
  }
}

// ============================================================
//  SIDEBAR MINI PREVIEWS
// ============================================================
function drawMiniItem(c, type, cw, ch) {
  const def = ITEMS[type];
  const scale = Math.min(cw / (def.w + 8), ch / (def.h + 8)) * 0.7;
  c.save(); c.translate(cw/2, ch); c.scale(scale, scale);
  const w = def.w, h = def.h;
  switch (type) {
    case 'bed':
      c.fillStyle = '#4a4a6e'; c.fillRect(-w/2, -h+14, w, h-14);
      c.fillStyle = def.color; c.fillRect(-w/2+4, -h, w-8, 18);
      c.fillStyle = '#fff'; c.fillRect(-w/2+6, -h+2, 18, 12); break;
    case 'chair':
      c.fillStyle = def.color; c.fillRect(-w/2, -14, w, 14);
      c.fillRect(-w/2, -h, 6, 22); c.fillRect(w/2-6, -h, 6, 22); break;
    case 'table':
      c.fillStyle = def.color; c.fillRect(-w/2, -8, w, 8);
      c.fillRect(-w/2+4, -8, 5, 36); c.fillRect(w/2-9, -8, 5, 36); break;
    case 'tv':
      c.fillStyle = '#111'; c.fillRect(-w/2, -h+8, w, h-8);
      c.fillStyle = '#1a1a4e'; c.fillRect(-w/2+4, -h+12, w-8, h-20); break;
    case 'plant':
      c.fillStyle = '#b5651d'; c.fillRect(-w/2, -20, w, 20);
      c.fillStyle = def.color; c.beginPath(); c.arc(0, -30, 14, 0, Math.PI*2); c.fill(); break;
    case 'lamp':
      c.fillStyle = '#888'; c.fillRect(-1, -h+14, 4, h-18);
      c.fillStyle = def.color;
      c.beginPath(); c.moveTo(-w/2,-h+14); c.lineTo(w/2,-h+14); c.lineTo(w/2-6,-h); c.lineTo(-w/2+6,-h); c.fill(); break;
    case 'fridge':
      c.fillStyle = def.color; c.fillRect(-w/2, -h, w, h);
      c.strokeStyle = '#999'; c.lineWidth=2; c.beginPath(); c.moveTo(0,-h+4); c.lineTo(0,-4); c.stroke(); break;
    case 'charger':
      c.fillStyle = def.color; c.fillRect(-w/2, -h, w, h);
      c.strokeStyle = '#fff'; c.lineWidth=2; c.beginPath(); c.arc(0, -h/2, 10, 0, Math.PI*2); c.stroke(); break;
    case 'fastcharger':
      c.fillStyle = def.color; c.fillRect(-w/2, -h, w, h);
      c.strokeStyle = '#fff'; c.lineWidth=2; c.beginPath(); c.arc(0, -h/2, 10, 0, Math.PI*2); c.stroke();
      c.fillStyle = '#fff'; c.beginPath();
      c.moveTo(-3, -h+3); c.lineTo(4, -h+3); c.lineTo(0, -h/2); c.lineTo(4, -h/2);
      c.lineTo(-4, -3); c.lineTo(-1, -h/2+1); c.lineTo(-5, -h/2+1); c.closePath(); c.fill(); break;
    case 'sofa':
      c.fillStyle = def.color; c.fillRect(-w/2, -14, w, 14);
      c.fillStyle = '#2f6bd6'; c.fillRect(-w/2, -h, w, 16); break;
    case 'desk':
      c.fillStyle = def.color; c.fillRect(-w/2, -8, w, 8);
      c.fillRect(-w/2+4, -8, 5, 42); c.fillRect(w/2-9, -8, 5, 42); break;
    case 'computer':
      c.fillStyle = '#111'; c.fillRect(-w/2, -h+8, w, h-8);
      c.fillStyle = '#0a2a4e'; c.fillRect(-w/2+3, -h+12, w-6, h-16); break;
    case 'bookshelf':
      c.fillStyle = def.color; c.fillRect(-w/2, -h, w, h);
      c.fillStyle = '#e63946'; c.fillRect(-w/2+4, -h+8, 8, 18);
      c.fillStyle = '#06d6a0'; c.fillRect(-w/2+14, -h+8, 8, 18);
      c.fillStyle = '#3a86ff'; c.fillRect(-w/2+24, -h+8, 8, 18); break;
    case 'rug':
      c.fillStyle = def.color; c.fillRect(-w/2, -h, w, h);
      c.fillStyle = 'rgba(255,255,255,.2)'; c.fillRect(-w/2+6, -h+3, w-12, h-6); break;
    case 'tvstand':
      c.fillStyle = def.color; c.fillRect(-w/2, -h+6, w, h-6);
      c.fillStyle = '#3a3a5e'; c.fillRect(-w/2+4, -h+10, w/2-6, h-14); c.fillRect(2, -h+10, w/2-6, h-14);
      c.fillStyle = '#333'; c.fillRect(-w/2+4, -6, 5, 6); c.fillRect(w/2-9, -6, 5, 6); break;
    case 'arcade':
      c.fillStyle = '#222'; c.fillRect(-w/2, -12, w, 12);
      c.fillStyle = def.color; c.fillRect(-w/2, -h, w, h-12); break;
    case 'radio':
      c.fillStyle = def.color; c.fillRect(-w/2, -h, w, h);
      c.fillStyle = '#222'; c.beginPath(); c.arc(-w/2+12, -h/2, 7, 0, Math.PI*2); c.fill(); break;
    case 'painting':
      c.fillStyle = '#8b5a2b'; c.fillRect(-w/2-2, -h-2, w+4, h+4);
      c.fillStyle = def.color; c.fillRect(-w/2, -h, w, h);
      c.fillStyle = '#ffd60a'; c.beginPath(); c.arc(-w/2+w*0.3, -h+h*0.4, 6, 0, Math.PI*2); c.fill(); break;
    case 'shower':
      c.fillStyle = 'rgba(144,224,239,.3)'; c.fillRect(-w/2, -h, w, h);
      c.fillStyle = '#aaa'; c.fillRect(-3, -h, 6, 6); break;
    case 'clock':
      c.fillStyle = def.color; c.beginPath(); c.arc(0, -h/2, h/2-2, 0, Math.PI*2); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(0, -h/2, h/2-5, 0, Math.PI*2); c.fill();
      c.strokeStyle = '#222'; c.lineWidth=2; c.beginPath(); c.moveTo(0,-h/2); c.lineTo(0,-h+8); c.stroke(); break;
    case 'plant2':
      c.fillStyle = '#666'; c.fillRect(-3, -4, 6, 4);
      c.fillStyle = '#b5651d'; c.fillRect(-w/2, -20, w, 20);
      c.fillStyle = def.color; c.beginPath(); c.arc(0, -28, 12, 0, Math.PI*2); c.fill(); break;
    case 'lamp2':
      c.fillStyle = '#555'; c.fillRect(-4, -6, 8, 6);
      c.fillStyle = '#888'; c.fillRect(-2, -h+14, 4, h-20);
      c.fillStyle = def.color;
      c.beginPath(); c.moveTo(-w/2,-h+14); c.lineTo(w/2,-h+14); c.lineTo(w/2-4,-h); c.lineTo(-w/2+4,-h); c.fill(); break;
  }
  c.restore();
}
