// The 3D room: walls, rails, denim wall, signage, products and the camera rig.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { IMG_W, IMG_H, shadowFrom } from './garments.js';

const WALL_Z = -6;
const RAIL_Y = 2.35;
const RAIL_Z = -5.45;

export const ZONE_VIEWS = {
  store: { target: new THREE.Vector3(0, 2.6, WALL_Z), fitW: 24, fitH: 6.4, maxDist: 18 },
  kadin: { target: new THREE.Vector3(-8.5, 2.0, RAIL_Z), fitW: 5.0, fitH: 4.2, maxDist: 8.5 },
  erkek: { target: new THREE.Vector3(0, 2.0, RAIL_Z), fitW: 5.0, fitH: 4.2, maxDist: 8.5 },
  denim: { target: new THREE.Vector3(8.5, 2.55, WALL_Z), fitW: 6.2, fitH: 5.0, maxDist: 9.5 },
};
const SECTION_X = { kadin: -8.5, erkek: 0, denim: 8.5 };

// ---------- canvas texture helpers ----------
function canvasTex(w, h, draw, { repeat, srgb = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  t.anisotropy = 8;
  return t;
}

function textPlane(text, { width, height, font, color = '#16181b', bg = null, px = 256, align = 'center', sub = null, subFont = null }) {
  const w = Math.round(px * width), h = Math.round(px * height);
  const tex = canvasTex(w, h, (ctx) => {
    if (bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h); }
    ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
    ctx.font = font.replace('{s}', Math.round(h * (sub ? 0.46 : 0.62)));
    const x = align === 'center' ? w / 2 : h * 0.3;
    ctx.fillText(text, x, sub ? h * 0.42 : h * 0.54);
    if (sub) {
      ctx.globalAlpha = 0.7;
      ctx.font = subFont.replace('{s}', Math.round(h * 0.14));
      ctx.fillText(sub, x, h * 0.78);
    }
  });
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: !bg, alphaTest: bg ? 0 : 0.02, depthWrite: !!bg, toneMapped: false });
  return new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
}

// ---------- room ----------
function buildRoom(scene) {
  const wallMat = new THREE.MeshStandardMaterial({
    color: '#f1eee8', roughness: 0.95,
    map: canvasTex(128, 128, (ctx, w, h) => {
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(60,50,40,0.2)';
      ctx.beginPath(); ctx.arc(w / 2, h / 2, 3, 0, Math.PI * 2); ctx.fill();
    }, { repeat: [120, 24] }),
  });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(34, 6.5), wallMat);
  back.position.set(0, 3.25, WALL_Z);
  scene.add(back);
  for (const s of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.PlaneGeometry(40, 6.5), wallMat);
    side.rotation.y = -s * Math.PI / 2;
    side.position.set(s * 17, 3.25, 14);
    scene.add(side);
  }
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(34, 40),
    new THREE.MeshStandardMaterial({
      color: '#d8d2c8', roughness: 0.35, metalness: 0.05, transparent: true, opacity: 1,
      // the polished floor shows a faint reflection near the wall that fades out towards the viewer
      alphaMap: canvasTex(4, 256, (ctx, w, h) => {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, 'rgb(222,222,222)'); g.addColorStop(0.22, 'rgb(250,250,250)'); g.addColorStop(0.4, '#fff');
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      }, { srgb: false }),
      map: canvasTex(512, 512, (ctx, w, h) => {
        ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 2200; i++) {
          ctx.fillStyle = `rgba(0,0,0,${Math.random() * 0.035})`;
          ctx.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 3, 2 + Math.random() * 3);
        }
        ctx.strokeStyle = 'rgba(0,0,0,0.06)'; ctx.lineWidth = 2; ctx.strokeRect(0, 0, w, h);
      }, { repeat: [12, 14] }),
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, 14);
  scene.add(floor);
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(34, 40), new THREE.MeshStandardMaterial({ color: '#efebe4', roughness: 1 }));
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, 6.5, 14);
  scene.add(ceiling);
  const base = new THREE.Mesh(new THREE.BoxGeometry(34, 0.14, 0.04), new THREE.MeshStandardMaterial({ color: '#d9d3c9', roughness: 0.8 }));
  base.position.set(0, 0.07, WALL_Z + 0.02);
  scene.add(base);

  // soft "track light" pools on the back wall
  const glowTex = canvasTex(256, 256, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h * 0.1, 4, w / 2, h * 0.35, w * 0.55);
    g.addColorStop(0, 'rgba(255,246,228,0.55)'); g.addColorStop(1, 'rgba(255,246,228,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  });
  for (const x of [-8.5, 0, 8.5]) {
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(7, 6), new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, depthWrite: false, toneMapped: false }));
    glow.position.set(x, 3.4, WALL_Z + 0.01);
    scene.add(glow);
  }
  // track rail on the ceiling line
  const track = new THREE.Mesh(new THREE.BoxGeometry(30, 0.06, 0.06), new THREE.MeshStandardMaterial({ color: '#222', roughness: 0.4 }));
  track.position.set(0, 6.2, -3.6);
  scene.add(track);
  for (const x of [-10, -7, -1.5, 1.5, 7, 10]) {
    const spot = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.3, 16), new THREE.MeshStandardMaterial({ color: '#1c1c1c', roughness: 0.35 }));
    spot.position.set(x, 6.0, -3.6); spot.rotation.x = 0.6;
    scene.add(spot);
  }
}

