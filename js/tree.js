// One step of writing: guess a tree, check it in one pass, keep a branch.
(() => {
  const { $, $$, LAYERS } = GTD;
  // keep: the branch the model agrees with. side: [where it leaves that branch, ...guesses]. 16 guesses in all.
  const DATA = {
    code: {
      name: 'Code', avg: 5.8, start: 'function mean(values, n) { let total = 0;',
      steps: [
        { keep: [' for', ' (', 'let', ' i', ' =', ' 0'], side: [[0, ' while', ' (', 'n'], [0, ' const', ' mean'], [1, ' each'], [2, 'const', ' v', ' of'], [5, ' 1']] },
        { keep: [';', ' i', ' <', ' n', ';'], side: [[0, ',', ' j', ' ='], [1, ' let'], [2, ' <=', ' n'], [2, ' !='], [3, ' values', '.length'], [3, ' 10'], [4, ' -']] },
        { keep: [' i', '++', ')', ' {', ' total', ' +=', ' values'], side: [[0, ' n', '--'], [1, ' +=', ' 1', ')'], [3, ' total'], [4, ' if', ' ('], [6, ' i']] },
        { keep: ['[', 'i', ']', ';', ' }'], side: [[0, '.at', '(', 'i'], [0, '.pop', '('], [1, 'n', ' -'], [2, ' +', ' 1'], [3, ' *'], [4, ' total']] },
        { keep: [' return', ' total', ' /', ' n', ';', ' }'], side: [[0, ' console', '.log', '('], [0, ' total', ' /='], [1, ' values'], [2, ' *', ' n'], [3, ' values'], [4, ' +']] },
      ],
    },
    prose: {
      name: 'Italian prose', avg: 2.5, start: 'La sera il mare',
      steps: [
        { keep: [' era', ' calmo'], side: [[0, ' si', ' calma', ' e'], [0, ' diventa', ' scuro'], [0, ' cambia', ' colore'], [0, ' brilla'], [1, ' quasi', ' fermo'], [1, ' nero'], [1, ' piatto', ' come'], [1, ' una']] },
        { keep: [' e', ' le', ' barche'], side: [[0, ',', ' ma', ' freddo'], [0, ' come', ' un', ' lago'], [1, ' la', ' luna'], [1, ' il', ' cielo'], [1, ' i'], [2, ' luci'], [2, ' onde']] },
        { keep: [' tornavano', ' piano'], side: [[0, ' dormivano', ' in', ' porto'], [0, ' dondolavano'], [0, ' dei', ' pescatori'], [0, ' erano', ' già', ' ferme'], [1, ' a', ' riva'], [1, ' in', ' porto'], [1, ' tutte']] },
        { keep: [' verso', ' il', ' molo'], side: [[0, ',', ' una', ' alla'], [0, ' nel', ' buio'], [0, ' a', ' casa'], [1, ' la', ' riva'], [1, ' casa'], [2, ' porto', ' vecchio'], [2, ' faro']] },
      ],
    },
    reason: {
      name: 'Reasoning', avg: 4.9, start: 'The train leaves at 9:40 and the walk takes 15 minutes,',
      steps: [
        { keep: [' so', ' I', ' must', ' leave', ' by'], side: [[0, ' and', ' the', ' platform'], [0, ' which', ' means'], [1, ' you', ' need'], [1, ' we'], [2, ' should'], [2, ' have', ' to']] },
        { keep: [' 9', ':', '25', '.'], side: [[0, ' about', ' 9'], [0, ' the', ' latest'], [2, '20', ' to'], [2, '30'], [2, '15'], [3, ',', ' at', ' the'], [3, ' or']] },
        { keep: [' If', ' I', ' stop', ' for', ' coffee', ','], side: [[0, ' But', ' if', ' the'], [0, ' That', ' leaves'], [2, ' walk', ' slowly'], [3, ' to'], [4, ' a'], [5, ' first']] },
        { keep: [' 9', ':', '15', ' is', ' safer'], side: [[0, ' I', ' need', ' ten'], [0, ' then', ' 9'], [2, '10', ' would'], [2, '05'], [3, ' would', ' be'], [4, ' better']] },
      ],
    },
  };
  const grove = $('#grove'), twigs = $('#twigs'), leaves = $('#leaves'), ctx = $('#ctx'), fresh = $('#fresh'), said = $('#said');
  const next = $('#next'), auto = $('#auto'), sweep = $('#sweep'), keeps = $('#keeps');
  sweep.innerHTML = '<i></i>'.repeat(LAYERS);
  const cells = [...sweep.children];
  keeps.innerHTML = Object.entries(DATA).map(([k, d]) => `<div data-k="${k}"><p><b>${d.name}</b>: ${d.avg} tokens kept per step <em>measured</em></p><div class="rows"><i style="--n:${d.avg}"></i></div></div>`).join('');

  let up = 0, lanes = [];                                         // lanes above the kept branch
  let kind = 'code', n = 0, phase = 0, nodes = [], timers = [], running = false;
  const later = (ms, fn) => timers.push(setTimeout(fn, GTD.calm ? 0 : ms));
  const clear = () => { timers.forEach(clearTimeout); timers = []; };
  const step = () => DATA[kind].steps[n];

  function build() {
    const { keep, side } = step(), W = grove.clientWidth, slim = W < 700;
    leaves.replaceChildren(); twigs.replaceChildren();
    const leaf = (text, ok, depth) => {
      const el = document.createElement('span');
      el.className = 'leaf'; el.textContent = text.trim(); el.style.opacity = 0;
      el.style.setProperty('--r', (Math.random() * 70 - 35).toFixed(0) + 'deg');
      leaves.append(el);
      return { el, ok, depth, w: el.offsetWidth };
    };
    const main = keep.map((t, i) => leaf(t, true, i));
    const arms = side.map(([at, ...t]) => ({ at, list: t.map((s, i) => leaf(s, false, at + i)) })).sort((a, b) => b.at - a.at);
    // Gaps as wide as the page allows.
    const sum = a => a.reduce((s, l) => s + l.w, 0);
    const need = Math.max(sum(main) / 1, ...arms.map(a => sum(main.slice(0, a.at)) + sum(a.list)));
    const count = Math.max(main.length, ...arms.map(a => a.at + a.list.length));
    const gap = Math.max(5, Math.min(140, (W - need - 16) / count)), row = slim ? 42 : 54, mid = (up + .5) * row;
    const put = (list, x, y) => list.forEach(l => { l.x = x + l.w / 2; l.y = y; l.x0 = x; x += l.w + gap; l.x1 = x - gap; });
    put(main, 8 + gap, mid);
    const used = {};
    for (const a of arms) {
      const x = a.at ? main[a.at - 1].x1 + gap : 8 + gap, end = x + sum(a.list) + gap * a.list.length;
      let r = 0;
      for (const c of [1, -1, 2, -2, 3, -3, 4, -4]) if (!(used[c] ?? []).some(([s, e]) => x < e && end > s)) { r = c; break; }
      (used[r] ??= []).push([x - gap, end]);
      put(a.list, x, mid + r * row);
    }
    lanes = Object.keys(used).map(Number);
    nodes = [...main, ...arms.flatMap(a => a.list)];
    for (const l of nodes) { l.el.style.left = l.x + 'px'; l.el.style.top = l.y + 'px'; }
    const wire = (from, to) => {
      const a = from ? [from.x1, from.y] : [4, mid], b = [to.x0, to.y], k = Math.max(10, (b[0] - a[0]) * .6);
      to.wire = GTD.svg('path', { d: `M${a}C${a[0] + k} ${a[1]} ${b[0] - k} ${b[1]} ${b}` });
      to.wire.style.opacity = 0;
      twigs.append(to.wire);
    };
    main.forEach((l, i) => wire(main[i - 1], l));
    arms.forEach(a => a.list.forEach((l, i) => wire(i ? a.list[i - 1] : main[a.at - 1], l)));
    twigs.append(GTD.svg('circle', { cx: 4, cy: mid, r: 6, fill: '#12101c' }));
  }

  const PHASES = [
    { next: 'Check it', run() {                                   // grow
      if (fresh.textContent) { ctx.textContent += fresh.textContent; fresh.textContent = ''; }
      cells.forEach(c => c.className = '');
      build();
      const deep = Math.max(...nodes.map(l => l.depth));
      for (let d = 0; d <= deep; d++) later(60 + d * 130, () => nodes.filter(l => l.depth === d).forEach(l => { l.el.style.opacity = 1; l.wire.style.opacity = 1; }));
      said.textContent = 'The drafter guesses 16 tokens: one tree, many ways to go on.';
      return 1500;
    } },
    { next: 'Keep the branch', run() {                            // check
      const T = 1000, f = GTD.first;
      cells.forEach((c, i) => later(i / LAYERS * T, () => { c.className = i < f ? 'f' : 'm'; }));
      later(f / LAYERS * T, () => nodes.forEach(l => l.el.classList.add('blue')));
      later(T, () => nodes.forEach(l => l.ok && l.el.classList.replace('blue', 'ink')));
      said.textContent = 'One pass through the 52 layers checks all 16 at once: first card, cable, main card.';
      return 1900;
    } },
    { next: 'Grow the next tree', run() {                         // keep
      const k = step().keep;
      nodes.forEach(l => { if (!l.ok) { l.el.classList.add('fall'); l.wire.style.opacity = 0; } });
      fresh.textContent = k.join('');
      const rows = $(`[data-k=${kind}] .rows`, keeps);
      if (rows.children.length > DATA[kind].steps.length) while (rows.children.length > 1) rows.lastChild.remove();
      const bar = document.createElement('i');
      bar.style.cssText = `--n:${k.length};opacity:.45`;
      rows.append(bar);
      said.textContent = `${k.length} tokens stay, written in one step. On the real machine that takes 41.6 milliseconds.`;
      n++;
      if (n === DATA[kind].steps.length) { n = 0; this.end = true; }
      return 1700;
    } },
  ];
  function advance() {
    clear();
    if (phase === 0 && PHASES[2].end) { PHASES[2].end = false; ctx.textContent = DATA[kind].start; fresh.textContent = ''; }
    const wait = PHASES[phase].run();
    next.textContent = PHASES[phase].next;
    phase = (phase + 1) % 3;
    if (running) timers.push(setTimeout(again, GTD.calm ? 1500 : wait));
  }
  // Waits while the section is off screen or the tab is hidden.
  const again = () => { if (watch.seen) advance(); else timers.push(setTimeout(again, 400)); };
  const watch = GTD.scene(grove, () => false);
  function run(on) {
    running = on;
    auto.textContent = on ? 'Stop' : 'Let it run';
    auto.setAttribute('aria-pressed', on);
    if (on) advance(); else clear();
  }
  function reset() {
    run(false); clear(); phase = 0; PHASES[2].end = false;
    let low = 0, high = 0;                                        // room for the tallest tree of this text
    for (n = 0; n < DATA[kind].steps.length; n++) { build(); low = Math.max(low, ...lanes); high = Math.min(high, ...lanes); }
    n = 0; up = -high;
    grove.style.height = (low - high + 1) * (grove.clientWidth < 700 ? 42 : 54) + 'px';
    ctx.textContent = DATA[kind].start; fresh.textContent = '';
    advance();                                                    // opens with a tree already grown
  }
  next.addEventListener('click', () => { if (running) run(false); advance(); });
  auto.addEventListener('click', () => run(!running));
  $$('input[name=tkind]').forEach(i => i.addEventListener('change', () => { kind = i.value; reset(); }));
  let w = grove.clientWidth;
  new ResizeObserver(() => { if (Math.abs(grove.clientWidth - w) > 4) { w = grove.clientWidth; reset(); } }).observe(grove);
  reset();
  GTD.trees = DATA;
})();
