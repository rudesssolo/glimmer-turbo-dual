// Shared state: where the model is cut. Every drawing listens to it.
window.GTD = (() => {
  const LAYERS = 52, listeners = [], calm = matchMedia('(prefers-reduced-motion: reduce)');
  const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const api = {
    LAYERS, $, $$, clamp, main: 19,
    get first() { return LAYERS - api.main; },
    get calm() { return calm.matches; },
    onCut(fn) { listeners.push(fn); fn(); },
    setMain(n) {
      n = clamp(Math.round(n), 16, 22);
      if (n === api.main) return;
      api.main = n;
      listeners.forEach(fn => fn());
    },
    whole: i => i % 4 === 3,
    int: n => Math.round(n).toLocaleString('en-US'),
    embedded: false,
    svg(tag, attrs, text) {
      const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
      for (const k in attrs) e.setAttribute(k, attrs[k]);
      if (text != null) e.textContent = text;
      return e;
    },
    // Canvas sized to its box, pixel ratio limited to 2.
    canvas(cv, draw) {
      const ctx = cv.getContext('2d'), s = { ctx, w: 0, h: 0, r: 1 };
      const fit = () => {
        const w = cv.clientWidth, h = cv.clientHeight, r = Math.min(devicePixelRatio || 1, 2);
        if (!w || !h || (w === s.w && h === s.h && r === s.r)) return;
        Object.assign(s, { w, h, r });
        cv.width = Math.round(w * r); cv.height = Math.round(h * r);
        ctx.setTransform(r, 0, 0, r, 0, 0);
        draw(s);
      };
      new ResizeObserver(fit).observe(cv);               // also fires once at the start
      return s;
    },
    // Runs frame(dt) only while the element is on screen and the tab is visible. frame returns false to rest.
    scene(el, frame) {
      let seen = false, id = 0, last = 0, wants = false;
      const tick = now => {
        id = 0;
        const dt = last ? Math.min(.05, (now - last) / 1000) : 0;
        last = now;
        wants = frame(dt, now) !== false;
        if (wants) run();
      };
      const run = () => { if (!id && seen && !document.hidden) id = requestAnimationFrame(tick); };
      const stop = () => { cancelAnimationFrame(id); id = 0; last = 0; };
      const look = () => { if (seen && !document.hidden) { if (wants) run(); } else stop(); };
      new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; look(); }).observe(el);
      document.addEventListener('visibilitychange', look);
      return { wake() { if (!wants) last = 0; wants = true; run(); }, get seen() { return seen && !document.hidden; } };
    },
  };

  // Headings are printed twice, the second plate slides into register when they come into view.
  const big = $$('h1,h2').filter(h => !h.closest('.cards,.tensor,.start'));
  const reg = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('off', !e.isIntersecting && !api.calm)), { rootMargin: '0px 0px -5% 0px' });
  big.forEach(h => { h.dataset.t = h.textContent; h.classList.add('print'); reg.observe(h); });
  const h1 = $('h1');
  if (matchMedia('(hover:hover)').matches) addEventListener('pointermove', e => {
    if (!api.calm && scrollY < innerHeight) h1.style.setProperty('--miss', ((e.clientX / innerWidth - .5) * 7).toFixed(1) + 'px');
  }, { passive: true });

  // The ruler: scrolling the page goes down the 52 layers.
  const ruler = $('.ruler');
  ruler.innerHTML = Array.from({ length: LAYERS }, (_, i) => `<i style="top:${(i / 51 * 100).toFixed(2)}%"></i>`).join('');
  const marks = [...ruler.children];
  let now = -1;
  const roll = () => {
    const n = clamp(Math.round(scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight) * 51), 0, 51);
    if (n !== now) { marks[now]?.classList.remove('now'); marks[now = n].classList.add('now'); }
  };
  addEventListener('scroll', roll, { passive: true });
  roll();
  api.onCut(() => {
    marks.forEach((m, i) => m.classList.toggle('f', i < api.first));
    document.documentElement.style.setProperty('--cut', (api.first / LAYERS * 100).toFixed(2) + '%');
  });

  // Copy button
  const copied = $('#copied');
  $('#copy').addEventListener('click', async () => {
    const text = $('#cmds').textContent;
    let ok = true;
    try { await navigator.clipboard.writeText(text); } catch {
      const t = Object.assign(document.createElement('textarea'), { value: text });
      t.style.cssText = 'position:fixed;opacity:0';
      document.body.append(t); t.select();
      try { ok = document.execCommand('copy'); } catch { ok = false; }
      t.remove();
    }
    copied.textContent = ok ? 'Copied. Paste them in PowerShell.' : 'The browser refused. Select the text and copy it by hand.';
  });
  return api;
})();