// Koton's own logo (brand/koton-logo.svg, from koton.com) drawn onto a plane once the SVG has loaded
function logoPlane(src, width) {
  const ratio = 171.1 / 35.6; // the SVG's viewBox
  const c = document.createElement('canvas'); c.width = 1600; c.height = Math.round(1600 / ratio);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const img = new Image();
  img.onload = () => { c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); tex.needsUpdate = true; };
  img.src = src;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, width / ratio), mat);
  mesh.renderOrder = 2; // draw over the soft light pools on the wall
  return mesh;
}

function buildSignage(scene) {
  const word = logoPlane('brand/koton-logo.svg', 3.3);
  word.position.set(0, 5.55, WALL_Z + 0.02);
  scene.add(word);
  const tag = textPlane('SANAL MAĞAZA', { width: 2.2, height: 0.22, font: '500 {s}px Inter, Arial, sans-serif', color: '#6b6258', px: 300 });
  tag.position.set(0, 5.0, WALL_Z + 0.02);
  scene.add(tag);

  // section lettering on the wall (denim gets its own on the panel)
  for (const [id, label] of [['kadin', 'KADIN'], ['erkek', 'ERKEK']]) {
    const t = textPlane(label, { width: 2.2, height: 0.42, font: '800 {s}px Archivo, Arial Black, sans-serif', px: 300 });
    t.position.set(SECTION_X[id], 3.5, WALL_Z + 0.02);
    scene.add(t);
  }
  // posters between sections
  const posters = [
    { x: -4.25, draw: (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#c86a4a'); g.addColorStop(1, '#6e2f24');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#f7efe6'; ctx.font = '800 64px Archivo, Arial Black, sans-serif'; ctx.textAlign = 'left';
      ctx.fillText('YENİ', 36, 120); ctx.fillText('SEZON', 36, 186);
      ctx.font = '500 22px Inter, Arial, sans-serif'; ctx.globalAlpha = 0.85;
      ctx.fillText('İlkbahar / Yaz 2027', 38, 230);
      ctx.globalAlpha = 1; ctx.fillRect(36, h - 70, 60, 4);
      ctx.font = '600 20px Inter, Arial, sans-serif'; ctx.fillText('Kadın · Erkek · Denim', 36, h - 36);
    } },
    { x: 4.25, draw: (ctx, w, h) => {
      ctx.fillStyle = '#233a63'; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(255,255,255,0.05)';
      for (let i = -h; i < w; i += 5) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + h, h); ctx.stroke(); }
      ctx.fillStyle = '#f2ede4'; ctx.font = '800 52px Archivo, Arial Black, sans-serif'; ctx.textAlign = 'left';
      ctx.fillText('JEAN', 36, 110); ctx.fillText('REHBERİ', 36, 168);
      ctx.font = '500 21px Inter, Arial, sans-serif';
      const rows = [['Skinny', 'dar paça'], ['Slim', 'ince, rahat'], ['Straight', 'düz kesim'], ['Mom', 'yüksek bel'], ['Wide Leg', 'geniş paça']];
      rows.forEach(([a, b], i) => {
        const y = 240 + i * 46;
        ctx.globalAlpha = 1; ctx.fillText(a, 38, y);
        ctx.globalAlpha = 0.65; ctx.fillText(b, 180, y);
        ctx.globalAlpha = 0.2; ctx.fillRect(38, y + 14, w - 76, 1);
      });
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#d39a4a'; ctx.fillRect(36, h - 70, 60, 4);
    } },
  ];
  for (const p of posters) {
    const tex = canvasTex(400, 600, p.draw);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.22, 0.04), new THREE.MeshStandardMaterial({ color: '#1a1a1a', roughness: 0.5 }));
    frame.position.set(p.x, 2.35, WALL_Z + 0.03);
    scene.add(frame);
    const poster = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.1), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    poster.position.set(p.x, 2.35, WALL_Z + 0.055);
    scene.add(poster);
  }
}

