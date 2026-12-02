// Placeholder product "photos", drawn on canvas.
// They stand in for real background-removed packshots (front / back / side) until the
// image pipeline is ready. Each returns a transparent canvas, 512 x 768, hanger included.

export const IMG_W = 512;
export const IMG_H = 768;
const CX = IMG_W / 2;

// ---------- colour helpers ----------
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const t = amt < 0 ? 0 : 255, f = Math.abs(amt);
  r = Math.round((t - r) * f + r); g = Math.round((t - g) * f + g); b = Math.round((t - b) * f + b);
  return `rgb(${r},${g},${b})`;
}
const isLight = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) > 170;
};

function mkCanvas(w = IMG_W, h = IMG_H) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

// mirror a right-half outline (list of [x,y] from neck to hem centre) into a closed path
function symmetricPath(ctx, right) {
  ctx.beginPath();
  ctx.moveTo(CX - (right[0][0] - CX), right[0][1]);
  right.forEach(([x, y]) => ctx.lineTo(x, y));
  for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(CX - (right[i][0] - CX), right[i][1]);
  ctx.closePath();
}

// soft cloth lighting + optional denim twill on whatever has been painted
function finishFabric(ctx, color, { denim = false } = {}) {
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  const g = ctx.createLinearGradient(CX - 200, 0, CX + 200, 0);
  g.addColorStop(0, 'rgba(0,0,0,0.22)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.06)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.10)');
  g.addColorStop(1, 'rgba(0,0,0,0.25)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, IMG_W, IMG_H);
  const v = ctx.createLinearGradient(0, 80, 0, IMG_H);
  v.addColorStop(0, 'rgba(255,255,255,0.05)');
  v.addColorStop(1, 'rgba(0,0,0,0.12)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, IMG_W, IMG_H);
  if (denim) {
    ctx.strokeStyle = 'rgba(255,255,255,0.05)'; ctx.lineWidth = 1;
    for (let i = -IMG_H; i < IMG_W; i += 4) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + IMG_H, IMG_H); ctx.stroke(); }
  }
  // gentle fabric folds
  ctx.strokeStyle = 'rgba(0,0,0,0.06)'; ctx.lineWidth = 6;
  for (const dx of [-60, 25, 80]) {
    ctx.beginPath(); ctx.moveTo(CX + dx, 300); ctx.quadraticCurveTo(CX + dx + 12, 480, CX + dx - 6, 700); ctx.stroke();
  }
  ctx.restore();
}

function seam(ctx, color, dash = [6, 5], width = 2) {
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash(dash);
}
function noDash(ctx) { ctx.setLineDash([]); }

function button(ctx, x, y, r = 7, color = '#e9e4da') {
  ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.arc(x - 2, y, 1.4, 0, Math.PI * 2); ctx.arc(x + 2, y, 1.4, 0, Math.PI * 2); ctx.fill();
}

// ---------- outlines ----------
function topOutline({ sleeve = 'long', hw = 112, len = 560, sw = 128, flare = 0 }) {
  const sy = 104;
  const pts = [[CX + 38, sy - 8], [CX + sw, sy + 10]];
  if (sleeve === 'long') pts.push([CX + sw + 44, sy + 330], [CX + sw + 10, sy + 342], [CX + hw + 4, sy + 120]);
  else if (sleeve === 'short') pts.push([CX + sw + 58, sy + 112], [CX + sw + 26, sy + 140], [CX + hw + 2, sy + 104]);
  else pts.push([CX + hw + 4, sy + 80]); // sleeveless
  pts.push([CX + hw + 6 + flare, len], [CX, len + 6]);
  return pts;
}

