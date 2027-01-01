// The measured speeds as notes: one click for each token.
(() => {
  const { $, $$ } = GTD;
  const NOTES = { code: [[62.0, 35, 'B1'], [131.9, 48, 'C3']], prose: [[27.2, 21, 'A0'], [64.1, 36, 'C2']], reason: [[49.9, 31, 'G1'], [124.1, 47, 'B2']] };
  const NAME = { code: 'code', prose: 'prose', reason: 'reasoning' }, WHO = ['llama.cpp', 'Dual'];
  const SAY = { B1: 'a low B', C3: 'a C', A0: 'the lowest A, the first key of a piano', C2: 'a low C', G1: 'a low G', B2: 'a B' };
  const piano = $('#piano'), note = $('#note');
  const WHITE = [0, 2, 4, 5, 7, 9, 11], marks = {};
  for (const k in NOTES) NOTES[k].forEach(([hz, midi, name], i) => { marks[midi] = { k, i, hz, name }; });

  // White keys from A0 (21) to C3 (48).
  let whites = 0;
  const sharps = [];
  for (let m = 21; m <= 48; m++) {
    if (!WHITE.includes(m % 12)) { sharps.push(whites); continue; }
    const q = marks[m], el = document.createElement(q ? 'button' : 'div');
    el.className = 'key' + (q ? (q.i ? ' dual' : ' ref') : '');
    if (q) {
      el.type = 'button'; el.dataset.m = m;
      el.setAttribute('aria-label', `${WHO[q.i]}, ${NAME[q.k]}: ${q.hz} tokens per second, note ${q.name}`);
      el.innerHTML = `<span><b>${q.hz.toFixed(1)}</b>${WHO[q.i]}<br>${NAME[q.k]}</span>`;
      el.addEventListener('click', () => play([[q.k, q.i]]));
    }
    piano.append(el);
    whites++;
  }
  for (const n of sharps) { const s = document.createElement('i'); s.className = 'sharp'; s.style.left = n / whites * 100 + '%'; piano.append(s); }

  // A quarter of a second, one mark for each token.
  let kind = 'code', lit = -1;
  const cv = GTD.canvas($('#pulse'), draw);
  function draw() {
    const { ctx, w, h } = cv, row = (h - 34) / 2, left = w < 560 ? 76 : 96;
    ctx.clearRect(0, 0, w, h);
    ctx.font = '15px "Segoe UI", system-ui, sans-serif'; ctx.textBaseline = 'middle';
    NOTES[kind].forEach(([hz], i) => {
      const y = i * (row + 10), n = Math.floor(hz / 4), s = (w - left) / (hz / 4);
      ctx.fillStyle = '#12101c'; ctx.fillText(WHO[i], 0, y + row / 2);
      ctx.fillStyle = i ? '#12101c' : '#85838c';
      for (let k = 0; k <= n; k++) { const x = left + k * s; if (x < w - 2) ctx.fillRect(x, y, lit === i ? 5 : 3, row); }
    });
    ctx.fillStyle = '#5d5b66'; ctx.textBaseline = 'alphabetic';
    ctx.fillText(`A quarter of a second of ${NAME[kind]}`, left, h - 5);
  }

  let ac, live = null, timers = [];
  const UP = 1.3, HOLD = 1.5, GAP = .25;
  function train(hz) {                                            // clicks that speed up from 5 a second to the real rate
    const sr = ac.sampleRate, N = Math.round((UP + HOLD) * sr), buf = ac.createBuffer(1, N, sr), d = buf.getChannelData(0);
    const L = Math.round(sr * .012), click = Float32Array.from({ length: L }, (_, n) => {
      const t = n / sr;
      return Math.exp(-t / .0011) * Math.sin(6.2832 * 1150 * t) * .7 + Math.exp(-t / .0035) * Math.sin(6.2832 * 210 * t) * .6;
    });
    let phase = 1;
    for (let n = 0; n < N; n++) {
      const t = n / sr, f = t < UP ? 5 * (hz / 5) ** (t / UP) : hz;
      phase += f / sr;
      if (phase >= 1) { phase -= 1; for (let j = 0; j < L && n + j < N; j++) d[n + j] += click[j]; }
    }
    for (let n = 0; n < 900; n++) d[N - 1 - n] *= n / 900;
    return buf;
  }
  function stop() {
    live?.forEach(s => { try { s.stop(); } catch {} });
    live = null; timers.forEach(clearTimeout); timers = []; lit = -1;
    $$('.key.down').forEach(k => k.classList.remove('down'));
  }
  function play(list) {
    stop();
    kind = list[0][0];
    try { ac ??= new (window.AudioContext || window.webkitAudioContext)(); ac.resume?.(); } catch { note.textContent = 'This browser cannot play sound.'; draw(); return; }
    const out = ac.createGain(), t0 = ac.currentTime + .06;
    out.gain.value = .5; out.connect(ac.destination);
    live = list.map(([k, i], j) => {
      const [hz, midi, name] = NOTES[k][i], src = ac.createBufferSource(), at = j * (UP + HOLD + GAP);
      src.buffer = train(hz); src.connect(out); src.start(t0 + at);
      timers.push(setTimeout(() => {
        $$('.key.down').forEach(x => x.classList.remove('down'));
        $(`[data-m="${midi}"]`).classList.add('down');
        kind = k; lit = i; draw();
        note.textContent = `${WHO[i]}, ${NAME[k]}: ${hz.toFixed(1)} clicks a second, ${SAY[name]}.`;
      }, at * 1000 + 60));
      return src;
    });
    timers.push(setTimeout(() => {
      stop(); draw();
      if (list.length > 2) note.textContent = 'The three low notes are llama.cpp, the three high ones are Dual.';
      else if (list.length > 1) {
        const [a, b] = NOTES[kind].map(v => v[0]);
        note.textContent = `From ${a.toFixed(1)} to ${b.toFixed(1)}: ${Math.round(12 * Math.log2(b / a))} half steps up. Exactly twice the speed would be 12, one octave.`;
      }
    }, (list.length * (UP + HOLD + GAP)) * 1000));
    draw();
  }
  const ALL = [['prose', 0], ['reason', 0], ['code', 0], ['prose', 1], ['reason', 1], ['code', 1]];
  $$('[data-play]').forEach(b => b.addEventListener('click', () => play(b.dataset.play === 'all' ? ALL : [[b.dataset.play, 0], [b.dataset.play, 1]])));
  document.addEventListener('visibilitychange', () => { if (document.hidden) { stop(); draw(); } });
  GTD.tune = { train, NOTES };
})();
