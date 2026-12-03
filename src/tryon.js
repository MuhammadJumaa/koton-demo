// "Sanal Deneme" (virtual try-on): a full-screen studio hero. A jacket packshot flies from the
// product rail onto the model while the worn jacket crossfades and the product copy rolls over.
// The model plates are pre-rendered images (img/tryon/): nothing is generated from the visitor.
import { formatTRY } from './products.js';

const IMG = 'img/tryon/';
const PLATE_W = 2048, PLATE_H = 1360, SHEET = 2048;
const DUR = 1200;
const SIZES = ['XS', 'S', 'M', 'L', 'XL'];
const MOBILE = 820;

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const mod = (i, n) => ((i % n) + n) % n;

const ICON = {
  close: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>',
  chev: '<svg width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 4.5L6 8l3.5-3.5"/></svg>',
  grid: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="4" y="4" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1"/></svg>',
  about: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="3.6"/><path d="M4.5 20c1.2-3.6 4-5.4 7.5-5.4s6.3 1.8 7.5 5.4"/></svg>',
  bag: '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 8h12l-1 12H7L6 8Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
  prev: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
  next: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
  play: '<svg class="vt__i-play" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l12.5-7.5z"/></svg>',
  pause: '<svg class="vt__i-pause" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6.5 4.5h3.5v15H6.5zM14 4.5h3.5v15H14z"/></svg>',
};

// a packshot crop from the sheet, drawn at `s` (background-size / -position scaled together)
function sprite(el, p, s) {
  const [x, y, w, h] = p.box;
  el.style.width = `${w * s}px`;
  el.style.height = `${h * s}px`;
  el.style.backgroundImage = `url(${IMG}sheet.webp)`;
  el.style.backgroundSize = `${SHEET * s}px ${SHEET * s}px`;
  el.style.backgroundPosition = `${-x * s}px ${-y * s}px`;
  el.style.backgroundRepeat = 'no-repeat';
  return el;
}

