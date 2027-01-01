// The last picture: the visitor's own word, printed by the same press.
(() => {
  const { $, clamp, LAYERS, Stack } = GTD;
  const box = $('#sheet'), cv = $('#own'), input = $('#mine'), save = $('#save'), says = $('#saved');
  let stack = null;
  try { stack = new Stack(cv, 'TWICE'); } catch { /* no 3D */ }
  if (!stack?.gl) { $('#print').hidden = true; return; }

  let W = 0, H = 0, age = 0, cut = GTD.first, yaw = -.4, pitch = .22, held = null, spin = [0, 0], print = 0;
  const text = () => input.value.toUpperCase().split('').filter(c => c === ' ' || GTD.letters[c]).join('').trim();
  function pose(w, h) {
    const long = stack.width, s = { row: clamp(long * .36, .7, 1.5) / LAYERS, depth: .3, gap: .09, spread: .16, cut: GTD.first, cell: 8, yaw: -.4, pitch: .22 };
    return stack.frame(s, [w * .09, h * .06, w * .91, h * .94], () => ({}));
  }
  let view = null;
  const scene = GTD.scene(box, dt => {
    if (!view) return false;
    age += dt; print += dt;
    cut += (GTD.first - cut) * (GTD.calm ? 1 : Math.min(1, dt * 10));
    if (!held) { yaw += spin[0]; pitch += spin[1]; spin = spin.map(v => v * .93); pitch += (.22 - pitch) * dt * .8; if (!GTD.calm) yaw += ((-.34 + Math.sin(age * .45) * .26) - yaw) * dt * .9; }
    for (let i = 0; i < LAYERS; i++) {
      const e = 1 - (1 - clamp((print - i * .012) / .6, 0, 1)) ** 4;
      stack.off[i] = GTD.calm ? 0 : (i < GTD.first ? -1 : 1) * (1 - e) * stack.width * 1.6 + Math.sin(age * 1.3 + i * .22) * .012;
    }
    stack.draw({ ...view, yaw, pitch, cut, edge: GTD.first, scan: GTD.calm ? -9 : (age % 3) / 2.4 * LAYERS });
    return !GTD.calm;
  });
  new ResizeObserver(() => { W = cv.clientWidth; H = cv.clientHeight; if (W) { stack.size(W, H, Math.min(devicePixelRatio || 1, 2)); view = pose(W, H); scene.wake(); } }).observe(cv);
  input.addEventListener('input', () => { says.textContent = ''; stack.setWord(text() || 'TWICE'); view = pose(W, H); print = .25; scene.wake(); });
  GTD.onCut(() => scene.wake());

  cv.addEventListener('pointerdown', e => { held = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => {
    if (!held) return;
    spin = [(e.clientX - held[0]) * .006, (e.clientY - held[1]) * .004];
    yaw += spin[0]; pitch = clamp(pitch + spin[1], -.5, 1.2); held = [e.clientX, e.clientY];
    scene.wake();
  });
  for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, () => { held = null; });

  // A 1600 x 900 picture, drawn for the occasion.
  GTD.poster = async () => {
    await document.fonts.load('60px "Fifty-Two"');
    const c = document.createElement('canvas'), x = c.getContext('2d');
    c.width = 1600; c.height = 900;
    x.fillStyle = '#f4f5f2'; x.fillRect(0, 0, 1600, 900);
    stack.size(1600, 790, 1);
    stack.off.fill(0);
    stack.draw({ ...pose(1600, 790), edge: GTD.first, scan: -9, cell: 9 });
    x.drawImage(cv, 0, 0);
    stack.size(W, H, Math.min(devicePixelRatio || 1, 2)); scene.wake();
    x.fillStyle = '#12101c'; x.font = '44px "Fifty-Two"'; x.textBaseline = 'alphabetic';
    x.fillText('GLIMMER TURBO DUAL', 64, 838);
    x.textAlign = 'right'; x.font = '24px "Segoe UI", system-ui, sans-serif';
    x.fillText('github.com/rudesssolo/glimmer-turbo-dual', 1536, 836);
    return c;
  };
  save.addEventListener('click', async () => {
    try {
      const c = await GTD.poster(), blob = await new Promise(r => c.toBlob(r, 'image/png'));
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: (/[a-z0-9]/i.test(text()) ? text() : 'twice').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-in-two-inks.png' });
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      says.textContent = 'Saved as a picture.';
    } catch { says.textContent = 'This browser did not allow the download. A screenshot works too.'; }
  });
  if (GTD.embedded) save.hidden = true;                            // some viewers block downloads
})();
