import { PRODUCTS, ZONES, CATEGORY_LABEL, LOOKS, TRYON, formatTRY } from './products.js';
import { createTryLook } from './looks.js';
import { createTryOn } from './tryon.js';
import { productViews, photoViews } from './garments.js';
import { createStore } from './scene.js';

const $ = (id) => document.getElementById(id);
const loader = $('loader');

// ---------- cart (browser only in the prototype; Phase 2 posts to the koton.com cart API) ----------
const CART_KEY = 'koton-vs-cart';
let cart = [];
try { cart = JSON.parse(localStorage.getItem(CART_KEY)) || []; } catch { cart = []; }
const saveCart = () => { try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch { /* storage blocked */ } };
const bySku = Object.fromEntries([...PRODUCTS, ...TRYON].map((p) => [p.sku, p]));
const unitPrice = (p) => p.salePrice ?? p.price;

let toastTimer;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2400);
}

function addToCart(p, size, { quiet = false } = {}) {
  const line = cart.find((l) => l.sku === p.sku && l.size === size);
  const stock = p.stock[p.sizes.indexOf(size)];
  if (line) {
    if (line.qty >= stock) return toast(`${size} bedeninde stokta ${stock} adet var`);
    line.qty++;
  } else cart.push({ sku: p.sku, size, qty: 1 });
  saveCart(); renderCart();
  const badge = $('cart-count');
  badge.classList.remove('bump'); void badge.offsetWidth; badge.classList.add('bump');
  if (!quiet) toast(`Sepete eklendi · ${p.name}, ${size}`);
  tryLook?.refreshCount();
  tryOn?.refreshCount();
}

const thumbCache = {};
function thumbURL(sku) {
  if (thumbCache[sku]) return thumbCache[sku];
  if (bySku[sku]?.thumb) return bySku[sku].thumb; // try-on demo jackets ship their own thumbnail
  const c = document.createElement('canvas'); c.width = 128; c.height = 192;
  c.getContext('2d').drawImage(VIEWS[sku].front, 0, 0, 128, 192);
  return (thumbCache[sku] = c.toDataURL());
}

function renderCart() {
  const count = cart.reduce((n, l) => n + l.qty, 0);
  $('cart-count').hidden = count === 0;
  $('cart-count').textContent = count;
  const lines = $('cart-lines');
  lines.innerHTML = '';
  if (!cart.length) {
    lines.innerHTML = '<p class="empty">Sepetiniz boş. Mağazada bir ürüne dokunun, bedeninizi seçin ve sepete ekleyin.</p>';
    $('cart-foot').hidden = true;
    return;
  }
  $('cart-foot').hidden = false;
  let subtotal = 0, saving = 0;
  cart.forEach((l, i) => {
    const p = bySku[l.sku];
    if (!p) return; // a line from an older catalogue
    subtotal += unitPrice(p) * l.qty;
    if (p.salePrice) saving += (p.price - p.salePrice) * l.qty;
    const el = document.createElement('div');
    el.className = 'line';
    el.innerHTML = `
      <img alt="" src="${thumbURL(p.sku)}">
      <div>
        <div class="name"></div>
        <div class="meta"></div>
        <div class="qty"><button aria-label="Azalt">−</button><span>${l.qty}</span><button aria-label="Arttır">+</button></div>
      </div>
      <div><div class="amt">${formatTRY(unitPrice(p) * l.qty)}</div><button class="rm">Kaldır</button></div>`;
    el.querySelector('.name').textContent = p.name;
    el.querySelector('.meta').textContent = `${p.colorName} · Beden ${l.size}`;
    const [minus, plus] = el.querySelectorAll('.qty button');
    minus.onclick = () => { l.qty--; if (!l.qty) cart.splice(i, 1); saveCart(); renderCart(); };
    plus.onclick = () => {
      const stock = p.stock[p.sizes.indexOf(l.size)];
      if (l.qty >= stock) return toast(`${l.size} bedeninde stokta ${stock} adet var`);
      l.qty++; saveCart(); renderCart();
    };
    el.querySelector('.rm').onclick = () => { cart.splice(i, 1); saveCart(); renderCart(); };
    lines.appendChild(el);
  });
  $('subtotal').textContent = formatTRY(subtotal);
  $('saving-row').hidden = saving === 0;
  $('saving').textContent = `−${formatTRY(saving)}`;
}

