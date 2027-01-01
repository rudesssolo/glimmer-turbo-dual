// The two cards and three small diagrams, all flat shapes.
(() => {
  const { $ } = GTD, INK = '#12101c';
  const blades = (n, r, color) => Array.from({ length: n }, (_, i) =>
    `<path transform="rotate(${360 / n * i})" d="M0 ${-r * .24}C${r * .3} ${-r * .42} ${r * .42} ${-r * .8} ${r * .16} ${-r * .95}C${-r * .02} ${-r * .98} ${-r * .14} ${-r * .9} ${-r * .2} ${-r * .8}C${r * .04} ${-r * .62} ${r * .02} ${-r * .4} ${-r * .16} ${-r * .2}Z" fill="${color}"/>`).join('');
  const fan = (x, y, r, back, blade, hub, n = 9) => `<g transform="translate(${x} ${y})"><circle r="${r * 1.08}" fill="${back}"/><g class="fan"><circle r="${r}" fill="${back}"/>${blades(n, r, blade)}</g><circle r="${r * .27}" fill="${hub}"/></g>`;
  const pins = (x, y, n, color) => Array.from({ length: n }, (_, i) => `<rect x="${x + i * 9}" y="${y}" width="6" height="15" fill="${color}"/>`).join('');

  // First card: a long closed shroud, one fan at the end.
  $('#gpuA').setAttribute('preserveAspectRatio', 'xMaxYMid meet');
  $('#gpuA').innerHTML = `
    <path d="M28 246H608V262H28Z" fill="#0b23a8"/>
    <path d="M14 30H32V262H22V276H10V44Z" fill="#dfe4ff"/><path d="M14 66h10v30H14zM14 112h10v30H14zM14 158h10v30H14z" fill="${INK}"/>
    <path d="M32 46H604L616 58V228H32Z" fill="#fff"/>
    <path d="M32 190H616V228H32Z" fill="#1238ff"/><path d="M32 190H616V228H32Z" fill="url(#dW)"/>
    <path d="M212 46H250L188 228H150Z" fill="${INK}"/><path d="M262 46H274L212 228H200Z" fill="${INK}"/>
    <rect x="300" y="66" width="92" height="9" fill="${INK}"/><rect x="300" y="84" width="60" height="9" fill="#93a4ff"/>
    ${fan(504, 137, 74, INK, '#fff', '#1238ff', 11)}
    ${pins(96, 228, 12, '#fff')}
    <path d="M300 228V252C300 292 380 270 470 270H900" fill="none" stroke="${INK}" stroke-width="10"/><rect x="282" y="226" width="36" height="20" fill="${INK}"/>`;

  // Main card: open frame, two large fans.
  $('#gpuB').setAttribute('viewBox', '0 0 480 300');
  $('#gpuB').setAttribute('preserveAspectRatio', 'xMinYMid meet');
  $('#gpuB').innerHTML = `
    <path d="M-400 270H20C70 270 62 250 62 236" fill="none" stroke="${INK}" stroke-width="10"/>
    <path d="M26 30H44V262H34V276H22V44Z" fill="#ffd9cf"/><path d="M26 66h10v30H26zM26 112h10v30H26zM26 158h10v30H26z" fill="${INK}"/>
    <path d="M44 40H448L470 62V212L448 234H44Z" fill="${INK}"/>
    <path d="M58 54H238L210 90H94L58 126ZM456 68V126L420 90H304L276 54H442ZM58 220V148L94 184H210L238 220ZM456 206L442 220H276L304 184H420L456 148Z" fill="#fff"/>
    <path d="M58 148L94 184H210L238 220H58ZM456 148V206L442 220H276L304 184H420Z" fill="#12101c"/><path d="M58 148L94 184H210L238 220H58ZM456 148V206L442 220H276L304 184H420Z" fill="url(#dW)"/>
    ${fan(152, 137, 70, '#2c2938', '#ff4a1c', '#fff', 9)}${fan(362, 137, 70, '#2c2938', '#ff4a1c', '#fff', 9)}
    ${pins(120, 234, 16, '#fff')}<rect x="44" y="226" width="36" height="20" fill="${INK}"/>`;
  const cards = $('.cards');
  new IntersectionObserver(e => cards.classList.toggle('on', e[0].isIntersecting)).observe(cards);

  // --- why it is fast
  const label = (x, y, s, o = '') => `<text x="${x}" y="${y}" font-size="16" fill="${INK}" ${o}>${s}</text>`;
  const bits = (n, color, size, gap) => Array.from({ length: n }, (_, i) => `<rect x="${i * (size + gap)}" width="${size}" height="26" fill="${color}"/>`).join('');
  const stream = (y, from, to, group, n) => Array.from({ length: n }, (_, i) => `<g transform="translate(${from + (to - from) / n * i} ${y})"><g class="run" style="--to:${(to - from) / n}px">${group}</g></g>`).join('');
  const chip = (x, y, w, h, fill) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${INK}"/><rect x="${x + 9}" y="${y + 9}" width="${w - 18}" height="${h - 18}" fill="${fill}"/>`;
  $('#whyA').innerHTML = `
    <clipPath id="clipA"><rect x="0" y="0" width="282" height="210"/></clipPath>
    ${label(0, 16, 'Dual: 4 bits, straight in')}
    <path d="M0 66H284" stroke="${INK}" stroke-width="2"/><g clip-path="url(#clipA)">${stream(53, -56, 280, bits(4, '#1238ff', 9, 2), 6)}</g>${chip(282, 34, 78, 64, 'url(#dB)')}
    ${label(0, 128, 'llama.cpp: expanded to 8 first')}
    <path d="M0 178H284" stroke="#85838c" stroke-width="2"/><g clip-path="url(#clipA)">${stream(165, -56, 112, bits(4, '#85838c', 9, 2), 3)}${stream(165, 136, 280, `<g>${bits(8, '#85838c', 9, 2)}</g>`, 1)}</g>
    <path d="M112 150h44v56h-44Z" fill="#f4f5f2" stroke="#85838c" stroke-width="3"/><path d="M122 178h22m-8 -8l8 8l-8 8" fill="none" stroke="#85838c" stroke-width="3"/>
    <rect x="282" y="146" width="78" height="64" fill="#85838c"/>`;

  // Blocks in scale: 8x8x32 and 16x8x64.
  const brick = (x, y, a, b, len, c, dots, line) => {
    const k = 3.3, w = a * k, h = b * k, l = len * k, dx = l * .8, dy = l * .42;
    const side = `M${x + w} ${y}v${-h}l${dx} ${-dy}v${h}Z`, top = `M${x} ${y - h}l${dx} ${-dy}h${w}l${-dx} ${dy}Z`;
    return `<path d="${top}" fill="#f4f5f2"/><path d="${side}" fill="${c}"/><path d="${side}" fill="${INK}" opacity=".45"/><path d="${top}" fill="url(#${dots})"/><path d="M${x} ${y}h${w}v${-h}h${-w}Z" fill="${c}"/>`
      + Array.from({ length: a / 8 - 1 }, (_, i) => `<path d="M${x + (i + 1) * 8 * k} ${y}v${-h}l${dx} ${-dy}" fill="none" stroke="#f4f5f2" stroke-width="2"/>`).join('');
  };
  $('#whyB').innerHTML = brick(0, 168, 8, 8, 32, '#1238ff', 'dB') + brick(134, 168, 16, 8, 64, '#ff4a1c', 'dV') + label(0, 200, 'Turing, 8×8×32') + label(134, 200, 'Ada, 16×8×64');

  const X = i => 12 + i * 56, Y = [22, 58, 94, 130, 166];
  const dot = (x, y, on) => `<rect x="${X(x) - 10}" y="${Y[y] - 10}" width="20" height="20" fill="${on ? INK : '#f4f5f2'}" stroke="${INK}" stroke-width="2.5"/>`;
  const wire = (...p) => `<path d="M${p.map(([x, y]) => X(x) + ' ' + Y[y]).join('L')}" fill="none" stroke="${INK}" stroke-width="2.5"/>`;
  $('#whyC').innerHTML = wire([0, 2], [1, 2], [2, 2], [3, 2], [4, 2], [5, 2], [6, 2]) + wire([0, 2], [1, 1], [2, 0], [3, 0]) + wire([1, 1], [2, 1]) + wire([1, 2], [2, 3], [3, 4], [4, 4]) + wire([2, 3], [3, 3]) + wire([3, 2], [4, 1], [5, 1], [6, 0]) + wire([4, 2], [5, 3], [6, 3])
    + [[1, 1], [2, 0], [3, 0], [2, 1], [2, 3], [3, 4], [4, 4], [3, 3], [4, 1], [5, 1], [6, 0], [5, 3], [6, 3]].map(([x, y]) => dot(x, y)).join('') + [0, 1, 2, 3, 4, 5, 6].map(x => dot(x, 2, 1)).join('') + label(0, 204, 'In black, the branch that was right');
  const why = $('#why');
  new IntersectionObserver(e => why.classList.toggle('on', e[0].isIntersecting)).observe(why);
})();
