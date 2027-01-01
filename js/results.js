// Twenty runs of the same 100 questions.
(() => {
  const { $, svg } = GTD, plot = $('#dots');
  const ROWS = [
    ['llama.cpp, 4-bit file', '#85838c', [84, 96, 88, 90, 91], 89.8],
    ['llama.cpp, 5-bit file', '#85838c', [90, 90, 90, 90, 94], 90.8],
    ['Dual', '#12101c', [93, 92, 89, 90, 90, 93, 95, 87, 92, 88], 90.9],
  ];
  function draw() {
    const W = plot.clientWidth, H = plot.clientHeight, X = v => 12 + (v - 83) / 14 * (W - 30), R = Math.min(8, W / 50);
    if (!W) return;
    plot.replaceChildren();
    const add = (t, a, s) => plot.append(svg(t, a, s));
    for (let v = 84; v <= 96; v += 4) {
      add('path', { d: `M${X(v)} 4V${H - 24}`, stroke: '#c9c9c8', 'stroke-width': 1 });
      add('text', { x: X(v), y: H - 4, 'text-anchor': 'middle', 'font-size': 15, fill: '#5d5b66' }, v);
    }
    ROWS.forEach(([name, color, runs, avg], i) => {
      const y = 74 + i * (H - 28) / 3, seen = {};
      add('text', { x: 12, y: y - 56, 'font-size': 16, 'font-weight': 600, fill: '#12101c', stroke: '#f4f5f2', 'stroke-width': 5, 'paint-order': 'stroke' }, `${name}: ${avg} on average`);
      add('path', { d: `M${X(avg)} ${y - 46}v56`, stroke: color, 'stroke-width': 4 });
      for (const v of runs) { const n = seen[v] = (seen[v] ?? -1) + 1; add('circle', { cx: X(v), cy: y - n * R * 1.55, r: R, fill: color, stroke: '#f4f5f2', 'stroke-width': 2 }); }
    });
  }
  new ResizeObserver(draw).observe(plot);
  draw();
})();