function openCart() { $('cart').hidden = false; $('scrim').hidden = false; store?.setPaused(true); }
function closeCart() {
  $('cart').hidden = true; $('scrim').hidden = true;
  if (!focusState && !tryLook?.isOpen && !tryOn?.isOpen) store?.setPaused(false);
  tryLook?.refreshCount();
  tryOn?.refreshCount();
}
$('open-cart').onclick = openCart;
$('close-cart').onclick = closeCart;
$('scrim').onclick = closeCart;
$('checkout').onclick = () => toast('Prototip: ödeme adımında sepet koton.com\'a aktarılacak (Faz 2).');

// ---------- product focus view ----------
const VIEW_ORDER = ['front', 'side', 'back', 'sideMirrored'];
const VIEW_LABEL = { front: 'Ön', side: 'Yan', back: 'Arka', sideMirrored: 'Diğer yan' };
let VIEWS = {};
let focusState = null; // { list, index, angle, size }

// products with a real side photo have no mirrored "other side"
const viewOrder = (p) => VIEW_ORDER.filter((v) => VIEWS[p.sku][v]);

function zoneList(zone) { return PRODUCTS.filter((p) => p.zone === zone); }

let drawnKey = null;
function drawStage() {
  const { list, index, angle } = focusState;
  const p = list[index];
  const order = viewOrder(p);
  const step = Math.round(angle / 90);
  const viewKey = order[((step % order.length) + order.length) % order.length];
  const residual = angle - step * 90; // -45..45
  const c = $('stage-canvas');
  const key = p.sku + viewKey;
  if (key !== drawnKey) {
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.drawImage(VIEWS[p.sku][viewKey], 0, 0);
    drawnKey = key;
  }
  // a flat photo cannot really turn, so fake it: narrow and tilt it towards 45°, where the next view takes over
  const r = residual / 45;
  const squash = 1 - 0.42 * Math.abs(r) ** 1.4;
  c.style.transform = `rotateY(${residual * 0.5}deg) scaleX(${squash.toFixed(3)})`;
  $('thumbs').querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.view === viewKey)));
}

// ease the angle to a target (used when you let go or pick a view)
let spin = null;
function spinTo(target) {
  cancelAnimationFrame(spin?.raf);
  const from = focusState.angle, t0 = performance.now(), dur = Math.min(520, 220 + Math.abs(target - from) * 2.2);
  const ease = (t) => 1 - Math.pow(1 - t, 3);
  const tick = (now) => {
    if (!focusState) return;
    const k = Math.min(1, (now - t0) / dur);
    focusState.angle = from + (target - from) * ease(k);
    drawStage();
    if (k < 1) spin = { raf: requestAnimationFrame(tick) };
  };
  spin = { raf: requestAnimationFrame(tick) };
}

