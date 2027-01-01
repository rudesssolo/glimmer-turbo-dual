// A crane that picks up nothing, and two rows that read a prompt.
(() => {
  const { $, clamp } = GTD, FLAG = '-ot no_such_tensor=CPU';
  const cmd = $('#cmd'), form = $('#term'), typeIt = $('#typeIt'), says = $('#crane-says'), rate = $('#rate');
  const X = [34, 104, 174, 244, 314], HOLE = 3, SPOT = X[HOLE] + 29, CPU = 500, HOME = 410;
  const crate = x => `<g transform="translate(${x} 226)"><rect width="58" height="58" fill="#f4f5f2"/><path d="M0 46H58V58H0Z" fill="#b4b2bd"/><path d="M8 8H50V38H8ZM8 8L50 38M50 8L8 38" fill="none" stroke="#12101c" stroke-width="3"/></g>`;
  $('#crane').innerHTML = `
    <path d="M10 26H590" stroke="#f4f5f2" stroke-width="8"/><path d="M22 26V300M578 26V300" stroke="#f4f5f2" stroke-width="5"/>
    <path d="M0 302H600" stroke="#f4f5f2" stroke-width="3"/>
    ${X.map((x, i) => i === HOLE ? '' : crate(x)).join('')}
    <rect x="${X[HOLE] + 1.5}" y="227.5" width="55" height="55" fill="none" stroke="#f4f5f2" stroke-width="2" stroke-dasharray="6 6"/>
    <text x="${SPOT}" y="322" text-anchor="middle" fill="#f4f5f2" font-size="15">no_such_tensor</text><text x="${X[0]}" y="322" fill="#b4b2bd" font-size="15">real tensors</text>
    <path d="M436 262H564V302H436Z" fill="#b4b2bd"/><path d="M436 262H564V274H436Z" fill="#f4f5f2"/><text x="500" y="295" text-anchor="middle" fill="#12101c" font-size="17" font-weight="700">CPU</text>
    <g id="trolley"><rect x="-26" y="18" width="52" height="22" fill="#f4f5f2"/><circle cx="-14" cy="18" r="6" fill="#b4b2bd"/><circle cx="14" cy="18" r="6" fill="#b4b2bd"/>
      <path id="rope" stroke="#f4f5f2" stroke-width="3"/>
      <g id="hook"><rect x="-20" y="-8" width="40" height="10" fill="#f4f5f2"/><path id="jawA" d="M-16 0L-34 22L-26 44L-20 42L-25 24L-8 4Z" fill="#f4f5f2"/><path id="jawB" d="M16 0L34 22L26 44L20 42L25 24L8 4Z" fill="#f4f5f2"/>
        <text id="nil" y="64" text-anchor="middle" fill="#f4f5f2" font-size="15" opacity="0">nothing</text></g></g>`;
  const trolley = $('#trolley'), rope = $('#rope'), hook = $('#hook'), jawA = $('#jawA'), jawB = $('#jawB'), nil = $('#nil');
  const pose = { x: HOME, y: 90, j: 0 };
  function setPose() {
    trolley.setAttribute('transform', `translate(${pose.x} 0)`);
    rope.setAttribute('d', `M0 40V${pose.y - 8}`);
    hook.setAttribute('transform', `translate(0 ${pose.y})`);
    jawA.setAttribute('transform', `rotate(${-pose.j * 16})`); jawB.setAttribute('transform', `rotate(${pose.j * 16})`);
  }
  // [seconds, x, height, open jaws, holding nothing]
  const TRIP = [[0, HOME, 90, 0, 0], [.8, SPOT, 90, 0, 0], [1, SPOT, 90, 1, 0], [1.6, SPOT, 224, 1, 0], [1.85, SPOT, 224, 0, 1], [2.5, SPOT, 90, 0, 1], [3.5, CPU, 90, 0, 1], [4, CPU, 208, 0, 1], [4.2, CPU, 208, 1, 0], [4.8, CPU, 90, 1, 0], [5, CPU, 90, 0, 0], [5.4, HOME, 90, 0, 0]];
  let off = false, time = -1, shown = 1266;
  const ease = k => k * k * (3 - 2 * k);

  // Reading a 32K prompt: 64 cells of 512 tokens, five times faster than life.
  const PROMPT = 32768, FAST = 5;
  let clock = 0;
  const cv = GTD.canvas($('#reading'), rows);
  function rows() {
    const { ctx, w, h } = cv, N = 64, s = w / N, bh = (h - 10) / 2;
    ctx.clearRect(0, 0, w, h);
    [[1266, 1], [1533, off ? 1 : 0]].forEach(([v, live], i) => {
      const n = live ? clamp(clock * FAST * v / PROMPT, 0, 1) * N : 0;
      for (let k = 0; k < N; k++) {
        ctx.fillStyle = k < n ? (i ? '#fff' : '#85838c') : '#34313f';
        ctx.fillRect(k * s, i * (bh + 10), s * .72, bh);
      }
    });
  }

  function set(on, text) {
    if (off !== on) clock = 0;
    off = on;
    says.textContent = text;
    scene.wake();
  }
  const scene = GTD.scene($('.yard'), dt => {
    if (time >= 0) {
      const before = time;
      time += dt;
      const i = TRIP.findIndex(p => p[0] > time), a = TRIP[Math.max(0, i - 1)], b = TRIP[i];
      if (i < 0) { time = -1; [, pose.x, pose.y, pose.j] = TRIP[0]; nil.setAttribute('opacity', 0); }
      else { const k = ease((time - a[0]) / (b[0] - a[0])); pose.x = a[1] + k * (b[1] - a[1]); pose.y = a[2] + k * (b[2] - a[2]); pose.j = a[3] + k * (b[3] - a[3]); nil.setAttribute('opacity', a[4]); }
      if (before < 4.2 && (time >= 4.2 || time < 0)) set(true, 'Delivered: nothing. Pipeline parallelism is off, and reading is 21% faster.');
      setPose();
    }
    const aim = off ? 1533 : 1266;
    shown += (aim - shown) * Math.min(1, dt * 6);
    if (Math.abs(aim - shown) < .6 || GTD.calm) shown = aim;
    rate.textContent = GTD.int(shown);
    clock += dt;
    if (GTD.calm) clock = PROMPT / 1533 / FAST; else if (clock > PROMPT / 1266 / FAST + .8) clock = 0;
    rows();
    return !GTD.calm;
  });

  function read() {
    const v = cmd.value.trim().replace(/\s+/g, ' ');
    if (v === FLAG) {
      if (off || time >= 0) return;
      if (GTD.calm) { set(true, 'Moved: nothing. Pipeline parallelism is off, and reading is 21% faster.'); return; }
      time = 0; says.textContent = 'The command is valid. The crane goes to fetch the tensor.'; scene.wake();
      return;
    }
    if (time >= 0) { time = -1; [, pose.x, pose.y, pose.j] = TRIP[0]; nil.setAttribute('opacity', 0); setPose(); }
    const other = /^-ot (\S+)=CPU$/.exec(v);
    set(false, other ? `“${other[1]}” would turn the pipeline off too. But if a tensor has that name, it really moves to the CPU, and that costs speed. Use the name nobody has.`
      : v ? 'Pipeline parallelism is on. The command is not complete yet.' : 'Pipeline parallelism is on.');
  }
  let typing = 0;
  cmd.addEventListener('input', () => { clearInterval(typing); label(); read(); });
  const label = () => { typeIt.textContent = cmd.value.trim().replace(/\s+/g, ' ') === FLAG ? 'Take it away' : 'Type it for me'; };
  form.addEventListener('submit', e => {
    e.preventDefault();
    clearInterval(typing);
    if (cmd.value.trim().replace(/\s+/g, ' ') === FLAG) { cmd.value = ''; label(); read(); return; }
    if (GTD.calm) { cmd.value = FLAG; label(); read(); return; }
    let i = 0;
    cmd.value = '';
    typing = setInterval(() => { cmd.value = FLAG.slice(0, ++i); if (i >= FLAG.length) { clearInterval(typing); label(); read(); } }, 32);
  });
  setPose(); rows(); scene.wake();
})();