function jeansOutline(fit) {
  const hem = { skinny: 30, slim: 40, straight: 52, mom: 46, wide: 62 }[fit] || 48;
  const legX = fit === 'wide' ? 86 : 62;
  return [
    [CX + 104, 112], [CX + 116, 250], [CX + legX + hem, 742], [CX + legX - hem, 742], [CX + 2, 318],
  ];
}
function jeansPath(ctx, fit) {
  const r = jeansOutline(fit);
  ctx.beginPath();
  ctx.moveTo(CX - 104, 112); ctx.lineTo(r[0][0], r[0][1]);
  ctx.quadraticCurveTo(CX + 122, 180, r[1][0], r[1][1]);
  ctx.lineTo(r[2][0], r[2][1]); ctx.lineTo(r[3][0], r[3][1]); ctx.lineTo(r[4][0], r[4][1]);
  ctx.lineTo(CX - (r[3][0] - CX), r[3][1]); ctx.lineTo(CX - (r[2][0] - CX), r[2][1]);
  ctx.lineTo(CX - 116, 250); ctx.quadraticCurveTo(CX - 122, 180, CX - 104, 112);
  ctx.closePath();
}

// ---------- garment painters (draw the garment only, no hanger) ----------
const painters = {
  tee(ctx, p, view) {
    symmetricPath(ctx, topOutline({ sleeve: 'short', hw: 108, len: 470 }));
    ctx.fillStyle = p.color; ctx.fill();
    finishFabric(ctx, p.color);
    neckline(ctx, p, view, 'crew');
    hemStitch(ctx, p, 470);
  },
  sweat(ctx, p, view) {
    symmetricPath(ctx, topOutline({ sleeve: 'long', hw: 118, len: 500 }));
    ctx.fillStyle = p.color; ctx.fill();
    finishFabric(ctx, p.color);
    neckline(ctx, p, view, 'crew');
    rib(ctx, p, 478, 500, 118);
  },
  hoodie(ctx, p, view) {
    if (view === 'front') hood(ctx, p, false);
    symmetricPath(ctx, topOutline({ sleeve: 'long', hw: 120, len: 510 }));
    ctx.fillStyle = p.color; ctx.fill();
    finishFabric(ctx, p.color);
    rib(ctx, p, 488, 510, 120);
    if (view === 'front') {
      ctx.fillStyle = shade(p.color, -0.08);
      ctx.beginPath(); ctx.moveTo(CX - 80, 470); ctx.lineTo(CX - 60, 380); ctx.lineTo(CX + 60, 380); ctx.lineTo(CX + 80, 470); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#eee'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(CX - 18, 120); ctx.lineTo(CX - 22, 230); ctx.moveTo(CX + 18, 120); ctx.lineTo(CX + 22, 230); ctx.stroke();
    } else hood(ctx, p, true);
  },
  shirt(ctx, p, view) {
    symmetricPath(ctx, topOutline({ sleeve: 'long', hw: 116, len: 540 }));
    ctx.fillStyle = p.color; ctx.fill();
    finishFabric(ctx, p.color);
    const line = shade(p.color, -0.18);
    // collar
    ctx.fillStyle = shade(p.color, -0.04);
    ctx.beginPath(); ctx.moveTo(CX - 44, 92); ctx.lineTo(CX, 140); ctx.lineTo(CX - 6, 92); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(CX + 44, 92); ctx.lineTo(CX, 140); ctx.lineTo(CX + 6, 92); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = line; ctx.lineWidth = 2; ctx.stroke();
    if (view === 'front') {
      ctx.strokeStyle = line; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(CX - 10, 140); ctx.lineTo(CX - 10, 540); ctx.moveTo(CX + 10, 140); ctx.lineTo(CX + 10, 540); ctx.stroke();
      for (let y = 170; y < 530; y += 62) button(ctx, CX, y, 5, isLight(p.color) ? '#ddd8cc' : '#f2efe8');
      ctx.strokeRect(CX + 40, 200, 50, 56);
    } else {
      ctx.strokeStyle = line; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(CX - 118, 170); ctx.quadraticCurveTo(CX, 186, CX + 118, 170); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(CX, 178); ctx.lineTo(CX, 240); ctx.stroke();
    }
    // cuffs
    ctx.fillStyle = shade(p.color, -0.06);
    ctx.fillRect(CX + 128 + 18, 410, 30, 34); ctx.fillRect(CX - 128 - 48, 410, 30, 34);
  },
  jacket(ctx, p, view) {
    // denim trucker jacket
    symmetricPath(ctx, topOutline({ sleeve: 'long', hw: 120, len: 440, sw: 132 }));
    ctx.fillStyle = p.color; ctx.fill();
    finishFabric(ctx, p.color, { denim: true });
    const stitch = '#d39a4a';
    ctx.fillStyle = shade(p.color, -0.12);
    ctx.fillRect(CX - 124, 404, 248, 36);
    seam(ctx, stitch);
    ctx.strokeRect(CX - 122, 408, 244, 28);
    if (view === 'front') {
      ctx.beginPath(); ctx.moveTo(CX, 110); ctx.lineTo(CX, 440); ctx.stroke();
      for (const s of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(CX + s * 14, 200); ctx.lineTo(CX + s * 120, 196); ctx.stroke();
        ctx.strokeRect(s > 0 ? CX + 34 : CX - 94, 214, 60, 64);
        ctx.beginPath(); ctx.moveTo(CX + s * 52, 200); ctx.lineTo(CX + s * 52, 404); ctx.stroke();
      }
      noDash(ctx);
      for (let y = 140; y < 420; y += 66) button(ctx, CX + 10, y, 7, '#b9a27a');
      button(ctx, CX + 64, 246, 6, '#b9a27a'); button(ctx, CX - 64, 246, 6, '#b9a27a');
    } else {
      ctx.beginPath(); ctx.moveTo(CX - 122, 210); ctx.lineTo(CX, 236); ctx.lineTo(CX + 122, 210); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(CX - 60, 230); ctx.lineTo(CX - 60, 404); ctx.moveTo(CX + 60, 230); ctx.lineTo(CX + 60, 404); ctx.stroke();
      noDash(ctx);
    }
    collar(ctx, p);
  },
  trench(ctx, p, view) {
    symmetricPath(ctx, topOutline({ sleeve: 'long', hw: 120, len: 700, flare: 26 }));
    ctx.fillStyle = p.color; ctx.fill();
    finishFabric(ctx, p.color);
    const line = shade(p.color, -0.22);
    ctx.fillStyle = shade(p.color, -0.1);
    ctx.fillRect(CX - 128, 330, 256, 26); // belt
    if (view === 'front') {
      ctx.beginPath(); ctx.moveTo(CX + 10, 356); ctx.lineTo(CX + 26, 470); ctx.lineTo(CX + 44, 466); ctx.lineTo(CX + 30, 356); ctx.fill();
      ctx.strokeStyle = line; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(CX - 40, 100); ctx.lineTo(CX + 30, 260); ctx.lineTo(CX + 30, 700); ctx.stroke();
      for (const y of [200, 270, 400, 470]) { button(ctx, CX - 34, y, 6, shade(p.color, -0.3)); button(ctx, CX + 54, y, 6, shade(p.color, -0.3)); }
    } else {
      ctx.strokeStyle = line; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(CX, 356); ctx.lineTo(CX, 704); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(CX - 124, 220); ctx.quadraticCurveTo(CX, 240, CX + 124, 220); ctx.stroke();
    }
    collar(ctx, p);
  },
  puffer(ctx, p, view) {
    symmetricPath(ctx, topOutline({ sleeve: 'long', hw: 128, len: 480, sw: 136 }));
    ctx.fillStyle = p.color; ctx.fill();
    finishFabric(ctx, p.color);
    ctx.save(); ctx.globalCompositeOperation = 'source-atop';
    for (let y = 150; y < 480; y += 52) {
      const g = ctx.createLinearGradient(0, y - 26, 0, y + 26);
      g.addColorStop(0, 'rgba(0,0,0,0.28)'); g.addColorStop(0.5, 'rgba(255,255,255,0.10)'); g.addColorStop(1, 'rgba(0,0,0,0.28)');
      ctx.fillStyle = g; ctx.fillRect(0, y - 26, IMG_W, 52);
    }
    ctx.restore();
    if (view === 'front') {
      ctx.strokeStyle = '#c9ccd1'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(CX, 100); ctx.lineTo(CX, 480); ctx.stroke();
    }
    collar(ctx, p, true);
  },
  dress(ctx, p, view) {
    ctx.beginPath();
    ctx.moveTo(CX - 70, 110); ctx.lineTo(CX - 60, 104); ctx.lineTo(CX - 52, 160);
    ctx.quadraticCurveTo(CX, view === 'front' ? 190 : 170, CX + 52, 160);
    ctx.lineTo(CX + 60, 104); ctx.lineTo(CX + 70, 110); ctx.lineTo(CX + 88, 180);
    ctx.lineTo(CX + 84, 330); ctx.quadraticCurveTo(CX + 150, 520, CX + 168, 720);
    ctx.quadraticCurveTo(CX, 744, CX - 168, 720);
    ctx.quadraticCurveTo(CX - 150, 520, CX - 84, 330); ctx.lineTo(CX - 88, 180); ctx.closePath();
    ctx.fillStyle = p.color; ctx.fill();
    finishFabric(ctx, p.color);
    ctx.strokeStyle = shade(p.color, -0.25); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(CX - 86, 330); ctx.quadraticCurveTo(CX, 344, CX + 86, 330); ctx.stroke();
    // straps up to hanger
    ctx.strokeStyle = p.color; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(CX - 64, 106); ctx.lineTo(CX - 92, 92); ctx.moveTo(CX + 64, 106); ctx.lineTo(CX + 92, 92); ctx.stroke();
  },
  jeans(ctx, p, view) {
    jeansPath(ctx, p.fit);
    ctx.fillStyle = p.color; ctx.fill();
    finishFabric(ctx, p.color, { denim: true });
    // wash fade on thighs
    ctx.save(); ctx.globalCompositeOperation = 'source-atop';
    for (const s of [-1, 1]) {
      const g = ctx.createRadialGradient(CX + s * 62, 400, 10, CX + s * 62, 400, 110);
      g.addColorStop(0, 'rgba(255,255,255,0.22)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 250, IMG_W, 330);
    }
    ctx.restore();
    const stitch = '#d39a4a';
    ctx.fillStyle = shade(p.color, -0.1); ctx.fillRect(CX - 106, 112, 212, 30);
    seam(ctx, stitch);
    ctx.beginPath(); ctx.moveTo(CX - 104, 140); ctx.lineTo(CX + 104, 140); ctx.stroke();
    if (view === 'front') {
      ctx.beginPath(); ctx.moveTo(CX + 4, 142); ctx.lineTo(CX + 4, 250); ctx.quadraticCurveTo(CX + 4, 274, CX - 18, 280); ctx.stroke();
      for (const s of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(CX + s * 104, 200); ctx.quadraticCurveTo(CX + s * 56, 196, CX + s * 48, 142); ctx.stroke();
      }
      noDash(ctx);
      button(ctx, CX, 127, 8, '#b9a27a');
    } else {
      ctx.beginPath(); ctx.moveTo(CX - 110, 190); ctx.lineTo(CX, 214); ctx.lineTo(CX + 110, 190); ctx.stroke();
      for (const s of [-1, 1]) {
        const x0 = CX + s * 66;
        ctx.beginPath();
        ctx.moveTo(x0 - 38, 232); ctx.lineTo(x0 + 38, 232); ctx.lineTo(x0 + 34, 310); ctx.lineTo(x0, 326); ctx.lineTo(x0 - 34, 310); ctx.closePath(); ctx.stroke();
      }
      noDash(ctx);
      ctx.fillStyle = '#7a5b3a'; ctx.fillRect(CX + 60, 118, 46, 20); // leather patch
    }
    // belt loops
    ctx.fillStyle = shade(p.color, -0.18);
    for (const x of [-90, -40, 40, 90]) ctx.fillRect(CX + x - 4, 108, 8, 38);
  },
};

function neckline(ctx, p, view, kind) {
  ctx.fillStyle = shade(p.color, -0.12);
  ctx.beginPath();
  if (view === 'front') { ctx.moveTo(CX - 40, 96); ctx.quadraticCurveTo(CX, 150, CX + 40, 96); ctx.quadraticCurveTo(CX, 132, CX - 40, 96); }
  else { ctx.moveTo(CX - 40, 96); ctx.quadraticCurveTo(CX, 116, CX + 40, 96); ctx.quadraticCurveTo(CX, 106, CX - 40, 96); }
  ctx.fill();
}
function hemStitch(ctx, p, y) {
  seam(ctx, shade(p.color, -0.2), [5, 4], 1.5);
  ctx.beginPath(); ctx.moveTo(CX - 110, y - 12); ctx.lineTo(CX + 110, y - 12); ctx.stroke();
  noDash(ctx);
}
function rib(ctx, p, y0, y1, hw) {
  ctx.fillStyle = shade(p.color, -0.08); ctx.fillRect(CX - hw - 4, y0, 2 * hw + 8, y1 - y0 + 4);
  ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.lineWidth = 1;
  for (let x = CX - hw; x < CX + hw; x += 6) { ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y1 + 4); ctx.stroke(); }
}
function hood(ctx, p, back) {
  ctx.fillStyle = shade(p.color, back ? -0.06 : -0.15);
  ctx.beginPath();
  if (back) { ctx.moveTo(CX - 70, 100); ctx.quadraticCurveTo(CX - 84, 260, CX, 290); ctx.quadraticCurveTo(CX + 84, 260, CX + 70, 100); }
  else { ctx.moveTo(CX - 74, 104); ctx.quadraticCurveTo(CX, 40, CX + 74, 104); ctx.quadraticCurveTo(CX, 150, CX - 74, 104); }
  ctx.closePath(); ctx.fill();
}
function collar(ctx, p, stand = false) {
  ctx.fillStyle = shade(p.color, -0.1);
  ctx.beginPath();
  if (stand) { ctx.moveTo(CX - 50, 84); ctx.lineTo(CX + 50, 84); ctx.lineTo(CX + 46, 116); ctx.lineTo(CX - 46, 116); }
  else { ctx.moveTo(CX - 50, 92); ctx.lineTo(CX - 74, 150); ctx.lineTo(CX - 8, 130); ctx.lineTo(CX + 8, 130); ctx.lineTo(CX + 74, 150); ctx.lineTo(CX + 50, 92); }
  ctx.closePath(); ctx.fill();
}