function renderPanel(swap = false) {
  const { list, index } = focusState;
  const p = list[index];
  if (swap) for (const el of document.querySelectorAll('#p-name, #p-price, #p-colour')) { el.classList.remove('swap'); void el.offsetWidth; el.classList.add('swap'); }
  $('p-cat').textContent = CATEGORY_LABEL[p.zone];
  $('p-name').textContent = p.name;
  const price = $('p-price');
  if (p.salePrice) {
    const pct = Math.round((1 - p.salePrice / p.price) * 100);
    price.innerHTML = `<span class="sale">${formatTRY(p.salePrice)}</span><s>${formatTRY(p.price)}</s><span class="pct">%${pct}</span>`;
  } else price.innerHTML = `<span>${formatTRY(p.price)}</span>`;
  $('p-colour').innerHTML = `<i style="background:${p.color}"></i><span></span>`;
  $('p-colour').querySelector('span').textContent = p.colorName;
  const lookIdx = LOOKS.findIndex((l) => l.main === p.sku || l.with.includes(p.sku));
  $('p-look').hidden = lookIdx < 0;
  $('p-look').onclick = () => openLook(lookIdx);
  $('p-link').hidden = !p.url;
  if (p.url) $('p-link').href = p.url;
  $('p-size-system').textContent = p.type === 'jeans' ? (p.sizes[0].includes('/') ? 'Bel / Boy' : 'Bel') : 'Standart';
  const sizes = $('p-sizes');
  sizes.innerHTML = '';
  p.sizes.forEach((s, i) => {
    const b = document.createElement('button');
    const stock = p.stock[i];
    b.disabled = stock === 0;
    b.setAttribute('aria-pressed', String(focusState.size === s));
    b.innerHTML = `${s}${stock > 0 && stock <= 2 ? '<span class="low">Son ' + stock + '</span>' : ''}`;
    b.title = stock === 0 ? 'Tükendi' : `${stock} adet`;
    b.onclick = () => { focusState.size = s; renderPanel(); };
    sizes.appendChild(b);
  });
  $('add-to-cart').setAttribute('aria-disabled', String(!focusState.size));
  document.querySelector('.proto-note').hidden = !!VIEWS[p.sku].isPhoto;
  $('counter').textContent = `${index + 1} / ${list.length} · çevirmek için sürükleyin veya açı seçin`;

  const thumbs = $('thumbs');
  thumbs.innerHTML = '';
  viewOrder(p).forEach((v, i) => {
    const b = document.createElement('button');
    b.dataset.view = v; b.setAttribute('role', 'tab'); b.setAttribute('aria-label', VIEW_LABEL[v]);
    const c = document.createElement('canvas'); c.width = 96; c.height = 144;
    c.getContext('2d').drawImage(VIEWS[p.sku][v], 0, 0, 96, 144);
    b.appendChild(c);
    b.onclick = () => {
      // shortest way round to view i
      const n = viewOrder(p).length, cur = Math.round(focusState.angle / 90);
      let d = ((i - cur) % n + n) % n; if (d > n / 2) d -= n;
      spinTo((cur + d) * 90);
    };
    thumbs.appendChild(b);
  });
  drawStage();
}

let closeTimer;
function openFocus(p) {
  clearTimeout(closeTimer);
  const list = zoneList(p.zone);
  focusState = { list, index: list.indexOf(p), angle: 0, size: null };
  drawnKey = null;
  document.body.classList.add('focus-open');
  $('focus').classList.remove('closing');
  $('focus').hidden = false; $('close-focus').hidden = false;
  store.setPaused(true);
  store.focusSku(p.sku);
  renderPanel();
  dismissHint();
}
function closeFocus() {
  if (!focusState) return;
  focusState = null;
  cancelAnimationFrame(spin?.raf);
  document.body.classList.remove('focus-open');
  $('close-focus').hidden = true;
  $('focus').classList.add('closing');
  closeTimer = setTimeout(() => { $('focus').hidden = true; $('focus').classList.remove('closing'); }, 320);
  store.unfocus();
  store.setPaused(false);
}
function stepProduct(d) {
  const n = focusState.list.length;
  cancelAnimationFrame(spin?.raf);
  focusState.index = (focusState.index + d + n) % n;
  focusState.angle = 0; focusState.size = null;
  store.focusSku(focusState.list[focusState.index].sku);
  const c = $('stage-canvas');
  c.classList.remove('swap-next', 'swap-prev'); void c.offsetWidth;
  c.classList.add(d > 0 ? 'swap-next' : 'swap-prev');
  renderPanel(true);
}
$('close-focus').onclick = closeFocus;
$('prev').onclick = () => stepProduct(-1);
$('next').onclick = () => stepProduct(1);
$('add-to-cart').onclick = () => {
  if (!focusState.size) return toast('Lütfen bir beden seçin');
  addToCart(focusState.list[focusState.index], focusState.size);
};

// drag to turn
const stage = $('stage');
let drag = null;
stage.addEventListener('pointerdown', (e) => {
  cancelAnimationFrame(spin?.raf);
  drag = { x: e.clientX, angle: focusState.angle, lastX: e.clientX, lastT: performance.now(), vel: 0 };
  stage.setPointerCapture(e.pointerId); stage.classList.add('dragging');
});
stage.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const now = performance.now();
  drag.vel = 0.7 * drag.vel + 0.3 * ((e.clientX - drag.lastX) / Math.max(1, now - drag.lastT));
  drag.lastX = e.clientX; drag.lastT = now;
  focusState.angle = drag.angle - (e.clientX - drag.x) * 0.6;
  drawStage();
});
const endDrag = () => {
  if (!drag) return;
  const fling = performance.now() - drag.lastT < 80 ? -drag.vel * 90 : 0;
  drag = null; stage.classList.remove('dragging');
  spinTo(Math.round((focusState.angle + fling) / 90) * 90);
};
stage.addEventListener('pointerup', endDrag);
stage.addEventListener('pointercancel', endDrag);