export function createTryOn({ products, addToCart, cartCount, openCart, onOpenChange }) {
  const n = products.length;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let root, hero, $ = {}, built = false, opened = false, opener = null;
  // activeIndex: committed product; transitionTarget: animating to; queuedTarget: latest request during it
  let activeIndex = 0, transitionTarget = null, queuedTarget = null;
  let L = {};             // current layout numbers
  let railEls = [];       // [{el, index}]
  let zc = 1;
  let playing = !reduce, autoT = 0, holdUntil = 0, wasAuto = false;
  let dialog = null, dialogOpener = null, shopHover = false, pointerHeld = false;
  let wheel = { acc: 0, last: 0, step: 0 };
  let drag = null, suppressClick = 0;
  let size = 'M', revealDone = false;

  // ---------- markup ----------
  function build() {
    root = document.createElement('div');
    root.className = 'vt';
    root.hidden = true;
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', 'Sanal Deneme');
    root.innerHTML = `
      <section class="vt__hero" data-hero aria-roledescription="carousel" aria-label="Sanal Deneme — ceketi modelin üzerinde görün">
        <div class="vt__platebox" data-platebox>
          <div class="vt__plates" data-plates>
            <img class="vt__plate vt__plate--base" src="${IMG}base.webp" alt="" width="2048" height="1360" draggable="false" data-base>
            ${products.map((p, i) => `<img class="vt__plate" src="${IMG}wear-${i}.webp" alt="" width="2048" height="1360" draggable="false" data-wear="${i}" style="opacity:${i === 0 ? 1 : 0}">`).join('')}
          </div>
        </div>
        <span class="vt__sr" data-model-alt role="img" aria-label=""></span>

        <nav class="vt__nav" aria-label="Sanal Deneme">
          <div class="vt__nav-l">
            <button class="vt__navbtn" data-close aria-label="Sanal Deneme'yi kapat, mağazaya dön">${ICON.close}</button>
            <button class="vt__navbtn vt__coll" data-collections aria-haspopup="dialog">${ICON.grid}<span>Koleksiyon</span>${ICON.chev}</button>
          </div>
          <img class="vt__logo" src="brand/koton-logo.svg" alt="Koton" width="100" height="21">
          <div class="vt__nav-r">
            <button class="vt__navbtn" data-about aria-haspopup="dialog" aria-label="Bu demo hakkında">${ICON.about}</button>
            <button class="vt__navbtn vt__bag" data-bag aria-label="Sepeti aç">${ICON.bag}<span class="vt__badge" data-count hidden>0</span></button>
          </div>
        </nav>

        <div class="vt__copy">
          <p class="vt__eyebrow">YENİ SEZON</p>
          <h2 class="vt__title vt__mask"><span data-title></span></h2>
          <p class="vt__price vt__mask"><span data-price></span></p>
          <button class="vt__shop" data-shop aria-haspopup="dialog">Hemen İncele</button>
        </div>

        <div class="vt__rail" data-rail></div>
        <div class="vt__flyers" data-flyers></div>

        <div class="vt__ctrl">
          <div class="vt__dashes" aria-hidden="true">${products.map(() => '<span></span>').join('')}</div>
          <div class="vt__btns">
            <button class="vt__cbtn" data-prev aria-label="Önceki ceket">${ICON.prev}</button>
            <button class="vt__cbtn vt__auto" data-auto aria-pressed="true" aria-label="Otomatik geçişi duraklat">${ICON.pause}${ICON.play}</button>
            <button class="vt__cbtn" data-next aria-label="Sonraki ceket">${ICON.next}</button>
          </div>
        </div>
        <span class="vt__edge" aria-hidden="true"><i></i></span>
        <p class="vt__hint" aria-hidden="true">Sürükleyin, kaydırın veya ok tuşlarını kullanın</p>

        <div class="vt__pill" data-pill>
          <div class="vt__pill-in" data-pill-in>
            <span class="vt__pill-thumb"><span data-pill-sprite></span></span>
            <div class="vt__pill-text"><b data-pill-name></b><span data-pill-meta></span></div>
            <button class="vt__pill-add" data-add aria-haspopup="dialog">Sepete ekle</button>
          </div>
        </div>
        <div class="vt__tiles" data-tiles aria-hidden="true"></div>
      </section>

      <div class="vt__dlg" data-dlg="collections" role="dialog" aria-modal="true" aria-labelledby="vt-coll-t" hidden>
        <div class="vt__card">
          <div class="vt__card-head"><h3 id="vt-coll-t">Koleksiyon</h3><button class="vt__x" data-dlg-close aria-label="Kapat">${ICON.close}</button></div>
          <ul class="vt__coll-list" role="list">${products.map((p, i) => `
            <li><button class="vt__coll-item" data-pick="${i}"><span class="vt__coll-thumb"><img src="${esc(p.thumb)}" alt="" width="64" height="96"></span>
              <span class="vt__coll-text"><b>${esc(p.name)}</b><span>${esc(p.colorName)} · ${formatTRY(p.price)}</span></span></button></li>`).join('')}
          </ul>
        </div>
      </div>

      <div class="vt__dlg" data-dlg="product" role="dialog" aria-modal="true" aria-labelledby="vt-prod-t" hidden>
        <div class="vt__card">
          <div class="vt__card-head"><h3 id="vt-prod-t" data-prod-name></h3><button class="vt__x" data-dlg-close aria-label="Kapat">${ICON.close}</button></div>
          <div class="vt__prod">
            <img class="vt__prod-img" data-prod-img alt="" width="128" height="192">
            <div><p class="vt__prod-meta" data-prod-meta></p><p class="vt__prod-price" data-prod-price></p></div>
          </div>
          <fieldset class="vt__sizes"><legend>Beden</legend>
            ${SIZES.map((s) => `<label class="vt__size"><input type="radio" name="vt-size" value="${s}"${s === 'M' ? ' checked' : ''}><span>${s}</span></label>`).join('')}
          </fieldset>
          <button class="vt__primary" data-confirm>Sepete ekle</button>
          <p class="vt__note">Demo ürün: bu ceket koton.com'da satılmıyor. Sepet yalnızca bu tarayıcıda tutulur; ödeme veya sipariş gönderilmez.</p>
        </div>
      </div>

      <div class="vt__dlg" data-dlg="about" role="dialog" aria-modal="true" aria-labelledby="vt-about-t" hidden>
        <div class="vt__card">
          <div class="vt__card-head"><h3 id="vt-about-t">Bu demo hakkında</h3><button class="vt__x" data-dlg-close aria-label="Kapat">${ICON.close}</button></div>
          <div class="vt__about">
            <p>Sanal Deneme, aynı modelin her ceketle önceden hazırlanmış stüdyo fotoğraflarını kullanır. Ceket raftan modelin üzerine uçar ve fotoğraflar arasında yumuşak bir geçiş yapılır.</p>
            <p>Sizin fotoğrafınız istenmez, kamera kullanılmaz ve hiçbir görsel işlenmez.</p>
            <p>Gezinmek için fare tekerleğini, kaydırmayı (sürükleme), ok tuşlarını veya önceki / sonraki düğmelerini kullanabilirsiniz. Raftaki bir cekete dokunmak onu seçer.</p>
            <p>Bu dört ceket tasarım demosu içindir ve koton.com'da satılmamaktadır.</p>
          </div>
        </div>
      </div>
      <div class="vt__sr" aria-live="polite" data-live></div>`;
    document.body.appendChild(root);

    const q = (s) => root.querySelector(s);
    $ = {
      hero: q('[data-hero]'), platebox: q('[data-platebox]'), plates: q('[data-plates]'), base: q('[data-base]'),
      wears: [...root.querySelectorAll('[data-wear]')], title: q('[data-title]'), price: q('[data-price]'),
      rail: q('[data-rail]'), flyers: q('[data-flyers]'), dashes: [...root.querySelectorAll('.vt__dashes span')],
      edge: q('.vt__edge i'), pill: q('[data-pill]'), pillIn: q('[data-pill-in]'), pillSprite: q('[data-pill-sprite]'),
      pillName: q('[data-pill-name]'), pillMeta: q('[data-pill-meta]'), tiles: q('[data-tiles]'), count: q('[data-count]'),
      auto: q('[data-auto]'), live: q('[data-live]'), modelAlt: q('[data-model-alt]'), shop: q('[data-shop]'),
    };
    hero = $.hero;

    root.addEventListener('click', onClickCapture, true);
    root.addEventListener('click', onClick);
    root.addEventListener('keydown', onKey);
    root.addEventListener('change', (e) => { if (e.target.name === 'vt-size') size = e.target.value; });
    hero.addEventListener('wheel', onWheel, { passive: false });
    hero.addEventListener('pointerdown', onDown);
    hero.addEventListener('pointermove', onMove);
    hero.addEventListener('pointerup', onUp);
    hero.addEventListener('pointercancel', onUp);
    for (const el of [$.pill, $.shop]) {
      el.addEventListener('pointerenter', () => { shopHover = true; });
      el.addEventListener('pointerleave', () => { shopHover = false; });
      el.addEventListener('focusin', () => { shopHover = true; });
      el.addEventListener('focusout', () => { shopHover = false; });
    }
    let rt;
    window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (opened) layout(); }, 80); });
    document.addEventListener('visibilitychange', () => { if (opened && !document.hidden) schedule(2000); });
    built = true;
  }

  // ---------- layout ----------
  function layout() {
    const W = root.clientWidth, H = root.clientHeight; // hero fills the popup; no horizontal scroll
    const mobile = W < MOBILE;
    root.classList.toggle('is-mobile', mobile);
    let u, ps, ox, oy, rs, slots, railY;
    if (!mobile) {
      u = Math.min(W / 1440, H / 900);
      root.style.setProperty('--u', `${u}px`);
      ps = Math.max(W / PLATE_W, H / PLATE_H);
      ox = (W - PLATE_W * ps) / 2;
      oy = (H - PLATE_H * ps) / 2;
      const navH = Math.max(44 * u, 40);
      oy = Math.min(0, Math.max(oy, navH + 18 * u - 150 * ps)); // keep the head below the nav
      rs = 0.335 * u;
      slots = [W - 393 * u, W - 120 * u];
      railY = H / 2 - 13 * u;
    } else {
      u = W / 390;
      root.style.setProperty('--u', `${u}px`);
      const shopBottom = $.shop.getBoundingClientRect().bottom - root.getBoundingClientRect().top; // copy is laid out by CSS
      const stageTop = shopBottom + 8, stageBottom = H - 82;
      const stageH = Math.max(120, stageBottom - stageTop);
      ps = Math.min(stageH / 1080, (0.64 * W) / 600);
      ox = 0.39 * W - 1012 * ps;
      oy = stageTop - 120 * ps;
      rs = 0.29 * ps;
      slots = [W - 102 * u, W - 10 * u];
      railY = stageTop + stageH * 0.42;
    }
    $.platebox.style.transform = `translate(${ox}px, ${oy}px)`;
    $.platebox.style.width = `${PLATE_W * ps}px`;
    $.platebox.style.height = `${PLATE_H * ps}px`;
    $.plates.style.transform = `scale(${ps})`;
    L = { W, H, u, ps, ox, oy, rs, slots, railY, mobile };
    if (transitionTarget === null) buildRail(activeIndex, false);
    else placeRail();
    const pillH = mobile ? 40 : 40 * u;
    const pp = products[transitionTarget ?? activeIndex];
    sprite($.pillSprite, pp, pillH / Math.max(pp.box[2], pp.box[3]));
  }

  function railFor(i) { return [mod(i + 1, n), mod(i + 2, n)]; }
  function buildRail(i, fadeIn) {
    $.rail.replaceChildren();
    railEls = railFor(i).map((index, k) => {
      const p = products[index];
      const el = document.createElement('button');
      el.className = 'vt__sprite';
      el.dataset.rail = index;
      el.dataset.slot = k;
      el.setAttribute('aria-label', `Modelin üzerinde dene: ${p.name}`);
      if (k === 1) el.tabIndex = -1; // partly off-screen; still reachable with next / prev
      $.rail.appendChild(el);
      return { el, index, slot: k };
    });
    placeRail();
    if (fadeIn && !reduce) railEls.forEach(({ el }, k) => el.animate([{ opacity: 0, transform: 'translateX(24px)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: k * 60, easing: 'cubic-bezier(.22,.9,.3,1)', fill: 'backwards' }));
  }
  function placeRail() {
    railEls.forEach(({ el, index, slot }) => {
      const p = products[index];
      sprite(el, p, L.rs);
      el.style.left = `${L.slots[slot]}px`;
      el.style.top = `${L.railY - (p.box[3] * L.rs) / 2}px`;
    });
  }

  // ---------- product state ----------
  function setCopy(i) {
    const p = products[i];
    $.title.textContent = p.name;
    $.price.textContent = formatTRY(p.price);
    $.modelAlt.setAttribute('aria-label', `Model ${p.name} giyiyor, renk ${p.colorName}`);
  }
  function setPill(i) {
    const p = products[i];
    $.pillName.textContent = p.name;
    $.pillMeta.textContent = `${p.colorName} · ${formatTRY(p.price)}`;
    const h = L.mobile ? 40 : 40 * L.u;
    sprite($.pillSprite, p, h / Math.max(p.box[2], p.box[3]));
    $.pill.querySelector('[data-add]').setAttribute('aria-label', `Sepete ekle: ${p.name}`);
  }
  function setDashes(i) {
    $.dashes.forEach((d, k) => d.classList.toggle('is-on', k === i));
    $.edge.style.transform = `translateY(${i * 100}%)`;
    $.edge.parentElement.style.setProperty('--n', n);
  }
  function setWear(i) {
    $.wears.forEach((w, k) => { w.getAnimations().forEach((a) => a.cancel()); w.style.opacity = k === i ? 1 : 0; });
  }
  function applyInstant(i) {
    activeIndex = i;
    setWear(i); setCopy(i); setPill(i); setDashes(i); buildRail(i, false);
  }

  // ---------- the jacket transition ----------
  function go(to, { user = true } = {}) {
    to = mod(to, n);
    if (user) interacted();
    if (transitionTarget !== null) { queuedTarget = to; return; }
    if (to === activeIndex) return;
    if (reduce) { applyInstant(to); $.live.textContent = `${products[to].name}, ${formatTRY(products[to].price)}`; afterCommit(); return; }
    run(to);
  }
  function step(d) { go((queuedTarget ?? transitionTarget ?? activeIndex) + d); }

  function run(to) {
    const from = activeIndex, p = products[to];
    transitionTarget = to;
    wasAuto = autoStep; autoStep = false;
    const ease = 'cubic-bezier(.22,.9,.3,1)';
    const anims = [];
    const A = (el, kf, opt) => { const a = el.animate(kf, opt); anims.push(a); return a; };

    // 0 ms: old plate stays opaque; the new plate goes on top at opacity 0
    const oldP = $.wears[from], newP = $.wears[to];
    oldP.style.opacity = 1;
    newP.getAnimations().forEach((a) => a.cancel());
    newP.style.opacity = 0;
    newP.style.zIndex = ++zc;
    // 420–1180 ms: crossfade the new plate in, above the old one (the bare tee is never visible)
    const fade = A(newP, [{ opacity: 0 }, { opacity: 1 }], { delay: 420, duration: 760, easing: 'linear', fill: 'forwards' });
    fade.onfinish = () => {
      newP.style.opacity = 1; fade.cancel();
      $.wears.forEach((w, k) => { if (k !== to) w.style.opacity = 0; });
    };

    // 60–1070 ms: the packshot flies from the rail onto the model's torso
    const src = railEls.find((r) => r.index === to);
    const left = src ? L.slots[src.slot] : L.slots[0];
    const w = p.box[2] * L.rs, h = p.box[3] * L.rs;
    const top = L.railY - h / 2;
    const fly = sprite(document.createElement('span'), p, L.rs);
    fly.className = 'vt__flyer';
    Object.assign(fly.style, { left: `${left}px`, top: `${top}px`, width: `${w}px`, height: `${h}px` });
    fly.style.backgroundSize = `${SHEET * L.rs}px ${SHEET * L.rs}px`;
    $.flyers.appendChild(fly);
    if (src) src.el.style.visibility = 'hidden';
    const cx = L.ox + 1012 * L.ps, cy = L.oy + 710 * L.ps;
    const k = (0.86 * 600 * L.ps) / w; // ~86% of the worn jacket, from this packshot's real width
    const dx = cx - (left + w / 2), dy = cy - (top + h / 2);
    A(fly, [{ transform: 'translate(0,0) scale(1)' }, { transform: `translate(${dx}px, ${dy}px) scale(${k})` }], { delay: 60, duration: 950, easing: ease, fill: 'both' });
    A(fly, [{ opacity: 1 }, { opacity: 1, offset: 0.45 }, { opacity: 0.6, offset: 0.72 }, { opacity: 0 }], { delay: 60, duration: 1010, fill: 'both' })
      .onfinish = () => fly.remove();

    // 100–300 ms: the other rail packshots fade out
    railEls.forEach((r) => { if (r !== src) r.el.animate([{ opacity: 1 }, { opacity: 0 }], { delay: 100, duration: 200, fill: 'forwards' }); });

    // 100–350 ms: old title and price roll up; 350–800 ms: new ones roll in
    const lines = [$.title, $.price];
    const outs = lines.map((el) => el.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-105%)' }], { delay: 100, duration: 250, easing: 'cubic-bezier(.5,0,.75,0)', fill: 'forwards' }));
    later(350, () => {
      setCopy(to);
      outs.forEach((a) => a.cancel());
      lines.forEach((el) => A(el, [{ transform: 'translateY(105%)' }, { transform: 'translateY(0)' }], { duration: 450, easing: 'cubic-bezier(.22,.9,.3,1)', fill: 'backwards' }));
    });

    // 600 ms: rebuild the rail, pagination and cart pill for the target
    later(600, () => {
      buildRail(to, true);
      setDashes(to);
      const o = A($.pillIn, [{ opacity: 1 }, { opacity: 0 }], { duration: 140, fill: 'forwards' });
      o.onfinish = () => { setPill(to); o.cancel(); A($.pillIn, [{ opacity: 0 }, { opacity: 1 }], { duration: 260 }); };
    });

    // 1200 ms: commit, then run the latest queued target
    later(DUR, () => {
      // if the page was not painting (background tab), land every animation of this step now
      for (const a of anims) if (a.playState !== 'finished' && a.playState !== 'idle') a.finish();
      if (fly.isConnected) fly.remove();
      $.wears.forEach((w, k) => { w.style.opacity = k === to ? 1 : 0; });
      if ($.pillName.textContent !== p.name) setPill(to);
      activeIndex = to;
      transitionTarget = null;
      $.live.textContent = `${p.name}, ${formatTRY(p.price)}`;
      const qd = queuedTarget; queuedTarget = null;
      if (qd !== null && qd !== activeIndex) run(qd);
      else afterCommit();
    });
  }
  let autoStep = false;
  const timers = new Set();
  function later(ms, fn) { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); }

  // ---------- autoplay ----------
  function interacted() { holdUntil = performance.now() + 6000; schedule(6000); }
  function afterCommit() { schedule(Math.max(2000, holdUntil - performance.now())); }
  function schedule(ms) {
    clearTimeout(autoT);
    if (!opened || !playing || reduce) return;
    autoT = setTimeout(tick, ms);
  }
  function tick() {
    if (!opened || !playing) return;
    if (dialog || shopHover || pointerHeld || document.hidden || transitionTarget !== null || !revealDone || !$.platebox.isConnected) { autoT = setTimeout(tick, 500); return; }
    autoStep = true;
    go(activeIndex + 1, { user: false });
  }
  function setPlaying(on) {
    playing = on && !reduce;
    $.auto.setAttribute('aria-pressed', String(playing));
    $.auto.setAttribute('aria-label', playing ? 'Otomatik geçişi duraklat' : 'Otomatik geçişi başlat');
    root.classList.toggle('is-paused', !playing);
    if (playing) schedule(2000); else clearTimeout(autoT);
  }

  // ---------- input ----------
  function onWheel(e) {
    if (dialog) return;
    e.preventDefault();
    let d = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    if (e.deltaMode === 1) d *= 16; else if (e.deltaMode === 2) d *= L.H;
    const now = performance.now();
    if (now - wheel.last > 250 || Math.sign(d) !== Math.sign(wheel.acc)) wheel.acc = 0;
    wheel.last = now;
    wheel.acc += d;
    if (Math.abs(wheel.acc) >= 50 && now - wheel.step >= 140) {
      step(wheel.acc > 0 ? 1 : -1);
      wheel.acc = 0; wheel.step = now;
    }
  }
  function onDown(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    pointerHeld = true;
    drag = { x: e.clientX, y: e.clientY, fired: false, id: e.pointerId };
  }
  function onMove(e) {
    if (!drag || drag.fired) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) <= 40) return;
    drag.fired = true;
    try { hero.setPointerCapture(drag.id); } catch { /* ignore */ }
    const next = Math.abs(dx) > Math.abs(dy) ? dx < 0 : dy < 0; // left / up = next
    step(next ? 1 : -1);
  }
  function onUp() {
    pointerHeld = false;
    if (drag?.fired) suppressClick = performance.now() + 80;
    drag = null;
  }
  function onClickCapture(e) {
    if (performance.now() < suppressClick && hero.contains(e.target)) { e.preventDefault(); e.stopPropagation(); }
  }
  function onClick(e) {
    const t = e.target;
    if (t.closest('[data-dlg-close]')) return closeDialog();
    const dlgEl = t.closest('.vt__dlg');
    if (dlgEl && t === dlgEl) return closeDialog(); // backdrop
    const pick = t.closest('[data-pick]');
    if (pick) { const i = +pick.dataset.pick; closeDialog(); return go(i); }
    if (t.closest('[data-confirm]')) return confirmAdd();
    if (t.closest('[data-close]')) return close();
    if (t.closest('[data-collections]')) return openDialog('collections', t.closest('button'));
    if (t.closest('[data-about]')) return openDialog('about', t.closest('button'));
    if (t.closest('[data-bag]')) { interacted(); return openCart(); }
    if (t.closest('[data-shop], [data-add]')) return openProduct(t.closest('button'));
    if (t.closest('[data-prev]')) return step(-1);
    if (t.closest('[data-next]')) return step(1);
    if (t.closest('[data-auto]')) { interacted(); return setPlaying(!playing); }
    const r = t.closest('[data-rail]');
    if (r) return go(+r.dataset.rail);
  }
  function onKey(e) {
    if (dialog) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeDialog(); }
      else if (e.key === 'Tab') trap(e, dialog);
      return;
    }
    if (e.key === 'Escape') { e.stopPropagation(); return close(); }
    if (e.key === 'Tab') return trap(e, root);
    const nextKeys = ['ArrowRight', 'ArrowDown', 'PageDown'], prevKeys = ['ArrowLeft', 'ArrowUp', 'PageUp'];
    if (nextKeys.includes(e.key)) { e.preventDefault(); step(1); }
    else if (prevKeys.includes(e.key)) { e.preventDefault(); step(-1); }
  }
  function focusables(scope) {
    return [...scope.querySelectorAll('button, a[href], input, [tabindex]:not([tabindex="-1"])')]
      .filter((el) => !el.disabled && el.tabIndex >= 0 && el.offsetParent !== null && !el.closest('[hidden]'));
  }
  function trap(e, scope) {
    let f = focusables(scope);
    if (scope === root) f = f.filter((el) => !el.closest('.vt__dlg'));
    if (scope.querySelector('input[type=radio]')) f = f.filter((el) => el.type !== 'radio' || el.checked);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  // ---------- dialogs (shared focus management) ----------
  function openDialog(name, from) {
    interacted();
    closeDialog(false);
    dialog = root.querySelector(`[data-dlg="${name}"]`);
    dialogOpener = from || document.activeElement;
    dialog.hidden = false;
    clearTimeout(autoT);
    (dialog.querySelector('input:checked') || focusables(dialog)[0])?.focus();
  }
  function closeDialog(restore = true) {
    if (!dialog) return;
    dialog.hidden = true;
    dialog = null;
    if (restore) dialogOpener?.focus?.();
    dialogOpener = null;
    if (opened) schedule(Math.max(2000, holdUntil - performance.now()));
  }
  function openProduct(from) {
    const p = products[transitionTarget ?? activeIndex];
    const d = root.querySelector('[data-dlg="product"]');
    d.dataset.index = transitionTarget ?? activeIndex;
    d.querySelector('[data-prod-name]').textContent = p.name;
    d.querySelector('[data-prod-meta]').textContent = `Renk: ${p.colorName}`;
    d.querySelector('[data-prod-price]').textContent = formatTRY(p.price);
    d.querySelector('[data-prod-img]').src = p.thumb;
    size = 'M';
    d.querySelectorAll('input[name="vt-size"]').forEach((r) => { r.checked = r.value === 'M'; });
    openDialog('product', from);
  }
  function confirmAdd() {
    const d = root.querySelector('[data-dlg="product"]');
    const p = products[+d.dataset.index];
    addToCart(p, size, { quiet: true });
    $.live.textContent = `Sepete eklendi: ${p.name}, beden ${size}. Sepette ${cartCount()} ürün.`;
    closeDialog(false);
    refreshCount();
    openCart();
  }
  function refreshCount() {
    if (!built) return;
    const c = cartCount();
    $.count.hidden = c === 0;
    $.count.textContent = c;
    $.count.classList.remove('bump'); void $.count.offsetWidth; $.count.classList.add('bump');
  }

  // ---------- loading reveal ----------
  async function reveal() {
    revealDone = false;
    if (reduce) { $.tiles.replaceChildren(); revealDone = true; return; }
    const cols = L.mobile ? 5 : 10, rows = L.mobile ? 9 : 6;
    $.tiles.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
    $.tiles.style.gridTemplateRows = `repeat(${rows}, 1fr)`;
    const tiles = Array.from({ length: cols * rows }, () => document.createElement('i'));
    $.tiles.replaceChildren(...tiles);
    $.tiles.hidden = false;
    const ready = Promise.all([$.base, $.wears[activeIndex]].map((img) => img.decode().catch(() => {})));
    await Promise.race([ready, new Promise((r) => setTimeout(r, 1800))]);
    for (let i = tiles.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [tiles[i], tiles[j]] = [tiles[j], tiles[i]]; } // Fisher–Yates
    const gap = 600 / tiles.length;
    const t0 = performance.now();
    await new Promise((resolve) => {
      const safety = setTimeout(resolve, 1000);
      const frame = (now) => {
        const k = Math.min(tiles.length, Math.floor((now - t0) / gap) + 1);
        for (let i = 0; i < k; i++) tiles[i].style.visibility = 'hidden';
        if (k >= tiles.length) { clearTimeout(safety); resolve(); } else requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
    $.tiles.hidden = true;
    $.tiles.replaceChildren();
    revealDone = true;
  }

  // ---------- open / close ----------
  async function open() {
    if (!built) build();
    if (opened) return;
    opener = document.activeElement;
    opened = true;
    root.hidden = false;
    root.classList.remove('is-closing');
    document.body.classList.add('vt-open');
    onOpenChange?.(true);
    refreshCount(); $.count.classList.remove('bump');
    setCopy(activeIndex); // the phone layout measures the copy block, so fill it first
    layout();
    applyInstant(activeIndex);
    setPlaying(playing);
    clearTimeout(autoT);
    root.querySelector('[data-close]').focus({ preventScroll: true });
    await reveal();
    if (!opened) return;
    if (playing) schedule(Math.max(2000, holdUntil - performance.now()));
  }
  function close() {
    if (!opened) return;
    closeDialog(false);
    opened = false;
    clearTimeout(autoT);
    root.classList.add('is-closing');
    setTimeout(() => { if (!opened) root.hidden = true; }, reduce ? 0 : 350);
    document.body.classList.remove('vt-open');
    onOpenChange?.(false);
    opener?.focus?.({ preventScroll: true });
  }

  return { open, close, refreshCount, get isOpen() { return opened; } };
}