// ---------- hangers ----------
function drawHanger(ctx, kind, view) {
  ctx.save();
  // chrome hook: its arc sits over the 3D rail (scene.js lines it up)
  ctx.strokeStyle = '#6f7378'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(CX, 46); ctx.lineTo(CX, 22); ctx.arc(CX - 12, 22, 12, 0, Math.PI, true); ctx.stroke();
  if (view === 'side') { ctx.strokeStyle = '#b48a5a'; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(CX, 46); ctx.lineTo(CX, 104); ctx.stroke(); ctx.restore(); return; }
  if (kind === 'clip') {
    ctx.strokeStyle = '#2a2c30'; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(CX - 120, 70); ctx.lineTo(CX + 120, 70); ctx.stroke();
    ctx.fillStyle = '#3a3c40';
    for (const x of [-96, 96]) ctx.fillRect(CX + x - 10, 70, 20, 52);
    ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(CX, 46); ctx.lineTo(CX, 70); ctx.stroke();
  } else {
    // wooden hanger
    ctx.strokeStyle = '#b48a5a'; ctx.lineWidth = 12;
    ctx.beginPath(); ctx.moveTo(CX - 120, 108); ctx.quadraticCurveTo(CX - 40, 66, CX, 52); ctx.quadraticCurveTo(CX + 40, 66, CX + 120, 108); ctx.stroke();
  }
  ctx.restore();
}

