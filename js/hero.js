// The opening: the word GLIMMER as 52 slabs. Scrolling tilts it, opens it and hands the two parts to the two cards.
(() => {
  const { $, clamp, LAYERS, Stack } = GTD;
  const stage = $('#top'), pin = $('#pin'), base = $('.base'), one = $('.cap.one'), cv = $('#word'), grip = $('#grip'), tag = $('#tag'), tape = $('#tape');
  const sides = [$('#sideA'), $('#sideB')], wire = $('#wire'), plugs = [$('#plugA'), $('#plugB')], bead = $('#bead');
  let stack = null;
  try { stack = new Stack(cv, 'GLIMMER'); } catch (e) { console.info('3D is not available:', e.message); }
  if (!stack?.gl) { stage.classList.add('flat'); flat(); return; }

  let W = 0, H = 0, keys = [], apart = [0, 0], px = 1, ready = false, slim = false;
  const mix = (a, b, k) => a + (b - a) * k, smooth = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };

  // Three poses: the word, the open stack, the two parts side by side.
  function layout() {
    W = pin.clientWidth; H = pin.clientHeight;
    if (!W || !H) return;
    stack.size(W, H, Math.min(devicePixelRatio || 1, 2));
    slim = W <= 900;
    const w = stack.width, pad = parseFloat(getComputedStyle(base).paddingLeft), head = slim ? 112 : 74;
    px = (W - 2 * pad) / w;
    const room = H - base.offsetHeight - head, gapPx = slim ? 66 : clamp(W * .04, 52, 84);
    const tall = clamp(room - gapPx - 26, 150, px * w * (slim ? 1 : .42)), row = tall / LAYERS / px, gap = gapPx / px, deep = Math.min(row * LAYERS * .5, w * .15);
    const all = { row, cell: slim ? 5.5 : 7, cut: GTD.first };
    apart = slim ? [0, row * LAYERS * .5] : [w * .56, 0];
    cut = GTD.first;
    const k0 = stack.frame({ ...all, gap, depth: deep * .36, yaw: -.13, pitch: .11, spread: 0, q: 0 }, [pad, head, W - pad, head + room - 14], part);
    const k1 = stack.frame({ ...all, gap: gap * .7, depth: deep, yaw: -.62, pitch: .52, spread: 1.1, q: 0 }, slim ? [pad, H * .06, W - pad, H - one.offsetHeight - 60] : [Math.max(W * .4, pad + 470), H * .07, W - pad, H * .95], part);
    const floor = H - $('.cap.two').offsetHeight - 70;             // the last caption rests at the bottom
    const k2 = stack.frame({ ...all, gap, depth: deep, yaw: -.42, pitch: .42, spread: .3, q: 1 }, [pad, slim ? H * .05 + 24 : H * .08, W - pad, Math.min(floor - 44, H * .6)], part);
    keys = [k0, k1, k2];
    ready = true;
  }
  // Where the two parts go when they stand apart: each one turns around its own middle.
  function part(s) {
    const step = s.row * (1 + s.spread), mid = -(LAYERS * step + s.gap) / 2, c = Math.cos(s.pitch), n = Math.sin(s.pitch), q = s.q;
    const a = mid + cut * step / 2, b = mid + (cut + LAYERS) / 2 * step + s.gap;
    return { a: [-apart[0] * q, (a * c + apart[1]) * q, a * n * q], b: [apart[0] * q, (b * c - apart[1]) * q, b * n * q] };
  }

  let now = null, cut = GTD.first, t = 0, age = 0, done = -1, turn = 1, mx = 0, my = 0, grabbed = false;
  const vel = new Float32Array(LAYERS);
  const progress = () => clamp(-stage.getBoundingClientRect().top / Math.max(1, stage.offsetHeight - H), 0, 1);
  function pose(p) {
    if (GTD.calm) return { ...keys[p < .2 ? 0 : p < .66 ? 1 : 2] };
    const [a, b, k] = p < .44 ? [0, 1, smooth(.03, .38, p)] : [1, 2, smooth(.5, .86, p)], o = {};
    for (const n in keys[a]) if (typeof keys[a][n] === 'number') o[n] = mix(keys[a][n], keys[b][n], k);
    return o;
  }

  const PASS = 2.5, CABLE = .3, REST = .35, INTRO = 1.5;
  function where() {
    const run = PASS - REST - CABLE, a = run * GTD.first / LAYERS;
    if (t < a) return [t / a * GTD.first, -1];
    if (t < a + CABLE) return [GTD.first - .01, (t - a) / CABLE];
    return [GTD.first + (t - a - CABLE) / (run - a) * GTD.main, -1];
  }
  const ease = k => 1 - (1 - clamp(k, 0, 1)) ** 4;

  function frame(dt) {
    if (!ready) return false;
    const p = progress(), aim = pose(p), calm = GTD.calm;
    const k = now && !calm ? 1 - Math.exp(-dt * 9) : 1;
    now ??= { ...aim };
    let moving = false;
    for (const n in aim) if (typeof aim[n] === 'number') { const d = aim[n] - (now[n] ?? aim[n]); if (Math.abs(d) > 1e-4) moving = true; now[n] = (now[n] ?? aim[n]) + d * k; }
    const q = now.q;
    cut += (GTD.first - cut) * (calm ? 1 : Math.min(1, dt * 14));
    if (Math.abs(cut - GTD.first) < .005) cut = GTD.first; else moving = true;

    const s = { ...now, cut, edge: GTD.first, scan: -9 };
    Object.assign(s, part(s));
    let link = -1;
    if (!calm) {
      age += dt;
      s.yaw += mx * .16 + Math.sin(age * .5) * .025; s.pitch += my * .08;
      Object.assign(s, part(s));
      for (let i = 0; i < LAYERS; i++) {
        vel[i] += (-170 * off[i] - 9 * vel[i]) * dt;
        off[i] += vel[i] * dt;
        // the first print: blue from the left, vermilion from the right
        const e = ease((age - .1 - (i < GTD.first ? i * .014 : .35 + (i - GTD.first) * .02)) / .8);
        stack.off[i] = off[i] + (e < 1 ? (i < GTD.first ? -1 : 1) * (1 - e) * stack.width * 1.3 : 0);
      }
      if (age > INTRO) {
        t += dt;
        const [scan, c] = where();
        for (const n = Math.min(LAYERS - 1, Math.floor(scan)); done < n;) { done++; vel[done] += turn * (430 + 160 * Math.sin(done * .55)) / px * Math.min(1, W / 1100) * mix(1, .6, q); }
        s.scan = scan; link = c;
        if (t >= PASS) { t = 0; done = -1; turn = -turn; write(); }
      }
    } else stack.off.fill(0);
    stack.draw(s);
    dress(s, p, q, link);
    return calm ? moving : true;
  }

  // Everything around the word that is not WebGL: names, handle and cable.
  function dress(s, p, q, link) {
    const w = stack.width, z = s.depth / 2, f = GTD.first, half = slim ? 0 : q;
    const y0 = stack.top(0), y1 = stack.top(f - 1) - stack.step, y2 = stack.top(f), y3 = stack.top(LAYERS - 1) - stack.step;
    const a = stack.point(mix(slim ? .42 * w : -.14 * w, w / 2, half), mix(y1, (y0 + y1) / 2, half), z * (1 - half), 0);
    const b = stack.point(mix(slim ? .42 * w : .14 * w, -w / 2, half), mix(y2, (y2 + y3) / 2, half), z * (1 - half), 1);
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), sag = len * .42, v = (1 - half) * (b[1] - a[1]) * .9;
    const c1 = [a[0] + half * sag, a[1] + v + half * sag * .6], c2 = [b[0] - half * sag, b[1] - v + half * sag * .6];
    wire.setAttribute('d', `M${a}C${c1} ${c2} ${b}`);
    plugs.forEach((e, i) => { const c = i ? b : a; e.setAttribute('cx', c[0]); e.setAttribute('cy', c[1]); });
    if (link >= 0) {
      const k = link, n = 1 - k, g = j => n ** 3 * a[j] + 3 * n * n * k * c1[j] + 3 * n * k * k * c2[j] + k ** 3 * b[j];
      bead.setAttribute('cx', g(0)); bead.setAttribute('cy', g(1));
    }
    bead.style.opacity = link >= 0 ? 1 : 0;
    // the text makes room for the word
    base.style.opacity = 1 - smooth(.03, .13, p);
    one.style.opacity = 1 - smooth(.5, .58, p);
    // the names of the cards: inside the cut at first, under each part at the end
    const shut = clamp(1 - p / .1, 0, 1), side = clamp((p - .74) / .1, 0, 1), m = (y1 + y2) / 2;
    const put = (e, [x, y], dy, back) => { e.style.transform = `translate(${x.toFixed(1)}px, ${(y + dy).toFixed(1)}px)` + (back ? ' translateX(-100%)' : ''); e.style.opacity = Math.max(shut, side); };
    if (side > 0) {
      const low = (y, k) => Math.max(stack.point(-w / 2, y, z, k)[1], stack.point(w / 2, y, z, k)[1]);
      const high = Math.min(...[-1, 1].flatMap(i => [stack.point(i * w / 2, y0, z, 0)[1], stack.point(i * w / 2, y0, -z, 0)[1]]));
      const A = [stack.point(-w / 2, y1, z, 0)[0], low(y1, 0)], B = [stack.point(-w / 2, y3, z, 1)[0], low(y3, 1)];
      put(sides[0], slim ? [Math.max(16, A[0]), high] : [A[0], Math.max(A[1], B[1])], slim ? -28 : 10); put(sides[1], slim ? [Math.max(16, B[0]), B[1]] : [B[0], Math.max(A[1], B[1])], 10);
    } else if (slim) { const o = stack.point(-w / 2, m, z, 0); put(sides[0], o, -24); put(sides[1], o, 1); }
    else { put(sides[0], stack.point(-w / 2, m, z, 0), -sides[0].offsetHeight / 2); put(sides[1], stack.point(w / 2, m, z, 1), -sides[1].offsetHeight / 2, true); }
    const g = stack.point(slim ? .31 * w : 0, m, z);
    grip.style.transform = `translate(${g[0]}px, ${g[1]}px) translate(-50%, -50%)`;
    grip.style.opacity = shut; grip.style.visibility = shut ? 'visible' : 'hidden';
  }

  // What the machine writes: four or five tokens at the end of each pass.
  const lines = [
    'One pass through 52 layers. A whole tree of guesses goes in at the top, and the branch that fits comes out at the bottom.',
    'The first card does its part and sends the result through the cable. The main card finishes the job and guesses what comes next.',
    'Neither card could hold the model, its drafter and the window alone. Together they have room to spare.',
  ].map(s => s.match(/\s*[\w’]+|[^\w\s]/g));
  const KEEP = [4, 5, 4, 5, 4];                                    // 4.4 on average
  let line = 0, at = 5, passes = 0;
  tape.textContent = lines[0].slice(0, at).join('');
  function write() {
    if (at >= lines[line].length) { line = (line + 1) % lines.length; at = 0; }
    const old = lines[line].slice(0, at).join(''), n = KEEP[passes++ % KEEP.length], b = document.createElement('b');
    b.textContent = lines[line].slice(at, at += n).join('');
    tape.replaceChildren(old, b);
  }

  const off = new Float32Array(LAYERS);
  const scene = GTD.scene(pin, frame);
  stack.onrestore = () => scene.wake();

  // Pointer: strips give way, the one under the pointer says its name.
  let last = 0, hover = -1;
  const inside = e => { const b = pin.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  pin.addEventListener('pointermove', e => {
    const [x, y] = inside(e), dx = clamp(x - last, -40, 40);
    last = x; mx = x / W - .5; my = y / H - .5;
    if (grabbed || !now || age < INTRO && !GTD.calm) return;
    const i = stack.pick(x, y), on = i >= 0;
    hover = on ? i : -1;
    tag.hidden = !on;
    if (!on) return;
    if (!GTD.calm) for (let k = Math.max(0, i - 7); k < Math.min(LAYERS, i + 8); k++) vel[k] += dx * 11 / px * Math.exp(-((k - i) ** 2) / 9);
    tag.textContent = `Layer ${i}, ${i < GTD.first ? 'first' : 'main'} card, ${GTD.whole(i) ? 'keeps the whole window' : 'keeps 2,048 tokens'}`;
    tag.style.transform = `translate(${clamp(x + 18, 8, W - tag.offsetWidth - 8)}px, ${Math.max(8, y - 44)}px)`;
    scene.wake();
  });
  pin.addEventListener('pointerleave', () => { hover = -1; mx = my = 0; tag.hidden = true; scene.wake(); });

  // The cut: drag the handle, or use the arrow keys.
  grip.addEventListener('pointerdown', e => { grabbed = true; tag.hidden = true; grip.setPointerCapture(e.pointerId); });
  grip.addEventListener('pointermove', e => {
    if (!grabbed) return;
    const [x, y] = inside(e), z = now.depth / 2, s = stack.s;
    const line = i => stack.point(0, -i * stack.step - s.gap / 2, z)[1];
    let best = GTD.first;
    for (let i = 30; i <= 36; i++) if (Math.abs(line(i) - y) < Math.abs(line(best) - y)) best = i;
    GTD.setMain(LAYERS - best);
  });
  for (const n of ['pointerup', 'pointercancel']) grip.addEventListener(n, () => { grabbed = false; });
  grip.addEventListener('keydown', e => {
    const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
    if (d) { e.preventDefault(); GTD.setMain(GTD.main + d); }
  });
  GTD.onCut(() => {
    $('b', sides[0]).textContent = GTD.first + ' layers';
    $('b', sides[1]).textContent = GTD.main + ' layers';
    grip.setAttribute('aria-valuenow', GTD.main);
    scene.wake();
  });
  addEventListener('scroll', () => { if (GTD.calm) scene.wake(); }, { passive: true });
  new ResizeObserver(() => { layout(); now = null; scene.wake(); }).observe(pin);

  // Without WebGL the word is still there, flat.
  function flat() {
    const { slabs, width } = Stack.slice('GLIMMER'), c = GTD.canvas(cv, draw);
    function draw() {
      const { ctx, w, h } = c, g = Math.max(w * .05, 16), k = (w - 2 * g) / width, gap = 40, row = (h - gap) / LAYERS;
      ctx.clearRect(0, 0, w, h);
      for (const [i, a, b, d, e] of slabs) {
        const y = i * row + (i >= GTD.first ? gap : 0), hh = row * (GTD.whole(i) ? 1 : .78), X = v => w / 2 + v * k;
        ctx.fillStyle = i < GTD.first ? '#1238ff' : '#ff4a1c';
        ctx.beginPath(); ctx.moveTo(X(a), y); ctx.lineTo(X(b), y); ctx.lineTo(X(e), y + hh); ctx.lineTo(X(d), y + hh); ctx.fill();
      }
    }
    GTD.onCut(() => { if (c.w) draw(); });
  }
})();
