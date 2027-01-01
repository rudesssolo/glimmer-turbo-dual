// The 52 layers as blocks in scale with the memory they take.
(() => {
  const { $, $$, LAYERS, whole, int, svg } = GTD;
  const SIZE = [16384, 12288], USABLE = 11300, FIXED = [280, 3250], LAYER = 240, SHARE = 136, PICTURES = 2300, LOW = 2048;
  const POINTS = [[16, 43.4, 1402], [19, 41.6, 1533], [22, 40.6, 1683]];
  const box = $('#tanks'), slider = $('#layers'), pics = $('#pics'), alarm = $('#alarm');
  const boxes = [$('#boxA'), $('#boxB')];
  boxes[0].innerHTML = '<div class="fix" data-f></div><div class="fix" data-p>Picture reader</div>';
  boxes[1].innerHTML = '<div class="room">Keep 2,048 free</div><div class="fix" data-f>Output, drafter, work space</div><div class="gone" data-g></div>';
  const lays = $('#lays');
  lays.innerHTML = Array.from({ length: LAYERS }, () => '<i><b></b></i>').join('');
  const items = [...lays.children];

  const win = () => $('#win2').checked ? 2 : 1;
  const wholes = (a, b) => { let n = 0; for (let i = a; i < b; i++) n += whole(i); return n; };
  function free() {
    const w = win(), f = GTD.first;
    return [
      SIZE[0] - FIXED[0] - LAYER * f - SHARE * w * wholes(0, f) - (pics.checked ? PICTURES : 0),
      USABLE - FIXED[1] - LAYER * GTD.main - SHARE * w * wholes(f, LAYERS),
    ];
  }
  const speed = m => {
    const j = m <= 19 ? 0 : 1, [a, b] = [POINTS[j], POINTS[j + 1]], k = (m - a[0]) / (b[0] - a[0]);
    return { step: a[1] + k * (b[1] - a[1]), read: a[2] + k * (b[2] - a[2]), measured: POINTS.some(p => p[0] === m) };
  };

  function place(el, left, width) { el.style.left = left + 'px'; el.style.width = Math.max(0, width) + 'px'; }
  function draw() {
    const k = boxes[0].clientWidth / SIZE[0], w = win(), f = GTD.first, [fa, fb] = free();
    const at = boxes.map(b => { const r = b.getBoundingClientRect(), o = box.getBoundingClientRect(); return [r.left - o.left, r.top - o.top, r.height]; });
    let x = [0, 0];
    items.forEach((el, i) => {
      const c = i < f ? 0 : 1, extra = whole(i) ? SHARE * w : 0, wide = (LAYER + extra) * k;
      el.style.width = wide + 'px'; el.style.height = at[c][2] + 'px';
      el.style.setProperty('--c', c ? '#ff4a1c' : '#1238ff');
      el.style.transform = `translate(${at[c][0] + x[c]}px, ${at[c][1]}px)`;
      el.firstChild.style.width = extra * k + 'px';
      x[c] += wide;
    });
    place($('[data-f]', boxes[0]), (SIZE[0] - FIXED[0]) * k, FIXED[0] * k);
    place($('[data-p]', boxes[0]), (SIZE[0] - FIXED[0] - (pics.checked ? PICTURES : 0)) * k, pics.checked ? PICTURES * k : 0);
    $('[data-p]', boxes[0]).style.visibility = pics.checked ? '' : 'hidden';
    place($('.room', boxes[1]), (USABLE - FIXED[1] - LOW) * k, LOW * k);
    place($('[data-f]', boxes[1]), (USABLE - FIXED[1]) * k, FIXED[1] * k);
    place($('[data-g]', boxes[1]), USABLE * k, (SIZE[1] - USABLE) * k);

    $('#nA').textContent = f + ' layers'; $('#nB').textContent = GTD.main + ' layers';
    $('#freeA').textContent = int(fa); $('#freeB').textContent = int(fb);
    slider.value = GTD.main; $('#mainOut').textContent = GTD.main;
    boxes[1].classList.toggle('low', fb < LOW);
    const text = fb < LOW ? `Too tight: the main card has ${int(fb)} MiB free. It also draws the desktop, so keep at least 2,048.` : '';
    if (alarm.textContent !== text) alarm.textContent = text;

    const s = speed(GTD.main);
    $('#step').textContent = s.step.toFixed(1); $('#read').textContent = int(s.read);
    for (const id of ['#stepTag', '#readTag']) { $(id).textContent = s.measured ? 'measured' : 'estimate'; $(id).classList.toggle('est', !s.measured); }
    curve();
  }

  const plot = $('#curve');
  function curve() {
    const W = plot.clientWidth, H = plot.clientHeight;
    if (!W) return;
    const X = m => 24 + (m - 16) / 6 * (W - 64), Y = v => H - 34 - (v - 1402) / 281 * (H - 66);
    plot.replaceChildren();
    const add = (t, a, s) => plot.append(svg(t, a, s));
    add('path', { d: 'M' + POINTS.map(p => X(p[0]) + ' ' + Y(p[2])).join('L'), fill: 'none', stroke: '#85838c', 'stroke-width': 2, 'stroke-dasharray': '5 5' });
    for (let m = 16; m <= 22; m++) {
      const s = speed(m), here = m === GTD.main;
      add('circle', { cx: X(m), cy: Y(s.read), r: here ? 9 : 6, fill: here ? '#12101c' : s.measured ? '#85838c' : '#f4f5f2', stroke: here ? '#12101c' : '#85838c', 'stroke-width': 2 });
      if (here || s.measured) add('text', { x: X(m), y: Y(s.read) - 16, 'text-anchor': 'middle', 'font-size': 15, 'font-weight': here ? 700 : 400, fill: here ? '#12101c' : '#5d5b66' }, here || Math.abs(m - GTD.main) > (W < 420 ? 2 : 1) ? int(s.read) : '');
      add('text', { x: X(m), y: H - 6, 'text-anchor': 'middle', 'font-size': 15, 'font-weight': here ? 700 : 400, fill: here ? '#12101c' : '#5d5b66' }, m);
    }
  }

  slider.addEventListener('input', () => GTD.setMain(+slider.value));
  pics.addEventListener('change', draw);
  $$('input[name=win]').forEach(i => i.addEventListener('change', draw));
  // Drag a block sideways: to the right the first card gets more layers, to the left the main one.
  let grab = null;
  lays.addEventListener('pointerdown', e => {
    grab = { x: e.clientX, main: GTD.main, i: items.indexOf(e.target.closest('i')), far: false };
    lays.setPointerCapture(e.pointerId);
  });
  lays.addEventListener('pointermove', e => {
    if (!grab) return;
    const d = e.clientX - grab.x;
    if (Math.abs(d) > 5) grab.far = true;
    if (grab.far) GTD.setMain(grab.main - d / Math.max(12, boxes[0].clientWidth * .02));
  });
  lays.addEventListener('pointerup', () => {                       // a simple click moves that block to the other card
    if (grab && !grab.far && grab.i >= 0) GTD.setMain(grab.i < GTD.first ? LAYERS - grab.i : LAYERS - grab.i - 1);
    grab = null;
  });
  lays.addEventListener('pointercancel', () => { grab = null; });
  GTD.onCut(draw);
  new ResizeObserver(draw).observe(box);
})();
