// Two engines write 500 tokens at their measured speeds.
(() => {
  const { $, $$ } = GTD, TOTAL = 500;
  const SPEED = { code: [62.0, 131.9], prose: [27.2, 64.1], reason: [49.9, 124.1] };
  const NAME = { code: 'code', prose: 'Italian prose', reason: 'reasoning' };
  const lanes = ['#laneRef', '#laneDual'].map(id => {
    const el = $(id);
    return { n: $('[data-n]', el), rate: $('[data-rate]', el), clock: $('[data-clock]', el), pre: $('[data-text]', el), shown: -1 };
  });
  const verdict = $('#verdict'), go = $('#go');
  let kind = 'code', time = 0, running = false, ends = [];

  // Where each of the 500 tokens ends in the text.
  for (const k in GTD.samples) {
    const text = GTD.samples[k], cuts = [0], re = /\s*[A-Za-zÀ-ÿ]{1,5}|\s*\d{1,3}|\s*[^\sA-Za-zÀ-ÿ\d]|\s+/g;
    while (re.exec(text)) cuts.push(re.lastIndex);
    GTD.samples[k] = { text, ends: Array.from({ length: TOTAL + 1 }, (_, i) => cuts[Math.round(i / TOTAL * (cuts.length - 1))]) };
  }

  // 500 marks for each side. Dual prints in two inks: blue first, vermilion over it, and it turns black.
  const rows = ['#trackRef', '#trackDual'].map((id, i) => GTD.canvas($(id), s => paint(s, i, 0)));
  function paint({ ctx, w, h }, i, n) {
    if (!w) return;
    const step = w / TOTAL, bar = Math.max(step * .66, .6), lead = Math.max(6, Math.round(14 / step)), end = n >= TOTAL;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#c9cac7';
    for (let k = 0; k < TOTAL; k += 10) ctx.fillRect(k * step, h - 4, bar, 4);
    for (let k = 0; k < n; k++) {
      ctx.fillStyle = !i ? '#85838c' : end || k < n - 2 * lead ? '#12101c' : k < n - lead ? '#ff4a1c' : '#1238ff';
      ctx.fillRect(k * step, 0, bar, h);
    }
  }

  function show() {
    const speed = SPEED[kind], s = GTD.samples[kind];
    const n = speed.map(v => Math.min(TOTAL, Math.floor(time * v + 1e-9)));
    lanes.forEach((l, i) => {
      if (n[i] === l.shown) { if (n[i] < TOTAL) l.clock.textContent = time.toFixed(1) + ' s'; return; }
      l.shown = n[i];
      l.n.textContent = n[i];
      l.clock.textContent = Math.min(time, TOTAL / speed[i]).toFixed(1) + ' s';
      const end = s.ends[n[i]], rest = document.createElement('s'), caret = document.createElement('i');
      rest.textContent = s.text.slice(end);                       // what is still to be written, in pale
      l.pre.replaceChildren(s.text.slice(0, end), ...(n[i] < TOTAL ? [caret, rest] : []));
      l.pre.scrollTop = n[i] < TOTAL ? caret.offsetTop - l.pre.clientHeight * .62 : l.pre.scrollHeight;
    });
    rows.forEach((r, i) => paint(r, i, n[i]));
    return n;
  }

  const [T0, T1] = [0, 1].map(i => k => TOTAL / SPEED[k][i]);
  function rest() {
    running = false; time = 0;
    lanes.forEach((l, i) => { l.shown = -1; l.rate.textContent = SPEED[kind][i].toFixed(1); l.pre.classList.toggle('words', kind !== 'code'); });
    go.textContent = 'Start';
    verdict.textContent = `Ready. Expected times: llama.cpp ${T0(kind).toFixed(1)} seconds, Dual ${T1(kind).toFixed(1)} seconds.`;
    show();
  }

  let said = false;
  const scene = GTD.scene($('#race'), dt => {
    if (!running) return false;
    time += dt0(dt);
    const n = show();
    if (n[1] === TOTAL && !said) { said = true; verdict.textContent = `Dual is done after ${T1(kind).toFixed(1)} seconds, ${TOTAL - n[0]} tokens ahead. llama.cpp is still writing.`; }
    if (n[0] === TOTAL) {
      running = false; go.textContent = 'Again';
      verdict.textContent = `llama.cpp took ${T0(kind).toFixed(1)} seconds, Dual ${T1(kind).toFixed(1)}. In the same time Dual would have written ${GTD.int(T0(kind) * SPEED[kind][1])} tokens of ${NAME[kind]}.`;
      return false;
    }
  });
  // Real elapsed time, not the frame's limited step: pauses are cut out because the scene restarts from zero.
  let last = 0;
  function dt0(dt) { const now = performance.now(), d = dt && last ? (now - last) / 1000 : 0; last = now; return d; }

  go.addEventListener('click', () => {
    rest(); running = true; said = false; last = 0;
    go.textContent = 'Restart';
    verdict.textContent = 'Writing.';
    scene.wake();
  });
  $$('input[name=kind]').forEach(i => i.addEventListener('change', () => { kind = i.value; rest(); }));
  rest();
})();