// ---------- public API ----------
function drawGarment(p, view) {
  const c = mkCanvas(); const ctx = c.getContext('2d');
  painters[p.type](ctx, p, view);
  return c;
}

function composeView(p, view) {
  const out = mkCanvas(); const ctx = out.getContext('2d');
  const kind = p.type === 'jeans' ? 'clip' : 'wood';
  const hangerBehind = kind === 'clip' || p.type === 'dress';
  if (view === 'side') {
    const g = drawGarment(p, 'front');
    drawHanger(ctx, kind, 'side');
    const sw = 0.36;
    ctx.save();
    ctx.translate(CX, 0); ctx.scale(sw, 1); ctx.translate(-CX, 0);
    ctx.drawImage(g, 0, 0);
    ctx.restore();
    // darken one side to sell the turn
    ctx.save(); ctx.globalCompositeOperation = 'source-atop';
    const gr = ctx.createLinearGradient(CX - 60, 0, CX + 60, 0);
    gr.addColorStop(0, 'rgba(0,0,0,0.30)'); gr.addColorStop(1, 'rgba(255,255,255,0.05)');
    ctx.fillStyle = gr; ctx.fillRect(0, 100, IMG_W, IMG_H);
    ctx.restore();
    return out;
  }
  if (hangerBehind) drawHanger(ctx, kind, view);
  ctx.drawImage(drawGarment(p, view), 0, 0);
  if (!hangerBehind) drawHanger(ctx, kind, view);
  return out;
}

