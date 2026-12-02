// "Kombini Dene" (Try the Look): a full-screen runway popup.
// Six models stand on a turning 3D ring (desktop) or walk a diagonal line (phones), advance every
// 5 seconds, and open a "Kombini incele" view with a pin on the product they wear.
// The side panel lists the pieces of the look with size pickers and adds them to the store cart.
import { formatTRY, CATEGORY_LABEL } from './products.js';
import { lookCutout } from './garments.js';

const SPEED = 5000;            // ms per look
const K = 95, C = 2 * Math.sqrt(K); // critically damped spring ("balanced" feel)
const AR = 0.5625;             // figure aspect (9:16)
const START = 1.15;            // entrance: the ring turns this many steps into place
const PHONE = 749;

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pad = (i) => String(i + 1).padStart(2, '0');

const ICON = {
  prev: '<svg width="26" height="14" viewBox="0 0 26 14" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M25 7H1M7 1L1 7l6 6"/></svg>',
  next: '<svg width="26" height="14" viewBox="0 0 26 14" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 7h24M19 1l6 6-6 6"/></svg>',
  play: '<svg class="tl__i-play" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l12.5-7.5z"/></svg>',
  pause: '<svg class="tl__i-pause" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6.5 4.5h3.5v15H6.5zM14 4.5h3.5v15H14z"/></svg>',
  close: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>',
  plus: '<svg class="tl__i-plus" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" aria-hidden="true"><path d="M12 4v16M4 12h16"/></svg>',
  check: '<svg class="tl__i-check" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 12.5l5 5L19.5 7"/></svg>',
  arrow: '<svg class="tl__cta-arrow" width="22" height="12" viewBox="0 0 26 14" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 7h24M19 1l6 6-6 6"/></svg>',
  bag: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M6 8h12l-1 12H7L6 8Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>',
};