window.addEventListener('keydown', (e) => {
  if (tryLook?.isOpen || tryOn?.isOpen) { if (e.key === 'Escape' && !$('cart').hidden) closeCart(); return; }
  if (e.key === 'Escape') { if (!$('cart').hidden) closeCart(); else if (focusState) closeFocus(); else store.goTo('store'); }
  if (!focusState || !$('cart').hidden) return;
  if (e.key === 'ArrowRight') stepProduct(1);
  if (e.key === 'ArrowLeft') stepProduct(-1);
});

// ---------- zone nav ----------
function renderZones(active) {
  document.body.dataset.zone = active; // the denim wall is dark, so the header turns white there
  const nav = $('zones');
  if (!nav.querySelector('.pill')) {
    nav.innerHTML = '<span class="pill" aria-hidden="true"></span>';
    ZONES.forEach((z) => {
      const b = document.createElement('button');
      b.textContent = z.label; b.dataset.zone = z.id;
      b.onclick = () => { store.goTo(z.id); dismissHint(); };
      nav.appendChild(b);
    });
    window.addEventListener('resize', () => renderZones(store?.zone || 'store'));
  }
  let on = null;
  nav.querySelectorAll('button').forEach((b) => {
    const is = b.dataset.zone === active;
    b.setAttribute('aria-current', String(is));
    if (is) on = b;
  });
  const pill = nav.querySelector('.pill');
  if (on) { pill.style.width = on.offsetWidth + 'px'; pill.style.transform = `translateX(${on.offsetLeft}px)`; }
}

function showHoverLabel(p) {
  const el = $('hover-label');
  if (!p) return;
  el.querySelector('b').textContent = p.name;
  el.querySelector('span').textContent = formatTRY(unitPrice(p));
}
function dismissHint() { $('hint').classList.add('gone'); }

// ---------- "Kombini Dene" popup ----------
let tryLook = null;
function openLook(i = 0) {
  if (!store) return; // still loading
  if (!tryLook) {
    tryLook = createTryLook({
      looks: LOOKS, bySku, thumb: thumbURL, addToCart,
      cartCount: () => cart.reduce((n, l) => n + l.qty, 0),
      openCart: () => { openCart(); $('close-cart').focus(); },
      onOpenChange: (on) => { if (on) store?.setPaused(true); else if (!focusState) store?.setPaused(false); },
    });
  }
  tryLook.open(i);
  dismissHint();
}
$('open-look').addEventListener('click', () => openLook(0));

// ---------- "Sanal Deneme" (virtual try-on) popup ----------
let tryOn = null;
function openTryOn() {
  if (!store) return; // still loading
  tryOn ??= createTryOn({
    products: TRYON, addToCart,
    cartCount: () => cart.reduce((n, l) => n + l.qty, 0),
    openCart: () => { openCart(); $('close-cart').focus(); },
    onOpenChange: (on) => { if (on) store?.setPaused(true); else if (!focusState) store?.setPaused(false); },
  });
  tryOn.open();
  dismissHint();
}
$('open-tryon').addEventListener('click', openTryOn);

// ---------- boot ----------
let store;
async function boot() {
  try { await document.fonts.ready; } catch { /* fonts optional */ }
  VIEWS = Object.fromEntries(await Promise.all(PRODUCTS.map(async (p) => [p.sku, (await photoViews(p)) || productViews(p)])));
  try {
    store = createStore($('store'), PRODUCTS, VIEWS, {
      onProductClick: openFocus,
      onZoneChange: renderZones,
      onHover: showHoverLabel,
    });
  } catch (err) {
    console.error(err);
    loader.classList.add('error');
    loader.innerHTML = '<img class="loader-logo" src="brand/koton-logo.svg" alt="Koton"><span>Bu cihaz 3D mağazayı açamıyor (WebGL kapalı). Ürünleri koton.com\'da görebilirsiniz.</span>';
    return;
  }
  renderZones('store');
  renderCart();
  setTimeout(() => loader.classList.add('done'), 50);
  setTimeout(dismissHint, 9000);
}
boot();