// blurred dark silhouette used as the soft wall/floor shadow
export function shadowFrom(canvas) {
  const c = mkCanvas(256, 384); const ctx = c.getContext('2d');
  ctx.filter = 'blur(14px)';
  ctx.drawImage(canvas, 28, 24, 200, 336);
  ctx.filter = 'none';
  ctx.globalCompositeOperation = 'source-in';
  // fade towards the bottom: the shadow gets lighter the further it falls from the garment
  const g = ctx.createLinearGradient(0, 0, 0, 384);
  g.addColorStop(0, 'rgba(45,38,30,0.42)'); g.addColorStop(1, 'rgba(45,38,30,0.12)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 384);
  return c;
}

function mirrored(src) {
  const c = mkCanvas(); const m = c.getContext('2d');
  m.translate(IMG_W, 0); m.scale(-1, 1); m.drawImage(src, 0, 0);
  return c;
}

// Placeholder drawings: { front, back, side, sideMirrored } canvases.
export function productViews(p) {
  const front = composeView(p, 'front');
  const back = composeView(p, 'back');
  const side = composeView(p, 'side');
  return { front, back, side, sideMirrored: mirrored(side) };
}

// ---------- real product photos ----------
// Photos live in img/<sku>/front|back|side.(webp|png|jpg|jpeg).
// White or light-grey studio backgrounds are removed automatically; transparent PNG/WebP is used as is.

function loadImage(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

// Flood-fill from the border: near-white, low-saturation pixels connected to the edge become transparent.
// rowBg: model shots have a top-to-bottom studio gradient, so compare each row with its own edge colour.
function removeStudioBackground(canvas, { rowBg = false, tol = 12, islands = false } = {}) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const { width: w, height: h } = canvas;
  const data = ctx.getImageData(0, 0, w, h);
  const px = data.data;
  // already transparent? leave it alone
  const cornerAlpha = [0, (w - 1) * 4, (h - 1) * w * 4, ((h - 1) * w + w - 1) * 4].map((i) => px[i + 3]);
  if (cornerAlpha.some((a) => a < 250)) return;
  // background colour = average of the four corners, or per row from the left and right edges
  const corners = [0, (w - 1) * 4, (h - 1) * w * 4, ((h - 1) * w + w - 1) * 4];
  const flat = [0, 1, 2].map((c) => corners.reduce((s, i) => s + px[i + c], 0) / 4);
  const rows = rowBg ? Array.from({ length: h }, (_, y) => {
    const l = y * w * 4, r = (y * w + w - 1) * 4;
    return [0, 1, 2].map((c) => (px[l + c] + px[r + c]) / 2);
  }) : null;
  const bgAt = (i) => (rows ? rows[((i / 4) / w) | 0] : flat);
  const isBg = (i) => {
    const bg = bgAt(i);
    const dr = px[i] - bg[0], dg = px[i + 1] - bg[1], db = px[i + 2] - bg[2];
    return dr * dr + dg * dg + db * db < tol * tol * 3;
  };
  const seen = new Uint8Array(w * h);
  const stack = [];
  for (let x = 0; x < w; x++) stack.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) stack.push(y * w, y * w + w - 1);
  while (stack.length) {
    const k = stack.pop();
    if (seen[k]) continue;
    seen[k] = 1;
    if (!isBg(k * 4)) continue;
    px[k * 4 + 3] = 0;
    const x = k % w, y = (k / w) | 0;
    if (x > 0) stack.push(k - 1);
    if (x < w - 1) stack.push(k + 1);
    if (y > 0) stack.push(k - w);
    if (y < h - 1) stack.push(k + w);
  }
  // model shots: background seen between the legs or arms is not connected to the border,
  // so remove any large background-coloured island too (small ones may be part of the garment)
  if (islands) {
    const done = new Uint8Array(w * h);
    const ok = (n) => !done[n] && px[n * 4 + 3] !== 0 && isBg(n * 4);
    const comp = [], st = [];
    for (let s = 0; s < w * h; s++) {
      if (!ok(s)) continue;
      comp.length = 0; st.length = 0; st.push(s); done[s] = 1;
      while (st.length) {
        const k = st.pop(); comp.push(k);
        const x = k % w;
        if (x > 0 && ok(k - 1)) { done[k - 1] = 1; st.push(k - 1); }
        if (x < w - 1 && ok(k + 1)) { done[k + 1] = 1; st.push(k + 1); }
        if (k >= w && ok(k - w)) { done[k - w] = 1; st.push(k - w); }
        if (k < w * (h - 1) && ok(k + w)) { done[k + w] = 1; st.push(k + w); }
      }
      if (comp.length > 120) for (const k of comp) px[k * 4 + 3] = 0;
    }
  }
  // peel off the light shadow halo studio shots leave around the garment edge
  const near = (i) => {
    const bg = bgAt(i);
    const dr = px[i] - bg[0], dg = px[i + 1] - bg[1], db = px[i + 2] - bg[2];
    return dr * dr + dg * dg + db * db < 48 * 48 * 3;
  };
  for (let round = 0; round < 8; round++) {
    const peel = [];
    for (let k = 0; k < w * h; k++) {
      if (px[k * 4 + 3] === 0 || !near(k * 4)) continue;
      const x = k % w, y = (k / w) | 0;
      if ((x > 0 && px[(k - 1) * 4 + 3] === 0) || (x < w - 1 && px[(k + 1) * 4 + 3] === 0) ||
          (y > 0 && px[(k - w) * 4 + 3] === 0) || (y < h - 1 && px[(k + w) * 4 + 3] === 0)) peel.push(k);
    }
    if (!peel.length) break;
    for (const k of peel) px[k * 4 + 3] = 0;
  }
  // soften the cut edge: pixels next to removed background get partial alpha
  for (let k = 0; k < w * h; k++) {
    if (px[k * 4 + 3] === 0) continue;
    const x = k % w, y = (k / w) | 0;
    let n = 0;
    if (x > 0 && px[(k - 1) * 4 + 3] === 0) n++;
    if (x < w - 1 && px[(k + 1) * 4 + 3] === 0) n++;
    if (y > 0 && px[(k - w) * 4 + 3] === 0) n++;
    if (y < h - 1 && px[(k + w) * 4 + 3] === 0) n++;
    if (n) px[k * 4 + 3] = Math.round(255 * (1 - n * 0.2));
  }
  ctx.putImageData(data, 0, 0);
}