export function createTryLook({ looks, bySku, thumb, addToCart, cartCount, openCart, onOpenChange }) {
  const n = looks.length;
  const N = n * Math.ceil(8 / n); // bodies on the ring (originals + clones)
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fineHover = matchMedia('(hover: hover) and (pointer: fine)').matches;

  let root = null, built = false, opened = false, opener = null;
  let urls = [];        // cut-out image per look
  let bodies = [];      // { el, img, hit, w, op, blur, line state }
  let index = 0, target = 0, cur = 0, vel = 0;
  let W = 0, H = 0, modelH = 560, fs = 1.08, mobile = false;
  let raf = 0, last = 0, still = false;
  let playing = false, timer = 0, engaged = false, panelHover = false, zoomed = false;
  let drag = null, suppressClick = 0, wheelAcc = 0, wheelLock = 0;
  const added = new Set();   // `${look}:${sku}` rows already in the bag
  const chosen = {};         // `${look}:${sku}` -> size
  let $ = {};

  // ---------- markup ----------
  function rowHTML(li, p, k, pinned) {
    const key = `${li}-${k}`;
    const sizes = p.sizes.map((s, i) => {
      const out = p.stock[i] === 0;
      return `<label class="tl__pill${out ? ' is-out' : ''}"><input type="radio" name="tl-${key}" value="${esc(s)}"${out ? ' disabled' : ''}><span>${esc(s)}</span></label>`;
    }).join('');
    return `
      <li class="tl__item" data-card="${k + 1}" data-sku="${p.sku}" style="--i:${k + 1}">
        <span class="tl__tag${pinned ? ' is-pinned' : ''}"><span>${pinned ? 'Fotoğrafta' : 'Önerilen'}</span></span>
        <a class="tl__media" href="${esc(p.url)}" target="_blank" rel="noopener noreferrer" tabindex="-1" aria-hidden="true">
          <img src="${thumb(p.sku)}" alt="" width="128" height="192" loading="lazy" decoding="async">
          <span class="tl__num">${k + 1}</span>
        </a>
        <div class="tl__info">
          <span class="tl__type">${esc(CATEGORY_LABEL[p.zone])} · ${esc(p.colorName)}</span>
          <a class="tl__name" href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">${esc(p.name)}</a>
          <span class="tl__price">${formatTRY(p.salePrice ?? p.price)}</span>
        </div>
        <button class="tl__add" data-add aria-expanded="false" aria-controls="tl-pick-${key}" aria-label="Sepete ekle: ${esc(p.name)}">${ICON.plus}${ICON.check}</button>
        <div class="tl__picker" id="tl-pick-${key}" data-picker hidden>
          <div class="tl__pick-head">
            <img src="${thumb(p.sku)}" alt="" width="52" height="78">
            <div><span class="tl__pick-title">${esc(p.name)}</span><span class="tl__pick-price">${formatTRY(p.salePrice ?? p.price)}</span></div>
            <button class="tl__pick-close" data-pick-close aria-label="Kapat">${ICON.close}</button>
          </div>
          <fieldset class="tl__opt"><legend>${p.type === 'jeans' ? 'Bel / Boy' : 'Beden'}</legend><div class="tl__pills">${sizes}</div></fieldset>
          <button class="tl__confirm" data-confirm disabled><span>Sepete ekle</span><span class="tl__sr"> — ${esc(p.name)}</span></button>
        </div>
      </li>`;
  }

  function lookPieces(look) { return [look.main, ...look.with].map((s) => bySku[s]); }
  function lookTotal(look) { return lookPieces(look).reduce((t, p) => t + (p.salePrice ?? p.price), 0); }

  function build() {
    root = document.createElement('div');
    root.className = 'tl';
    root.hidden = true;
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', 'Kombini Dene');
    const ticks = looks.map((l, i) => `
      <button class="tl__tick" data-tick="${i}" aria-current="${i === 0}" aria-label="Kombin ${i + 1}: ${esc(l.name)}">
        <span class="tl__tick-bar"></span><span class="tl__tick-label">${pad(i)}<span class="tl__tick-name">&nbsp;&nbsp;${esc(l.name)}</span></span>
      </button>`).join('');
    const bodiesHTML = Array.from({ length: N }, (_, a) => {
      const l = looks[a % n];
      return `<div class="tl__model" data-index="${a}" aria-hidden="true"><span class="tl__shadow"></span>
        <div class="tl__figure"><img alt="${esc(l.name)}" draggable="false"><button class="tl__hit" data-go="${a}" tabindex="-1" aria-label="Kombin ${a % n + 1}: ${esc(l.name)}"></button></div></div>`;
    }).join('');
    const panels = looks.map((l, li) => {
      const ps = lookPieces(l);
      return `<div class="tl__look-panel${li === 0 ? ' is-in' : ''}" data-panel="${li}"${li ? ' hidden' : ''}>
        <div class="tl__mhead"><span class="tl__mhead-title">${esc(l.name)}</span><span class="tl__label">${ps.length} parça</span></div>
        <ul class="tl__items" role="list">${ps.map((p, k) => rowHTML(li, p, k, k === 0)).join('')}</ul>
        <div class="tl__bundle">
          <p class="tl__msg" data-msg role="status" aria-live="polite"></p>
          <div class="tl__bundle-row">
            <div class="tl__bundle-copy"><span class="tl__bundle-title">Kombini tamamla</span><span class="tl__bundle-note">${ps.length} parçanın toplamı</span></div>
            <strong class="tl__bundle-price">${formatTRY(lookTotal(l))}</strong>
          </div>
          <button class="tl__cta" data-all>
            <span class="tl__cta-add">Tüm kombini sepete ekle</span>
            <span class="tl__cta-m">Tüm kombini ekle — ${formatTRY(lookTotal(l))}</span>
            <span class="tl__cta-done">Kombin sepetinizde</span>${ICON.arrow}
          </button>
        </div>
      </div>`;
    }).join('');

    root.innerHTML = `
      <div class="tl__bar">
        <button class="tl__bar-close" data-close aria-label="Kombini Dene'yi kapat">${ICON.close}<span>Mağazaya dön</span></button>
        <img class="tl__bar-logo" src="brand/koton-logo.svg" alt="Koton" width="96" height="20">
        <button class="tl__bar-bag" data-bag aria-label="Sepeti aç">${ICON.bag}<span class="tl__bar-count" data-count hidden>0</span></button>
      </div>
      <div class="tl__grid">
        <section class="tl__left">
          <div class="tl__head">
            <div class="tl__intro">
              <h2 class="tl__title">Kombini Dene.</h2>
              <p class="tl__sub">Altı kombin, baştan ayağa. Bir kombine dokunun, fotoğraftaki ürünü ve önerilen parçaları görün.</p>
            </div>
            <span class="tl__sr" aria-live="polite" aria-atomic="true" data-live></span>
          </div>
          <div class="tl__stage" data-stage tabindex="0" role="region" aria-roledescription="carousel" aria-label="Kombini Dene — ok tuşları veya kaydırarak kombin değiştirin">
            <div class="tl__actors">${bodiesHTML}</div>
            <span class="tl__sweep"></span>
            <span class="tl__cursor" data-cursor><span class="tl__cursor-in"><span class="tl__cursor-label tl__cursor-drag">Sürükle</span><span class="tl__cursor-label tl__cursor-view">İncele</span></span></span>
            <span class="tl__walk"><span class="tl__walk-line"></span></span>
            <span class="tl__loading" data-loading>Kombinler hazırlanıyor…</span>
          </div>
          <div class="tl__controls">
            <button class="tl__icon" data-prev aria-label="Önceki kombin">${ICON.prev}</button>
            <div class="tl__ticks">${ticks}</div>
            <button class="tl__icon tl__auto" data-auto aria-pressed="false" aria-label="Otomatik oynat">${ICON.play}${ICON.pause}</button>
            <button class="tl__icon" data-next aria-label="Sonraki kombin">${ICON.next}</button>
          </div>
          <div class="tl__lb" data-lb role="region" aria-label="Kombini incele" aria-hidden="true">
            <div class="tl__lb-stage" data-lb-stage></div>
            <div class="tl__lb-top">
              <p class="tl__lb-cap"><span class="tl__lb-kicker" data-lb-kicker></span><span class="tl__lb-name" data-lb-name></span></p>
              <button class="tl__lb-close" data-lb-close aria-label="Kapat">${ICON.close}</button>
            </div>
            <p class="tl__lb-hint">Noktaya dokunun, ürünü görün</p>
          </div>
        </section>
        <aside class="tl__panel">
          <div class="tl__panel-in">
            <div class="tl__panel-head"><h3 class="tl__panel-title">Bu kombinde</h3><span class="tl__label" data-pieces>3 parça</span></div>
            ${panels}
          </div>
        </aside>
      </div>
      <button class="tl__scrim" data-pick-close tabindex="-1" aria-hidden="true"></button>`;
    document.body.appendChild(root);

    $ = {
      stage: root.querySelector('[data-stage]'),
      live: root.querySelector('[data-live]'),
      cursor: root.querySelector('[data-cursor]'),
      lb: root.querySelector('[data-lb]'),
      lbStage: root.querySelector('[data-lb-stage]'),
      pieces: root.querySelector('[data-pieces]'),
      auto: root.querySelector('[data-auto]'),
      panel: root.querySelector('.tl__panel'),
      loading: root.querySelector('[data-loading]'),
      count: root.querySelector('[data-count]'),
    };
    bodies = [...root.querySelectorAll('.tl__model')].map((el) => ({
      el, img: el.querySelector('img'), hit: el.querySelector('.tl__hit'), w: 0, op: -1, blur: -1, tf: '',
      x: null, g: 0, v: 0, goal: 0, trip: null,
    }));
    if (!fineHover) $.cursor.remove(); else root.classList.add('tl--cursor');

    root.addEventListener('click', onClick, true);
    root.addEventListener('click', onClickBubble);
    root.addEventListener('change', onChange);
    root.addEventListener('keydown', onKey);
    $.stage.addEventListener('pointerdown', onDown);
    $.stage.addEventListener('pointermove', onMove);
    $.stage.addEventListener('pointerup', onUp);
    $.stage.addEventListener('pointercancel', onUp);
    $.stage.addEventListener('pointerleave', () => $.cursor?.classList.remove('is-on', 'is-link', 'is-view'));
    $.stage.addEventListener('wheel', onWheel, { passive: false });
    $.panel.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { panelHover = true; } });
    $.panel.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { panelHover = false; restartBar(); } });
    $.panel.addEventListener('pointerover', (e) => {
      if (e.pointerType !== 'mouse') return;
      const card = e.target.closest('.tl__item'); if (card) hot(+card.dataset.card);
    });
    $.panel.addEventListener('pointerout', (e) => {
      const card = e.target.closest('.tl__item');
      if (card && !card.contains(e.relatedTarget)) hot(0);
    });
    window.addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(() => { if (opened) { measure(); kick(); } }, 120); });
    built = true;
  }
  let resizeT;

  async function loadFigures() {
    if (urls.length) return;
    $.loading.hidden = false;
    // cut out one look at a time so the page stays responsive
    for (let i = 0; i < n; i++) {
      const l = looks[i];
      urls[i] = await lookCutout(`img/${l.main}/look.jpg`, bySku[l.main].color);
      for (let a = i; a < N; a += n) if (urls[i]) bodies[a].img.src = urls[i];
      await new Promise((r) => setTimeout(r, 0));
    }
    $.loading.hidden = true;
  }

  // ---------- layout ----------
  function measure() {
    const wasMobile = mobile;
    mobile = innerWidth <= PHONE;
    root.classList.toggle('is-mobile', mobile);
    if (wasMobile !== mobile) { closeSheets(); bodies.forEach((b) => { b.x = null; }); }
    const r = $.stage.getBoundingClientRect();
    W = r.width; H = r.height;
    fs = mobile ? 1 : 1.08;
    modelH = mobile ? Math.max(200, Math.round(H - 24 - 18)) : Math.max(200, Math.round((H - 34 - 18) / 1.08));
    $.stage.style.setProperty('--tl-model-h', modelH + 'px');
    bodies.forEach((b) => { b.w = modelH * AR; });
  }
  const unit = () => (mobile ? Math.max(90, W * 0.32 * 1.6) : Math.max(120, W * 0.3));

  function put(b, x, bottom, scale, op, blur, z) {
    if (x + (b.w * scale) / 2 < -4 || x - (b.w * scale) / 2 > W + 4) op = 0;
    const tf = `translate3d(${x.toFixed(1)}px,${(-bottom).toFixed(1)}px,0) translateX(-50%) scale(${scale.toFixed(4)})`;
    if (tf !== b.tf) { b.el.style.transform = tf; b.tf = tf; }
    const o = Math.round(op * 1000) / 1000;
    if (o !== b.op) {
      b.op = o; b.el.style.opacity = o;
      b.el.style.visibility = o < 0.01 ? 'hidden' : '';
      b.el.style.pointerEvents = o < 0.5 ? 'none' : '';
    }
    b.el.style.zIndex = z;
    const bl = Math.round(blur * 10) / 10;
    if (bl !== b.blur) { b.blur = bl; b.el.style.filter = bl > 0.05 ? `blur(${bl}px)` : ''; }
  }

  function renderRing() {
    const cx = W * 0.5, R = W * 0.62, P = W * 1.65, floor = H - 34, horizon = H * 0.36, step = (2 * Math.PI) / N;
    bodies.forEach((b, a) => {
      let phi = ((a - cur) * step) % (2 * Math.PI);
      if (phi > Math.PI) phi -= 2 * Math.PI;
      if (phi <= -Math.PI) phi += 2 * Math.PI;
      const z = R * (1 - Math.cos(phi));
      const persp = P / (P + z);
      const sl = Math.abs(phi) / step;
      const scale = persp * (1 + (fs - 1) * clamp(1 - sl, 0, 1));
      const x = cx + R * Math.sin(phi) * persp;
      const feet = horizon + (floor - horizon) * persp;
      const blur = sl <= 1 ? 1.8 * sl : Math.min(1.8 + (sl - 1) * 2, 6.5);
      const op = clamp((Math.cos(phi) + 0.55) / 0.3, 0, 1);
      put(b, x, H - feet, scale, op, blur, Math.round(scale * 1000));
    });
  }

  const L = { ax: 0.3, ay: 22, sx: 0.32, sy: 22, sr: 0.76, ex: 0.55 };
  const wrapN = (v) => ((v % N) + N) % N;
  function stepLine(dt) {
    let moving = false;
    bodies.forEach((b, a) => {
      const goal = wrapN(a - target);
      if (b.x === null) { b.x = goal + (reduce ? 0 : START); b.g = b.x; b.v = 0; b.goal = goal; }
      if (Math.abs(goal - b.goal) > N / 2) b.trip = { from: b.x, goal };
      if (b.trip) b.trip.goal = goal;
      b.goal = goal;
      if (reduce) { b.x = b.g = goal; b.v = 0; b.trip = null; return; }
      const tau = drag?.active ? 0.016 : b.trip ? 0.1 : 0.03 + 0.04 * Math.min(goal, 4);
      b.g += (goal - b.g) * (1 - Math.exp(-dt / tau));
      const h = dt / 3;
      for (let i = 0; i < 3; i++) { const acc = -K * (b.x - b.g) - C * b.v; b.v += acc * h; b.x += b.v * h; }
      if (b.trip && Math.abs(b.x - goal) < 0.02) b.trip = null;
      if (Math.abs(b.x - goal) < 0.0006 && Math.abs(b.v) < 0.0006 && Math.abs(b.g - goal) < 0.0006) { b.x = b.g = goal; b.v = 0; b.trip = null; }
      else moving = true;
    });
    return moving;
  }
  function renderLine() {
    bodies.forEach((b) => {
      let k = b.x, e = -1;
      const t = b.trip;
      if (t) {
        const span = Math.abs(t.goal - t.from) || 1, u = clamp(Math.abs(b.x - t.from) / span, 0, 1);
        if (t.goal > t.from) { if (u < 0.5) e = 2 * u * 1.4; else k = t.goal + 2 * (1 - u); }
        else { if (u < 0.5) k = t.from + 2 * u; else e = 2 * (1 - u) * 1.4; }
      } else if (k < 0) e = Math.min(-k, 1.4);
      if (e >= 0) {
        put(b, W * (L.ax - L.ex * e), L.ay - 22 * e, 1 + 0.14 * e, Math.max(0, 1 - 1.05 * e), 4 * Math.min(e, 1), 1100);
      } else {
        const op = k <= 3 ? 1 - 0.13 * k : Math.max(0, 0.61 * (4 - k));
        put(b, W * (L.ax + L.sx * k), L.ay + L.sy * k, Math.pow(L.sr, k), op, Math.min(0.9 * k, 3.2), 1000 - Math.round(10 * k));
      }
    });
  }

  function frame(now) {
    raf = 0;
    if (!opened) return;
    const dt = last ? Math.min(0.034, (now - last) / 1000) : 1 / 60; last = now;
    let moving;
    if (mobile) { moving = stepLine(dt); renderLine(); }
    else {
      if (reduce) { cur = target; vel = 0; moving = false; }
      else {
        const h = dt / 3;
        for (let i = 0; i < 3; i++) { const acc = -K * (cur - target) - C * vel; vel += acc * h; cur += vel * h; }
        moving = !(Math.abs(cur - target) <= 0.0005 && Math.abs(vel) <= 0.0005);
        if (!moving) { cur = target; vel = 0; }
      }
      renderRing();
    }
    if (moving || drag?.active) raf = requestAnimationFrame(frame);
    else last = 0;
  }
  function kick() { if (!raf && opened) { last = 0; raf = requestAnimationFrame(frame); } }

  // ---------- look changes ----------
  function rankOf(a) {
    if (mobile) return wrapN(a - Math.round(target));
    let k = ((a - Math.round(target)) % N + N) % N; if (k > N / 2) k -= N; return k;
  }
  function setIndex(i, silent = false) {
    const changed = i !== index;
    index = i;
    bodies.forEach((b, a) => {
      const k = rankOf(a);
      const reach = k !== 0 && Math.abs(k) <= (mobile ? 3 : 2);
      b.hit.tabIndex = reach || k === 0 ? 0 : -1;
      b.hit.setAttribute('aria-label', `${k === 0 ? 'İncele — ' : ''}Kombin ${a % n + 1}: ${looks[a % n].name}`);
      if (reach || k === 0) b.el.removeAttribute('aria-hidden'); else b.el.setAttribute('aria-hidden', 'true');
    });
    if (!changed && !silent) return;
    closeLightbox(); closeSheets();
    root.style.setProperty('--tl-progress', ((i + 1) / n).toFixed(3));
    if (!silent && !reduce) { $.stage.classList.remove('is-sweep'); void $.stage.offsetWidth; $.stage.classList.add('is-sweep'); }
    if (!silent) $.live.textContent = `Kombin ${i + 1}: ${looks[i].name}`;
    root.querySelectorAll('.tl__tick').forEach((t, j) => { t.setAttribute('aria-current', String(j === i)); t.classList.toggle('is-past', j < i); });
    root.querySelectorAll('.tl__look-panel').forEach((p, j) => { p.hidden = j !== i; p.classList.remove('is-in'); });
    const pn = root.querySelector(`.tl__look-panel[data-panel="${i}"]`);
    void pn.offsetWidth; pn.classList.add('is-in');
    $.pieces.textContent = `${lookPieces(looks[i]).length} parça`;
    $.pieces.classList.remove('is-swap'); void $.pieces.offsetWidth; $.pieces.classList.add('is-swap');
    hot(0);
    restartBar();
  }
  function moveTo(T) { target = T; setIndex(((T % n) + n) % n); kick(); }
  const next = () => moveTo(Math.round(target) + 1);
  const prev = () => moveTo(Math.round(target) - 1);
  function go(i) { let d = ((i - index) % n + n) % n; if (d > n / 2) d -= n; moveTo(Math.round(target) + d); }

  // ---------- autoplay ----------
  function play(on) {
    playing = on;
    root.classList.toggle('is-playing', on);
    $.auto.setAttribute('aria-pressed', String(on));
    $.auto.setAttribute('aria-label', on ? 'Otomatik oynatmayı durdur' : 'Otomatik oynat');
    restartBar();
  }
  function restartBar() {
    clearTimeout(timer);
    if (!root) return;
    root.querySelectorAll('.tl__tick').forEach((t) => t.classList.remove('is-run'));
    if (!playing || !opened) return;
    const t = root.querySelector(`.tl__tick[data-tick="${index}"]`);
    void t.offsetWidth; t.classList.add('is-run');
    timer = setTimeout(() => {
      if (playing && opened && !drag?.active && !document.hidden && !panelHover && !zoomed && !engaged) next();
      else restartBar();
    }, SPEED);
  }
  function engage() { engaged = true; if (playing) play(false); }

  // ---------- "Kombini incele" (lightbox) ----------
  function frontBody() { return bodies.find((b, a) => rankOf(a) === 0 && a % n === index); }
  function openLightbox() {
    const b = frontBody(); if (!b || !urls[index]) return;
    engage(); hot(0); zoomed = true;
    const look = looks[index], p = bySku[look.main];
    const wrap = document.createElement('div');
    wrap.className = 'tl__lb-model';
    wrap.innerHTML = `<span class="tl__shadow"></span><div class="tl__figure"><img src="${urls[index]}" alt="${esc(look.name)}" draggable="false">
      <div class="tl__pins"><button class="tl__pin" data-pin="1" data-tip="${esc(p.name)}" style="left:${look.pin[0]}%;top:${look.pin[1]}%;--pi:1" aria-label="1: ${esc(p.name)}"><span class="tl__pin-dot">1</span></button></div></div>`;
    $.lbStage.replaceChildren(wrap);
    root.querySelector('[data-lb-kicker]').textContent = `Kombin ${pad(index)}`;
    root.querySelector('[data-lb-name]').textContent = look.name;
    const sr = $.lbStage.getBoundingClientRect();
    const h = Math.max(160, Math.min(sr.height, sr.width / AR));
    wrap.style.setProperty('--tl-model-h', h + 'px');
    root.classList.add('tl--zoom');
    $.lb.setAttribute('aria-hidden', 'false');
    if (!reduce) {
      const a = b.el.querySelector('.tl__figure').getBoundingClientRect();
      const c = wrap.querySelector('.tl__figure').getBoundingClientRect();
      wrap.style.transition = 'none';
      wrap.style.transformOrigin = '0 100%';
      wrap.style.transform = `translate3d(${a.left - c.left}px,${a.bottom - c.bottom}px,0) scale(${a.height / c.height})`;
      void wrap.offsetWidth;
      wrap.style.transition = '';
      wrap.style.transform = '';
    }
    root.querySelector('[data-lb-close]').focus({ preventScroll: true });
  }
  function closeLightbox() {
    if (!zoomed) return;
    zoomed = false;
    const wrap = $.lbStage.firstElementChild, b = frontBody();
    if (wrap && b && !reduce) {
      const a = b.el.querySelector('.tl__figure').getBoundingClientRect();
      wrap.style.transform = '';
      const c = wrap.querySelector('.tl__figure').getBoundingClientRect();
      wrap.style.transform = `translate3d(${a.left - c.left}px,${a.bottom - c.bottom}px,0) scale(${a.height / c.height})`;
    }
    root.classList.remove('tl--zoom');
    $.lb.setAttribute('aria-hidden', 'true');
    setTimeout(() => { if (!zoomed) $.lbStage.replaceChildren(); }, 950);
    if ($.lb.contains(document.activeElement)) $.stage.focus({ preventScroll: true });
    restartBar();
  }

  // pin <-> panel row
  function hot(k, reveal = false) {
    root.querySelectorAll('.is-hot').forEach((e) => e.classList.remove('is-hot'));
    if (!k) return;
    root.querySelector(`.tl__lb .tl__pin[data-pin="${k}"]`)?.classList.add('is-hot');
    const card = root.querySelector(`.tl__look-panel[data-panel="${index}"] .tl__item[data-card="${k}"]`);
    if (!card) return;
    card.classList.add('is-hot');
    if (reveal) {
      const list = card.parentElement;
      const behavior = reduce ? 'auto' : 'smooth';
      if (list.scrollWidth > list.clientWidth + 2) list.scrollTo({ left: card.offsetLeft - list.offsetLeft - 20, behavior });
      else if (list.scrollHeight > list.clientHeight + 2) list.scrollTo({ top: card.offsetTop - list.offsetTop - 12, behavior });
    }
  }

  // ---------- size pickers ----------
  function closeSheets(except) {
    root?.querySelectorAll('.tl__item.is-picking').forEach((c) => { if (c !== except) togglePicker(c, false); });
  }
  function togglePicker(card, on) {
    const pk = card.querySelector('[data-picker]'), btn = card.querySelector('[data-add]');
    pk.hidden = !on;
    card.classList.toggle('is-picking', on);
    btn.setAttribute('aria-expanded', String(on));
    root.classList.toggle('tl--picking', !!root.querySelector('.tl__item.is-picking') && mobile);
    if (on) {
      if (mobile) closeSheets(card);
      (pk.querySelector('input:checked') || pk.querySelector('input:not(:disabled)'))?.focus({ preventScroll: true });
      if (!mobile) hot(+card.dataset.card, true);
    }
  }
  function addCard(card) {
    const key = `${index}:${card.dataset.sku}`, size = chosen[key];
    if (!size || added.has(key)) return false;
    addToCart(bySku[card.dataset.sku], size, { quiet: true });
    added.add(key);
    card.classList.add('is-added');
    togglePicker(card, false);
    const btn = card.querySelector('[data-add]');
    btn.setAttribute('aria-label', `Sepete eklendi: ${bySku[card.dataset.sku].name}`);
    btn.removeAttribute('aria-expanded');
    if (navigator.vibrate && !reduce) try { navigator.vibrate(12); } catch { /* ignore */ }
    checkComplete(card.closest('.tl__look-panel'));
    syncCount();
    return true;
  }
  function checkComplete(panel) {
    const cards = [...panel.querySelectorAll('.tl__item')];
    if (cards.length >= 2 && cards.every((c) => c.classList.contains('is-added'))) {
      panel.classList.add('is-complete');
      panel.querySelector('[data-msg]').textContent = '';
    }
  }
  function addAll(panel) {
    if (panel.classList.contains('is-complete')) return;
    const msg = panel.querySelector('[data-msg]');
    msg.textContent = '';
    const cards = [...panel.querySelectorAll('.tl__item:not(.is-added)')];
    const ready = cards.filter((c) => chosen[`${index}:${c.dataset.sku}`]);
    const pending = cards.filter((c) => !ready.includes(c));
    ready.forEach(addCard);
    if (ready.length) toastMsg(ready.length === cards.length ? 'Kombin sepete eklendi' : `${ready.length} parça sepete eklendi`);
    if (pending.length) {
      (mobile ? pending.slice(0, 1) : pending).forEach((c) => togglePicker(c, true));
      msg.textContent = `Beden seçin: ${pending.map((c) => bySku[c.dataset.sku].name).join(', ')}`;
      if (!mobile) pending[0].scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
    }
  }
  let toastT;
  function toastMsg(t) {
    let el = root.querySelector('.tl__toast');
    if (!el) { el = document.createElement('div'); el.className = 'tl__toast'; el.setAttribute('role', 'status'); root.appendChild(el); }
    el.textContent = t; el.classList.add('is-on');
    clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('is-on'), 2500);
  }
  function syncCount() {
    const c = cartCount();
    $.count.hidden = c === 0; $.count.textContent = c;
    $.count.classList.remove('bump'); void $.count.offsetWidth; $.count.classList.add('bump');
  }

  // ---------- events ----------
  function onClick(e) {
    if (Date.now() < suppressClick && $.stage.contains(e.target)) { e.stopPropagation(); e.preventDefault(); }
  }
  function onClickBubble(e) {
    const t = e.target;
    if (t.closest('[data-pick-close]')) { const c = t.closest('.tl__item') || root.querySelector('.tl__item.is-picking'); if (c) togglePicker(c, false); else closeSheets(); return; }
    if (t.closest('[data-close]')) return close();
    if (t.closest('[data-bag]')) return openCart();
    if (t.closest('[data-lb-close]')) return closeLightbox();
    if (zoomed && (t === $.lb || t === $.lbStage)) return closeLightbox();
    if (t.closest('[data-next]')) return next();
    if (t.closest('[data-prev]')) return prev();
    const tick = t.closest('[data-tick]'); if (tick) return go(+tick.dataset.tick);
    if (t.closest('[data-auto]')) { if (!playing) engaged = false; return play(!playing); }
    const pin = t.closest('[data-pin]'); if (pin) { engage(); return hot(+pin.dataset.pin, true); }
    const goB = t.closest('[data-go]');
    if (goB) {
      const k = rankOf(+goB.dataset.go);
      if (k === 0) return openLightbox();
      if (!mobile && Math.abs(k) < N / 2) return moveTo(Math.round(target) + k);
      if (mobile) return moveTo(Math.round(target) + k);
      return;
    }
    if (t.closest('.tl__panel, .tl__scrim')) {
      if (t.closest('button, a, input, label')) engage();
    }
    const conf = t.closest('[data-confirm]'); if (conf) { addCard(conf.closest('.tl__item')) && toastMsg('Parça sepete eklendi'); return; }
    const add = t.closest('[data-add]');
    if (add) {
      const card = add.closest('.tl__item');
      if (card.classList.contains('is-added')) return;
      return togglePicker(card, !card.classList.contains('is-picking'));
    }
    if (t.closest('[data-all]')) return addAll(t.closest('.tl__look-panel'));
  }
  function onChange(e) {
    const input = e.target.closest('.tl__pill input'); if (!input) return;
    engage();
    const card = input.closest('.tl__item');
    chosen[`${index}:${card.dataset.sku}`] = input.value;
    card.querySelector('[data-confirm]').disabled = false;
  }
  function onKey(e) {
    if (e.key === 'Escape') {
      e.stopPropagation();
      const open = root.querySelector('.tl__item.is-picking');
      if (open && mobile) { togglePicker(open, false); open.querySelector('[data-add]').focus(); return; }
      if (zoomed) return closeLightbox();
      return close();
    }
    if (e.target === $.stage && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
      e.preventDefault(); e.key === 'ArrowRight' ? next() : prev();
    }
    if (e.key === 'Tab') trapFocus(e);
  }
  function trapFocus(e) {
    const f = [...root.querySelectorAll('button:not([disabled]), a[href], input:not([disabled]), [tabindex="0"]')].filter((el) => el.offsetParent !== null && el.tabIndex >= 0);
    if (!f.length) return;
    const first = f[0], lastEl = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); lastEl.focus(); }
    else if (!e.shiftKey && document.activeElement === lastEl) { e.preventDefault(); first.focus(); }
  }

  // drag / swipe
  function onDown(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    drag = { x: e.clientX, y: e.clientY, t: target, id: e.pointerId, active: false, dead: false, samples: [{ x: e.clientX, time: performance.now() }] };
  }
  function onMove(e) {
    cursorMove(e);
    if (!drag || drag.dead) return;
    if (e.pointerType === 'mouse' && !(e.buttons & 1)) { onUp(e); return; }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.active) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { drag.dead = true; return; }
      if (Math.abs(dx) > 8 && Math.abs(dx) > 1.2 * Math.abs(dy)) {
        drag.active = true; root.classList.add('is-dragging');
        try { $.stage.setPointerCapture(drag.id); } catch { /* ignore */ }
      } else return;
    }
    drag.samples.push({ x: e.clientX, time: performance.now() }); if (drag.samples.length > 6) drag.samples.shift();
    target = drag.t - dx / unit();
    kick();
  }
  function onUp(e) {
    if (!drag) return;
    const d = drag; drag = null;
    root.classList.remove('is-dragging');
    if (!d.active) return;
    suppressClick = Date.now() + 60;
    const s = d.samples, a = s[0], b = s[s.length - 1];
    const vx = (b.x - a.x) / Math.max(1, b.time - a.time);
    const dx = e.clientX - d.x, from = Math.round(d.t);
    if (mobile) {
      if (Math.abs(dx) > 30 || Math.abs(vx) > 0.3) moveTo(from + (dx > 0 ? -1 : 1));
      else moveTo(from);
      return;
    }
    let i = Math.round(target - (vx * 160) / unit());
    if (i === from && Math.abs(vx) > 0.3) i = from + (vx > 0 ? -1 : 1);
    moveTo(clamp(i, from - 2, from + 2));
  }
  function onWheel(e) {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    if (performance.now() < wheelLock) return;
    wheelAcc += e.deltaX;
    if (Math.abs(wheelAcc) > 45) { wheelAcc > 0 ? next() : prev(); wheelAcc = 0; wheelLock = performance.now() + 520; }
  }

  // custom cursor with a little inertia
  const cur2 = { x: 0, y: 0, tx: 0, ty: 0, raf: 0, on: false };
  function cursorMove(e) {
    if (!$.cursor?.isConnected || e.pointerType !== 'mouse') return;
    const r = $.stage.getBoundingClientRect();
    cur2.tx = e.clientX - r.left; cur2.ty = e.clientY - r.top;
    if (!cur2.on) { cur2.x = cur2.tx; cur2.y = cur2.ty; cur2.on = true; }
    $.cursor.classList.add('is-on');
    const over = e.target.closest?.('.tl__hit');
    const front = over && rankOf(+over.dataset.go) === 0;
    $.cursor.classList.toggle('is-view', !!front && !drag?.active);
    $.cursor.classList.toggle('is-link', !!over && !front && !drag?.active);
    if (!cur2.raf) cur2.raf = requestAnimationFrame(cursorTick);
  }
  function cursorTick() {
    const k = reduce ? 1 : 0.18;
    cur2.x += (cur2.tx - cur2.x) * k; cur2.y += (cur2.ty - cur2.y) * k;
    $.cursor.style.transform = `translate3d(${cur2.x.toFixed(1)}px,${cur2.y.toFixed(1)}px,0)`;
    cur2.raf = Math.hypot(cur2.tx - cur2.x, cur2.ty - cur2.y) > 0.2 ? requestAnimationFrame(cursorTick) : 0;
  }

  // ---------- open / close ----------
  async function open(i = 0) {
    if (!built) build();
    if (opened) { go(i); return; }
    opener = document.activeElement;
    opened = true; engaged = false; panelHover = false;
    root.hidden = false;
    document.body.classList.add('tl-open');
    onOpenChange?.(true);
    syncCount(); $.count.classList.remove('bump');
    measure();
    // entrance: the ring turns in from behind
    index = ((i % n) + n) % n;
    target = Math.round(target / n) * n + index;
    cur = reduce ? target : target - START; vel = 0;
    bodies.forEach((b) => { b.x = null; });
    setIndex(index, true);
    root.classList.remove('is-revealed');
    void root.offsetWidth;
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('is-revealed')));
    root.querySelector('[data-close]').focus({ preventScroll: true });
    await loadFigures();
    if (!opened) return;
    measure();
    kick();
    play(!reduce);
  }
  function close() {
    if (!opened) return;
    opened = false;
    clearTimeout(timer);
    closeLightbox(); closeSheets();
    root.classList.add('is-closing');
    setTimeout(() => { root.hidden = true; root.classList.remove('is-closing', 'is-revealed'); }, reduce ? 0 : 420);
    document.body.classList.remove('tl-open');
    onOpenChange?.(false);
    opener?.focus?.({ preventScroll: true });
  }

  return { open, close, get isOpen() { return opened; }, refreshCount() { if (built) syncCount(); } };
}