function buildRail(scene, x, len) {
  const metal = new THREE.MeshStandardMaterial({ color: '#2a2b2e', roughness: 0.25, metalness: 0.9 });
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, len, 16), metal);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(x, RAIL_Y, RAIL_Z);
  scene.add(bar);
  for (const s of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, Math.abs(WALL_Z - RAIL_Z), 12), metal);
    arm.rotation.x = Math.PI / 2;
    arm.position.set(x + s * (len / 2 - 0.05), RAIL_Y, (WALL_Z + RAIL_Z) / 2);
    scene.add(arm);
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 20), metal);
    plate.rotation.x = Math.PI / 2;
    plate.position.set(x + s * (len / 2 - 0.05), RAIL_Y, WALL_Z + 0.01);
    scene.add(plate);
  }
}

function buildDenimWall(scene) {
  const x = SECTION_X.denim;
  const panelTex = canvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#1e2f52'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { ctx.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.08)'; const x = Math.random() * w, y = Math.random() * h; ctx.fillRect(x, y, 3, 1); }
  }, { repeat: [3, 3] });
  const panel = new THREE.Mesh(new THREE.BoxGeometry(6.2, 6.2, 0.08), new THREE.MeshStandardMaterial({ map: panelTex, roughness: 0.95 }));
  panel.position.set(x, 3.4, WALL_Z + 0.04);
  scene.add(panel);
  // copper stitch border
  const stitch = new THREE.LineDashedMaterial({ color: '#d39a4a', dashSize: 0.06, gapSize: 0.04 });
  const hw = 3.0, hh = 3.0, z = WALL_Z + 0.09;
  const pts = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh], [-hw, -hh]].map(([a, b]) => new THREE.Vector3(x + a, 3.4 + b, z));
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), stitch);
  line.computeLineDistances();
  scene.add(line);
  const label = textPlane('DENIM', { width: 2.4, height: 0.5, font: '800 {s}px Archivo, Arial Black, sans-serif', color: '#f2ede4', px: 300 });
  label.position.set(x, 4.22, WALL_Z + 0.1);
  scene.add(label);
}


// ---------- products ----------
// Hanger hook in the product image: arc centre 22px below the top of a 768px-tall view.
const HOOK_Y = 22 / IMG_H;
const REST_TURN = -0.9;   // garments on a rail hang turned, like in a real shop
const RAIL_SPACING = 0.46;
const SPREAD = 0.34;      // how far neighbours slide apart for the garment facing you

function productMesh(views, width, height) {
  const tex = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const geo = new THREE.PlaneGeometry(width, height);
  geo.translate(0, -height / 2, 0); // pivot at the top edge (hook line)
  const mat = new THREE.MeshBasicMaterial({ map: tex(views.front), alphaTest: 0.5, side: THREE.DoubleSide, toneMapped: false, color: new THREE.Color(0.96, 0.96, 0.96) });
  const mesh = new THREE.Mesh(geo, mat);

  // long soft shadow falling down the wall, as from track lights above and in front
  const shGeo = new THREE.PlaneGeometry(width * 1.08, height * 1.3);
  shGeo.translate(0, -height * 0.65, 0);
  const shadow = new THREE.Mesh(shGeo, new THREE.MeshBasicMaterial({ map: tex(shadowFrom(views.front)), transparent: true, opacity: 0.75, depthWrite: false, toneMapped: false }));
  return { mesh, shadow };
}