// fit the cut-out under a hanger on the standard 512 x 768 canvas
// bounding box of visible pixels
function contentBox(canvas) {
  const { width: w, height: h } = canvas;
  const px = canvas.getContext('2d').getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (px[(y * w + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  return x1 < 0 ? { x: 0, y: 0, w, h } : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

function photoView(p, img, view) {
  // cut out at working size, then trim the studio margin
  const ws = Math.min(1, 720 / img.naturalHeight);
  const cut = mkCanvas(Math.round(img.naturalWidth * ws), Math.round(img.naturalHeight * ws));
  cut.getContext('2d', { willReadFrequently: true }).drawImage(img, 0, 0, cut.width, cut.height);
  removeStudioBackground(cut);
  const box = contentBox(cut);
  // fit under the hanger: tops fill most of the width, jeans and long coats are height-bound
  const area = { y: p.type === 'jeans' ? 110 : 92, w: IMG_W - 40, h: IMG_H - (p.type === 'jeans' ? 118 : 100) };
  const s = Math.min(area.w / box.w, area.h / box.h);
  const dw = Math.round(box.w * s), dh = Math.round(box.h * s);
  const out = mkCanvas(); const ctx = out.getContext('2d');
  drawHanger(ctx, p.type === 'jeans' ? 'clip' : 'wood', view === 'side' ? 'side' : 'front');
  ctx.drawImage(cut, box.x, box.y, box.w, box.h, Math.round(CX - dw / 2), area.y, dw, dh);
  return out;
}

// Which photo files exist. The dev server answers /img-index.json; a static host can ship the same file.
let indexPromise;
function photoIndex() {
  indexPromise ??= fetch('img-index.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
  return indexPromise;
}

// Returns real-photo views, or null when the product has no front photo yet.
export async function photoViews(p) {
  const files = (await photoIndex())[p.sku];
  if (!files) return null;
  const pick = (view) => files.find((f) => f.replace(/\.[^.]+$/, '').toLowerCase() === view);
  const load = async (view) => { const f = pick(view); return f ? loadImage(`img/${encodeURIComponent(p.sku)}/${encodeURIComponent(f)}`) : null; };
  const [fi, bi, si] = await Promise.all([load('front'), load('back'), load('side')]);
  if (!fi) return null;
  const front = photoView(p, fi, 'front');
  // only the front is needed for the 3D store; back and side are cut out when first shown (or in idle time)
  let back = null;
  const getBack = () => (back ??= bi ? photoView(p, bi, 'back') : mirrored(front));
  // A real side shot is a model photo from koton.com: no hanger, and no mirrored "other side",
  // because a flipped photo of a person would not be a real view.
  if (si) {
    let side = null;
    return { front, get back() { return getBack(); }, isPhoto: true, get side() { return (side ??= modelView(si, isPale(p.color))); } };
  }
  // no side shot: squeeze the front, as the placeholders do
  const side = mkCanvas(); const ctx = side.getContext('2d');
  drawHanger(ctx, 'wood', 'side');
  ctx.save(); ctx.translate(CX, 0); ctx.scale(0.36, 1); ctx.translate(-CX, 0);
  ctx.drawImage(front, 0, 0, IMG_W, IMG_H, 0, 0, IMG_W, IMG_H);
  ctx.restore();
  return { front, get back() { return getBack(); }, side, sideMirrored: mirrored(side), isPhoto: true };
}

// white or pale garments can match the studio grey, so their background islands are left in
const isPale = (hex) => { const n = parseInt(hex.slice(1), 16); return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 215; };

// Model photo: cut the person out of the studio gradient and fit them full height.
function modelView(img, light) {
  const ws = Math.min(1, 780 / img.naturalHeight);
  const cut = mkCanvas(Math.round(img.naturalWidth * ws), Math.round(img.naturalHeight * ws));
  cut.getContext('2d', { willReadFrequently: true }).drawImage(img, 0, 0, cut.width, cut.height);
  removeStudioBackground(cut, { rowBg: true, tol: 10, islands: !light });
  const box = contentBox(cut);
  const area = { y: 16, w: IMG_W - 40, h: IMG_H - 32 };
  const s = Math.min(area.w / box.w, area.h / box.h);
  const dw = Math.round(box.w * s), dh = Math.round(box.h * s);
  const out = mkCanvas();
  out.getContext('2d').drawImage(cut, box.x, box.y, box.w, box.h, Math.round(CX - dw / 2), area.y + area.h - dh, dw, dh);
  return out;
}

// Runway figure for "Kombini Dene": a koton.com model photo cut out of its studio background and
// stood on the bottom edge of a 9:16 canvas (feet on the floor line), as a PNG blob URL.
// Returns null when the photo cannot be loaded.
export async function lookCutout(url, garmentColor) {
  const img = await loadImage(url);
  if (!img) return null;
  const ws = Math.min(1, 1000 / img.naturalHeight);
  const cut = mkCanvas(Math.round(img.naturalWidth * ws), Math.round(img.naturalHeight * ws));
  cut.getContext('2d', { willReadFrequently: true }).drawImage(img, 0, 0, cut.width, cut.height);
  removeStudioBackground(cut, { rowBg: true, tol: 10, islands: !isPale(garmentColor) });
  const box = contentBox(cut);
  const W = 576, H = 1024;
  const s = Math.min((W * 0.96) / box.w, (H * 0.97) / box.h);
  const dw = Math.round(box.w * s), dh = Math.round(box.h * s);
  const out = mkCanvas(W, H);
  out.getContext('2d').drawImage(cut, box.x, box.y, box.w, box.h, Math.round((W - dw) / 2), H - dh, dw, dh);
  const blob = await new Promise((r) => out.toBlob(r, 'image/png'));
  return blob ? URL.createObjectURL(blob) : out.toDataURL('image/png');
}
