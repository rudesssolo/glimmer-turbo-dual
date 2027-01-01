// A word as a stack of 52 slabs, drawn with WebGL 2 and no library.
// Each slab is a slice of the letters, pushed back in depth and shaded with the dots of a two-colour print.
GTD.Stack = (() => {
  const ROWS = GTD.LAYERS, CAP = 728, ZERO = [0, 0, 0];
  const BLUE = [18, 56, 255], VERM = [255, 74, 28], INK = [18, 16, 28], PAPER = [244, 245, 242];

  // Where a horizontal line at height y crosses the outlines of a letter: pairs of x.
  function cross(rings, y) {
    const xs = [];
    for (const r of rings) for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2) {
      const y0 = r[j + 1], y1 = r[i + 1];
      if ((y0 > y) !== (y1 > y)) xs.push(r[j] + (y - y0) / (y1 - y0) * (r[i] - r[j]));
    }
    return xs.sort((a, b) => a - b);
  }
  // Every slab of every letter: [row, left top, right top, left bottom, right bottom], centred, in thousandths.
  function slice(word) {
    const out = [];
    let pen = 0, last = '';
    for (const ch of word.toUpperCase()) {                         // a little more air than in the text: the sides need room
      if (ch === ' ') { pen += 200; last = ''; continue; }
      const g = GTD.letters[ch];
      if (!g) continue;
      pen += GTD.kern[last + ch] || 0;
      for (let row = 0; row < ROWS; row++) {
        const hi = CAP * (1 - row / ROWS) - .6, lo = CAP * (1 - (row + 1) / ROWS) + .6;
        let a = cross(g[1], hi), b = cross(g[1], lo);
        if (a.length !== b.length) a = b = cross(g[1], (hi + lo) / 2);
        for (let k = 0; k + 1 < a.length; k += 2) out.push([row, a[k] + pen, a[k + 1] + pen, b[k] + pen, b[k + 1] + pen]);
      }
      pen += g[0] + 30;
      last = ch;
    }
    const left = Math.min(...out.map(s => Math.min(s[1], s[3]))), right = Math.max(...out.map(s => Math.max(s[2], s[4])));
    const mid = (left + right) / 2;
    return { width: (right - left) / 1000, slabs: out.map(([r, ...x]) => [r, ...x.map(v => (v - mid) / 1000)]) };
  }

  // --- matrices, column by column
  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
  const move = (x, y, z) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
  const turnX = t => { const c = Math.cos(t), s = Math.sin(t); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); };
  const turnY = t => { const c = Math.cos(t), s = Math.sin(t); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); };
  const FOV = .46, NEAR = .1, FAR = 200;
  function lens(aspect, sx, sy) {                                 // perspective; sx and sy slide the picture on the screen
    const f = 1 / Math.tan(FOV / 2);
    return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, -sx, -sy, (FAR + NEAR) / (NEAR - FAR), -1, 0, 0, 2 * FAR * NEAR / (NEAR - FAR), 0]);
  }

  const VS = `#version 300 es
  in vec3 a; in vec3 n; in float row; in vec4 x;
  uniform mat4 m, turn; uniform vec4 off[13]; uniform vec3 A, B, inkA, inkB, inkC;
  uniform float loose, h, fill, pitch, gap, cut, edge, depth, scan, mid;
  flat out vec3 ink; flat out float tilt; out float cov;
  void main() {
    int i = int(row);
    float k = clamp(row - cut + 1., 0., 1.), o = off[i / 4][i % 4], tall = h * (i % 4 == 3 ? 1. : fill);
    vec3 p = vec3(mix(mix(x.z, x.x, a.y), mix(x.w, x.y, a.y), a.x) + o, -row * pitch - gap * k - (1. - a.y) * tall - mid, (a.z - .5) * depth);
    gl_Position = m * vec4((turn * vec4(p, 1.)).xyz + mix(A, B, k), 1.);
    float lit = step(row, scan) * clamp(1. - (scan - row) / 5., 0., 1.);
    bool first = row < edge;
    ink = mix(first ? inkA : inkB, inkC, smoothstep(0., .5, lit));
    tilt = first ? .26 : 1.31;
    cov = n.z > .5 ? 1. : n.y > .5 ? mix(.04, .34, a.z) * (i == 0 || row == edge ? 1. : loose) : n.y < -.5 ? .8 * (i == 51 || row == edge - 1. ? 1. : loose) : n.z < -.5 ? .9 : mix(.14, .62, a.z);
  }`;
  const FS = `#version 300 es
  precision highp float;
  flat in vec3 ink; flat in float tilt; in float cov;
  uniform vec3 paper; uniform float cell;
  out vec4 c;
  void main() {
    float s = sin(tilt), k = cos(tilt);
    vec2 q = mat2(k, s, -s, k) * gl_FragCoord.xy * 6.28318 / cell;
    float v = .5 + .25 * (cos(q.x) + cos(q.y)), w = 2.1 / cell;
    c = vec4(mix(paper, ink, cov > .99 ? 1. : smoothstep(1. - cov - w, 1. - cov + w, v)), 1.);
  }`;

  class Stack {
    constructor(canvas, word) {
      this.canvas = canvas;
      const gl = this.gl = canvas.getContext('webgl2', { antialias: true, alpha: true, powerPreference: 'low-power' });
      if (!gl) return;
      this.off = new Float32Array(ROWS);
      canvas.addEventListener('webglcontextlost', e => e.preventDefault());
      canvas.addEventListener('webglcontextrestored', () => { this.init(); this.setWord(this.word); this.onrestore?.(); });
      this.init();
      this.setWord(word);
    }
    init() {
      const gl = this.gl, p = gl.createProgram();
      for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
        const s = gl.createShader(type);
        gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
        gl.attachShader(p, s);
      }
      gl.linkProgram(p); gl.useProgram(p);
      this.u = new Proxy({}, { get: (t, k) => t[k] ??= gl.getUniformLocation(p, k) });
      this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
      // a cube: corner and direction of each face
      const v = [];
      for (const [ax, s] of [[0, 0], [0, 1], [1, 0], [1, 1], [2, 0], [2, 1]]) {
        const u = (ax + 1) % 3, w = (ax + 2) % 3, q = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]], n = [0, 0, 0];
        n[ax] = s ? 1 : -1;
        for (const [i, j] of s ? q : [...q].reverse()) { const c = [0, 0, 0]; c[ax] = s; c[u] = i; c[w] = j; v.push(...c, ...n); }
      }
      const at = (name, size, stride, offset, each) => { const l = gl.getAttribLocation(p, name); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, stride, offset); gl.vertexAttribDivisor(l, each); };
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
      at('a', 3, 24, 0, 0); at('n', 3, 24, 12, 0);
      this.slabs = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.slabs);
      at('row', 1, 20, 0, 1); at('x', 4, 20, 4, 1);
      gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.clearColor(0, 0, 0, 0);
      for (const [k, c] of [['inkA', BLUE], ['inkB', VERM], ['inkC', INK], ['paper', PAPER]]) gl.uniform3fv(this.u[k], c.map(x => x / 255));
    }
    setWord(word) {
      const gl = this.gl, { width, slabs } = slice(word);
      this.word = word; this.width = width; this.count = slabs.length;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.slabs);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(slabs.flat()), gl.DYNAMIC_DRAW);
    }
    size(w, h, r) {
      this.w = w; this.h = h; this.r = r;
      this.canvas.width = Math.round(w * r); this.canvas.height = Math.round(h * r);
    }
    // Camera and proportions. s: yaw, pitch, dist, sx, sy, row (height of a slab), spread, gap, depth, cut, edge, scan, and where the two parts go: a, b
    place(s) {
      const step = s.row * (1 + s.spread);
      this.s = s; this.step = step;
      this.mid = -(ROWS * step + s.gap) / 2;
      this.m = mul(lens(this.w / this.h, s.sx, s.sy), move(0, 0, -s.dist));
      this.turn = mul(turnX(s.pitch), turnY(s.yaw));
    }
    draw(s) {
      const gl = this.gl;
      this.place(s);
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const u = this.u, f = (k, v) => gl.uniform1f(u[k], v);
      gl.uniformMatrix4fv(u.m, false, this.m); gl.uniformMatrix4fv(u.turn, false, this.turn);
      gl.uniform4fv(u.off, this.off);
      gl.uniform3fv(u.A, s.a || ZERO); gl.uniform3fv(u.B, s.b || ZERO);
      f('mid', this.mid); f('fill', Math.max(.72, .86 - s.spread * .2)); f('h', s.row); f('pitch', this.step); f('loose', Math.min(1, s.spread * 2.5)); f('gap', s.gap); f('cut', s.cut); f('edge', s.edge); f('depth', s.depth); f('scan', s.scan);
      f('cell', (s.cell || 7) * this.r);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, this.count);
    }
    // A point of the word on the screen, in CSS pixels. part: 0 for the first card, 1 for the main one.
    point(x0, y0, z0, part = 0) {
      const t = this.turn, d = (part ? this.s.b : this.s.a) || ZERO, v = y0 - this.mid;
      const x = t[0] * x0 + t[4] * v + t[8] * z0 + d[0], y = t[1] * x0 + t[5] * v + t[9] * z0 + d[1], z = t[2] * x0 + t[6] * v + t[10] * z0 + d[2];
      const m = this.m, w = m[3] * x + m[7] * y + m[11] * z + m[15];
      return [((m[0] * x + m[4] * y + m[8] * z + m[12]) / w + 1) / 2 * this.w, (1 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w) / 2 * this.h];
    }
    top(i) { return -i * this.step - this.s.gap * Math.min(1, Math.max(0, i - this.s.cut + 1)); }   // height of slab i
    // The slab under a point of the screen, on the front of the word, or -1.
    pick(px, py) {
      const z = this.s.depth / 2, edge = Math.round(this.s.cut);
      for (const part of [1, 0]) {
        let x = 0, y = this.top(part ? edge : 0) - this.step * 10;
        for (let k = 0; k < 6; k++) {                              // the front is a plane: a few steps of Newton find the spot
          const p = this.point(x, y, z, part), a = this.point(x + .01, y, z, part), b = this.point(x, y + .01, z, part);
          const j = [(a[0] - p[0]) / .01, (b[0] - p[0]) / .01, (a[1] - p[1]) / .01, (b[1] - p[1]) / .01], d = j[0] * j[3] - j[1] * j[2] || 1, ex = px - p[0], ey = py - p[1];
          x += (ex * j[3] - ey * j[1]) / d; y += (ey * j[0] - ex * j[2]) / d;
        }
        if (Math.abs(x) > this.width / 2 + .05) continue;
        for (let i = part ? edge : 0; i < (part ? ROWS : edge); i++) { const t = this.top(i); if (y <= t && y > t - this.step) return i; }
      }
      return -1;
    }
    // Camera distance and position that put the whole word inside a box of the screen: [left, top, right, bottom].
    frame(s, [l, t, r, b], parts) {
      Object.assign(s, { sx: 0, sy: 0, dist: s.dist || 8 });
      let q;
      for (let k = 0; k < 14; k++) {
        this.place({ ...s, ...parts(s) });
        q = [1e9, 1e9, -1e9, -1e9];
        const cut = Math.round(s.cut);
        for (const [part, from, to] of [[0, 0, cut - 1], [1, cut, ROWS - 1]]) for (const x of [-.5, .5]) for (const z of [-.5, .5]) for (const y of [this.top(from), this.top(to) - this.step]) {
          const p = this.point(x * this.width, y, z * s.depth, part);
          q = [Math.min(q[0], p[0]), Math.min(q[1], p[1]), Math.max(q[2], p[0]), Math.max(q[3], p[1])];
        }
        s.dist *= Math.max((q[2] - q[0]) / (r - l), (q[3] - q[1]) / (b - t));
      }
      s.sx = ((l + r) - (q[0] + q[2])) / this.w; s.sy = ((q[1] + q[3]) - (t + b)) / this.h;
      return s;
    }
  }
  Stack.slice = slice;
  Stack.colors = { BLUE, VERM, INK, PAPER };
  return Stack;
})();