function placeProducts(scene, products, viewsBySku) {
  const items = [];
  const byZone = { kadin: [], erkek: [], denim: [] };
  products.forEach((p) => byZone[p.zone].push(p));
  const aspect = IMG_W / IMG_H;

  for (const zone of ['kadin', 'erkek']) {
    const list = byZone[zone];
    const len = (list.length - 1) * RAIL_SPACING + 2 * SPREAD + 1.1;
    buildRail(scene, SECTION_X[zone], len);
    list.forEach((p, i) => {
      const h = 1.55, w = h * aspect;
      const { mesh, shadow } = productMesh(viewsBySku[p.sku], w, h);
      const holder = new THREE.Group();
      const x = SECTION_X[zone] + (i - (list.length - 1) / 2) * RAIL_SPACING;
      holder.position.set(x, RAIL_Y + HOOK_Y * h, RAIL_Z);
      holder.add(mesh);
      mesh.rotation.y = REST_TURN;
      shadow.position.set(x, RAIL_Y - 0.1, WALL_Z + 0.015);
      scene.add(holder, shadow);
      mesh.userData.sku = p.sku;
      items.push({ p, mesh, holder, shadow, rail: zone, index: i, baseX: x, baseZ: RAIL_Z, h, w,
        cur: { off: 0, turn: REST_TURN, z: 0 }, phase: Math.random() * 6.28 });
    });
  }

  buildDenimWall(scene);
  byZone.denim.forEach((p, i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const h = 1.32, w = h * aspect;
    const x = SECTION_X.denim + (col - 1) * 1.75;
    const hookY = row === 0 ? 3.82 : 2.12;
    const z = WALL_Z + 0.22;
    const hook = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.2, 10), new THREE.MeshStandardMaterial({ color: '#b07a3c', metalness: 0.8, roughness: 0.3 }));
    hook.rotation.x = Math.PI / 2;
    hook.position.set(x, hookY + 0.04, WALL_Z + 0.16);
    scene.add(hook);
    const { mesh, shadow } = productMesh(viewsBySku[p.sku], w, h);
    const holder = new THREE.Group();
    holder.position.set(x, hookY + 0.04, z);
    holder.add(mesh);
    shadow.position.set(x, hookY - 0.06, WALL_Z + 0.09);
    shadow.scale.set(0.92, 0.75, 1);
    scene.add(holder, shadow);
    mesh.userData.sku = p.sku;
    items.push({ p, mesh, holder, shadow, rail: null, index: i, baseX: x, baseZ: z, h, w,
      cur: { off: 0, turn: 0, z: 0 }, phase: Math.random() * 6.28 });
  });
  return items;
}

// ---------- motion helpers (frame-rate independent) ----------
const damp = (a, b, lambda, dt) => a + (b - a) * (1 - Math.exp(-lambda * dt));
// critically damped spring: eases in and out, and can be re-targeted mid-move without a jolt
function smoothDamp(cur, target, vel, smoothTime, dt) {
  const omega = 2 / Math.max(0.0001, smoothTime);
  const x = omega * dt;
  const exp = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  for (const k of ['x', 'y', 'z']) {
    const change = cur[k] - target[k];
    const temp = (vel[k] + omega * change) * dt;
    vel[k] = (vel[k] - omega * temp) * exp;
    cur[k] = target[k] + (change + temp) * exp;
  }
}

// ---------- camera rig ----------
function viewFor(zoneId, camera, panX = 0) {
  const v = ZONE_VIEWS[zoneId];
  const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const hDist = v.fitH / 2 / tanV;
  const wDist = v.fitW / 2 / (tanV * camera.aspect);
  // portrait phones: frame by height and let the visitor swipe sideways instead of shrinking everything
  const portrait = camera.aspect < 0.9;
  const dist = portrait
    ? Math.min(zoneId === 'store' ? 11 : v.maxDist, Math.max(hDist, wDist * 0.45))
    : Math.min(v.maxDist, Math.max(hDist, wDist));
  const visibleW = 2 * dist * tanV * camera.aspect;
  const panLimit = Math.max(0, (v.fitW - visibleW) / 2);
  const px = THREE.MathUtils.clamp(panX, -panLimit, panLimit);
  const target = v.target.clone(); target.x += px;
  const pos = new THREE.Vector3(target.x, target.y + (zoneId === 'store' ? -0.35 : 0.05), target.z + dist);
  return { pos, target, panLimit, visibleW, dist, panX: px };
}

export function createStore(canvas, products, viewsBySku, { onProductClick, onZoneChange, onHover }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#e8e4dd');
  scene.fog = new THREE.Fog('#e8e4dd', 18, 40);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.add(new THREE.HemisphereLight('#fffaf0', '#cfc6b8', 0.9));
  const key = new THREE.DirectionalLight('#fff4e2', 1.2);
  key.position.set(4, 8, 6);
  scene.add(key);

  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);

  buildRoom(scene);
  buildSignage(scene);
  const items = placeProducts(scene, products, viewsBySku);
  const pickables = items.map((it) => it.mesh);
  const itemBySku = Object.fromEntries(items.map((it) => [it.p.sku, it]));
  const meshBySku = Object.fromEntries(items.map((it) => [it.p.sku, it.mesh]));

  // floor reflection: a low-resolution mirror under a translucent floor, so it reads soft and faint
  const reflector = new Reflector(new THREE.PlaneGeometry(34, 16), {
    textureWidth: 256, textureHeight: 256, clipBias: 0.003, color: new THREE.Color('#a49d93'),
  });
  reflector.rotation.x = -Math.PI / 2;
  reflector.position.set(0, -0.002, WALL_Z + 8);
  scene.add(reflector);

  // state
  let zone = 'store';
  let panTarget = 0;
  let hovered = null;   // item under the mouse
  let focused = null;   // item open in the product view
  let focusedAt = 0;
  let paused = false;
  let smoothTime = 0.5;
  let started = false;
  const camPos = new THREE.Vector3(), camVel = new THREE.Vector3();
  const look = new THREE.Vector3(), lookVel = new THREE.Vector3();
  const parallax = new THREE.Vector2(), parallaxCur = new THREE.Vector2();

  function desired() {
    if (focused) {
      const it = focused;
      // wide screens put the product photo left of the panel; phones put it on top
      const portrait = window.innerWidth <= 820;
      const x = it.baseX + it.cur.off - (portrait ? 0 : 0.35);
      const cy = it.holder.position.y - it.h * 0.48;
      const tz = it.baseZ;
      return { pos: new THREE.Vector3(x, cy + 0.05, tz + (portrait ? 3.4 : 2.5)), target: new THREE.Vector3(x, cy, tz) };
    }
    const v = viewFor(zone, camera, panTarget);
    panTarget = v.panX;
    return v;
  }

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    reflector.getRenderTarget().setSize(Math.round(w * renderer.getPixelRatio() * 0.5), Math.round(h * renderer.getPixelRatio() * 0.5));
  }

  function goTo(z, { duration = 1100 } = {}) {
    if (z !== zone) { zone = z; panTarget = 0; }
    smoothTime = duration / 2400;
    onZoneChange?.(z);
  }

  function focusSku(sku) {
    const it = itemBySku[sku];
    if (!it) return;
    if (zone !== it.p.zone) { zone = it.p.zone; panTarget = 0; onZoneChange?.(zone); }
    focused = it; focusedAt = performance.now(); smoothTime = 0.42;
  }
  function unfocus() { focused = null; smoothTime = 0.5; }

  // pointer: drag to pan (with a little inertia), click to pick
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let down = null;
  function pick(e) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(pickables, false)[0]?.object;
    return hit ? itemBySku[hit.userData.sku] : null;
  }
  function setHovered(it) {
    if (it === hovered) return;
    hovered = it;
    canvas.style.cursor = it ? 'pointer' : 'grab';
    onHover?.(it ? it.p : null);
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (paused) return;
    down = { x: e.clientX, pan: panTarget, moved: false, lastX: e.clientX, lastT: performance.now(), vel: 0 };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (paused) return;
    const r = canvas.getBoundingClientRect();
    parallax.set(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1);
    if (down) {
      const dx = e.clientX - down.x;
      if (Math.abs(dx) > 6 && !down.moved) { down.moved = true; setHovered(null); }
      if (down.moved) {
        const perPx = viewFor(zone, camera, 0).visibleW / r.width;
        const now = performance.now();
        down.vel = 0.7 * down.vel + 0.3 * ((e.clientX - down.lastX) * perPx / Math.max(1, now - down.lastT));
        down.lastX = e.clientX; down.lastT = now;
        panTarget = down.pan - dx * perPx;
        smoothTime = 0.12;
      }
    } else if (e.pointerType === 'mouse') {
      setHovered(pick(e));
    }
  });
  canvas.addEventListener('pointerup', (e) => {
    if (paused || !down) return;
    const d = down; down = null;
    if (d.moved) {
      // fling: keep travelling a little in the swipe direction, then settle
      if (performance.now() - d.lastT < 80) panTarget -= d.vel * 240;
      smoothTime = 0.38;
      return;
    }
    const hit = pick(e);
    if (!hit) return;
    if (zone !== hit.p.zone) goTo(hit.p.zone);
    else onProductClick?.(hit.p);
  });
  canvas.addEventListener('pointerleave', () => { setHovered(null); parallax.set(0, 0); });

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const labelPos = new THREE.Vector3();
  const labelEl = document.getElementById('hover-label');
  const offset = new THREE.Vector3();
  const clock = new THREE.Clock();
  let last = performance.now();

  function frame(now) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
    const t = clock.getElapsedTime();
    const k = reduceMotion ? 60 : 7;

    // garments: the hovered or focused one turns to face you and its neighbours slide apart
    const lead = focused || hovered;
    for (const it of items) {
      let off = 0, turn = it.rail ? REST_TURN : 0, z = 0;
      if (lead && lead.p.zone === it.p.zone) {
        if (lead === it) { turn = 0; z = it.rail ? 0.16 : 0.1; }
        else if (it.rail) off = Math.sign(it.index - lead.index) * SPREAD;
      }
      it.cur.off = damp(it.cur.off, off, k, dt);
      it.cur.turn = damp(it.cur.turn, turn, k * 0.85, dt);
      it.cur.z = damp(it.cur.z, z, k, dt);
      // the open product is shown as a photo in front, so its 3D copy steps aside once the photo is in
      it.mesh.visible = it.shadow.visible = !(it === focused && now - focusedAt > 260);
      it.holder.position.x = it.baseX + it.cur.off;
      it.holder.position.z = it.baseZ + it.cur.z;
      it.mesh.rotation.y = it.cur.turn + (reduceMotion ? 0 : Math.sin(t * 0.6 + it.phase) * 0.02);
      it.mesh.rotation.z = reduceMotion ? 0 : Math.sin(t * 0.9 + it.phase) * 0.006;
      // the wall shadow follows the garment and narrows as it turns
      const face = Math.abs(Math.cos(it.mesh.rotation.y));
      it.shadow.position.x = it.holder.position.x + 0.05;
      it.shadow.scale.x = (it.rail ? 1 : 0.92) * (0.3 + 0.7 * face);
      it.shadow.material.opacity = Math.max(0.3, 0.5 + 0.25 * face - it.cur.z * 1.5);
    }

    // camera follows its goal on a spring
    const goal = desired();
    if (!started) { camPos.copy(goal.pos); look.copy(goal.target); started = true; }
    const st = reduceMotion ? 0.001 : smoothTime;
    smoothDamp(camPos, goal.pos, camVel, st, dt);
    smoothDamp(look, goal.target, lookVel, st, dt);
    parallaxCur.x = damp(parallaxCur.x, paused || reduceMotion ? 0 : parallax.x, 2.5, dt);
    parallaxCur.y = damp(parallaxCur.y, paused || reduceMotion ? 0 : parallax.y, 2.5, dt);
    camera.position.copy(camPos).add(offset.set(parallaxCur.x * 0.14, -parallaxCur.y * 0.07, 0));
    camera.lookAt(look);

    if (labelEl) {
      if (hovered && !paused) {
        labelPos.set(hovered.holder.position.x, hovered.holder.position.y - hovered.h * 0.97, hovered.holder.position.z).project(camera);
        const r = canvas.getBoundingClientRect();
        labelEl.style.transform = `translate(${Math.round((labelPos.x * 0.5 + 0.5) * r.width)}px, ${Math.round((-labelPos.y * 0.5 + 0.5) * r.height)}px) translate(-50%, 0)`;
        labelEl.classList.add('on');
      } else labelEl.classList.remove('on');
    }

    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }

  window.addEventListener('resize', resize);
  resize();
  requestAnimationFrame(frame);

  return {
    goTo,
    focusSku,
    unfocus,
    get zone() { return zone; },
    setPaused(v) { paused = v; down = null; setHovered(null); canvas.style.cursor = v ? 'default' : 'grab'; },
    meshBySku,
  };
}
