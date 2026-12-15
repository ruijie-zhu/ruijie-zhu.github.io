/* fig-matmul-free.js
 * "The matrix multiplication disappears": a 4x4 real-valued W times x is
 * quantized cell by cell to ternary {-1, 0, +1}; the multiply counter falls
 * to 0, the "x" operator is struck out and replaced by "±", then y is
 * accumulated row by row with additions only.
 * Plain JS, no dependencies. IBM Carbon palette. Mounts on every
 * [data-fig="matmul-free"] element.
 */
(function () {
  'use strict';
  if (typeof document === 'undefined' || typeof window === 'undefined') return;

  var NAME = 'matmul-free';
  var SEL = '[data-fig="' + NAME + '"]';
  var NS = 'http://www.w3.org/2000/svg';
  var FLAG = '__figMatmulFreeMounted';

  var C = {
    g100: '#161616', g70: '#525252', g50: '#8d8d8d', g30: '#c6c6c6', g20: '#e0e0e0',
    white: '#ffffff', b60: '#0f62fe', b20: '#d0e2ff', p60: '#8a3ffc'
  };
  var MONO = "'IBM Plex Mono', 'SFMono-Regular', Menlo, Consolas, monospace";
  var SANS = "'IBM Plex Sans', 'Helvetica Neue', Arial, sans-serif";
  var MINUS = '−';

  /* Ternary pattern and real-valued weights whose signs match it. */
  var TERN = [[1, 0, -1, 1], [0, 1, 1, -1], [-1, 1, 0, 0], [1, -1, 0, 1]];
  var REAL = [[0.82, 0.04, -0.91, 0.66], [-0.03, 0.74, 0.58, -0.87],
              [-0.69, 0.93, 0.06, -0.02], [0.71, -0.78, 0.01, 0.88]];

  /* Geometry (viewBox 480 x 300). */
  var CELL = 46, PITCH = 48;
  var GW = 4 * PITCH - 2;        // 190: grid width/height
  var GX = 55, GY = 92;          // W top-left
  var MIDY = GY + GW / 2;        // 187: vertical centre of the equation
  var OP1X = GX + GW + 22;       // 267: "×" / "±"
  var XX = OP1X + 22;            // 289: x column
  var OP2X = XX + CELL + 22;     // 357: "="
  var YX = OP2X + 22;            // 379: y column
  var STRIKE_HALF = 13;
  var STRIKE_LEN = Math.sqrt(2) * 2 * STRIKE_HALF;

  /* Timeline (ms). */
  var FADE_IN = 300;
  var P2 = 1300, STAG = 150, FLIP = 260;          // quantize flips
  var STRIKE = 3950, STRIKE_D = 250;              // strike through "×"
  var OUT = 4250, OUT_D = 300;                    // "×" dissolves
  var PM = 4450, PM_D = 350;                      // "±" appears
  var ADDS = 4600, ADDS_D = 300;                  // "adds only"
  var Y0 = 5000, Y_STAG = 380, Y_D = 380;         // y accumulates row by row
  var BAR_IN = Y0 - 150, BAR_OUT = Y0 + 4 * Y_STAG;
  var HOLD_END = 8400, FADE_OUT = 350;
  var CYCLE = HOLD_END + FADE_OUT;                // 8750
  var FINAL_T = 7600;                             // inside the hold

  /* Easing: Carbon productive + expressive entrance. */
  function bezier(x1, y1, x2, y2) {
    function A(a1, a2) { return 1 - 3 * a2 + 3 * a1; }
    function B(a1, a2) { return 3 * a2 - 6 * a1; }
    function Cc(a1) { return 3 * a1; }
    function calc(t, a1, a2) { return ((A(a1, a2) * t + B(a1, a2)) * t + Cc(a1)) * t; }
    return function (x) {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      var lo = 0, hi = 1, t = x;
      for (var i = 0; i < 24; i++) {
        var v = calc(t, x1, x2);
        if (Math.abs(v - x) < 1e-5) break;
        if (v < x) lo = t; else hi = t;
        t = (lo + hi) / 2;
      }
      return calc(t, y1, y2);
    };
  }
  var PROD = bezier(0.2, 0, 0.38, 0.9);
  var EXPR = bezier(0, 0, 0.3, 1);

  function prog(t, start, dur) {
    if (t <= start) return 0;
    if (t >= start + dur) return 1;
    return (t - start) / dur;
  }
  function f3(n) { return (Math.round(n * 1000) / 1000).toString(); }
  function hexRgb(h) {
    return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  }
  var RGB_B20 = hexRgb(C.b20), RGB_B60 = hexRgb(C.b60);
  function mix(a, b, u) {
    return 'rgb(' + Math.round(a[0] + (b[0] - a[0]) * u) + ',' +
      Math.round(a[1] + (b[1] - a[1]) * u) + ',' + Math.round(a[2] + (b[2] - a[2]) * u) + ')';
  }
  function realText(v) {
    return (v < 0 ? MINUS : '') + Math.abs(v).toFixed(2);
  }

  function el(tag, attrs, parent) {
    var n = document.createElementNS(NS, tag);
    if (attrs) for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  /* Attribute setter that skips no-op DOM writes. */
  function setA(node, name, val) {
    var cache = node.__a || (node.__a = {});
    if (cache[name] !== val) {
      cache[name] = val;
      if (val === null) node.removeAttribute(name); else node.setAttribute(name, val);
    }
  }
  function setText(node, s) {
    if (node.__t !== s) { node.__t = s; node.textContent = s; }
  }
  function scaleAbout(cx, cy, sx, sy) {
    return 'translate(' + cx + ' ' + cy + ') scale(' + f3(sx) + ' ' + f3(sy) + ') translate(' + (-cx) + ' ' + (-cy) + ')';
  }

  function injectCSS() {
    if (document.getElementById('fig-' + NAME + '-css')) return;
    var st = document.createElement('style');
    st.id = 'fig-' + NAME + '-css';
    st.textContent =
      SEL + ' > svg{display:block;overflow:hidden;-webkit-user-select:none;user-select:none;pointer-events:none}';
    (document.head || document.documentElement).appendChild(st);
  }

  /* ---------- build one figure ---------- */
  function build(host) {
    var svg = el('svg', {
      viewBox: '0 0 480 300', width: '100%', height: '100%',
      preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': 'true', focusable: 'false'
    });
    var root = el('g', {}, svg);

    function label(txt, x) {
      var t = el('text', {
        x: x, y: GY - 12, 'text-anchor': 'middle', 'font-family': MONO,
        'font-size': 14, fill: C.g70
      }, root);
      t.textContent = txt;
      return t;
    }
    label('W', GX + GW / 2);
    label('x', XX + CELL / 2);
    label('y', YX + CELL / 2);

    /* W cells */
    var cells = [];
    for (var r = 0; r < 4; r++) {
      for (var c = 0; c < 4; c++) {
        var x = GX + c * PITCH, y = GY + r * PITCH;
        var g = el('g', {}, root);
        var rect = el('rect', { x: x + 0.5, y: y + 0.5, width: CELL - 1, height: CELL - 1, 'stroke-width': 1 }, g);
        var txt = el('text', {
          x: x + CELL / 2, y: y + CELL / 2, dy: '0.35em', 'text-anchor': 'middle',
          'font-family': MONO, 'font-size': 13
        }, g);
        cells.push({ g: g, rect: rect, txt: txt, cx: x + CELL / 2, cy: y + CELL / 2,
          real: REAL[r][c], tern: TERN[r][c], state: null });
      }
    }

    /* x column: real-valued activations (kept real) */
    for (var i = 0; i < 4; i++) {
      el('rect', { x: XX, y: GY + i * PITCH, width: CELL, height: CELL, fill: C.g20 }, root);
    }

    /* "×" with its strike-through, and the "±" that replaces it */
    var opTimes = el('g', {}, root);
    var times = el('text', {
      x: OP1X, y: MIDY, dy: '0.32em', 'text-anchor': 'middle', 'font-family': SANS,
      'font-size': 28, fill: C.g100
    }, opTimes);
    times.textContent = '×';
    var strike = el('line', {
      x1: OP1X - STRIKE_HALF, y1: MIDY + STRIKE_HALF, x2: OP1X + STRIKE_HALF, y2: MIDY - STRIKE_HALF,
      stroke: C.g100, 'stroke-width': 1.5, 'stroke-dasharray': f3(STRIKE_LEN)
    }, opTimes);
    var pm = el('text', {
      x: OP1X, y: MIDY, dy: '0.35em', 'text-anchor': 'middle', 'font-family': SANS,
      'font-size': 28, fill: C.g100
    }, root);
    pm.textContent = '±';

    var eq = el('text', {
      x: OP2X, y: MIDY, dy: '0.32em', 'text-anchor': 'middle', 'font-family': SANS,
      'font-size': 28, fill: C.g100
    }, root);
    eq.textContent = '=';

    /* y column: dashed placeholders + fill overlays */
    var ys = [];
    for (var j = 0; j < 4; j++) {
      el('rect', {
        x: YX + 0.5, y: GY + j * PITCH + 0.5, width: CELL - 1, height: CELL - 1,
        fill: 'none', stroke: C.g50, 'stroke-width': 1, 'stroke-dasharray': '3 3'
      }, root);
      ys.push(el('rect', { x: YX - 0.5, y: GY + j * PITCH - 0.5, width: CELL + 1, height: CELL + 1, fill: C.b20 }, root));
    }

    /* active-row indicator (Carbon "selected" bar) */
    var bar = el('rect', { x: GX - 9, y: GY, width: 3, height: CELL, fill: C.b60 }, root);

    /* counter */
    var counter = el('text', {
      x: YX + CELL, y: 36, 'text-anchor': 'end', 'font-family': MONO, 'font-size': 14, fill: C.b60
    }, root);
    var adds = el('text', {
      x: YX + CELL, y: 55, 'text-anchor': 'end', 'font-family': MONO, 'font-size': 13, fill: C.g70
    }, root);
    adds.textContent = 'adds only';

    host.appendChild(svg);
    return {
      svg: svg, root: root, cells: cells, opTimes: opTimes, strike: strike, pm: pm,
      ys: ys, bar: bar, counter: counter, adds: adds
    };
  }

  function styleCell(cell, ternary) {
    var key = ternary ? 't' : 'r';
    if (cell.state === key) return;
    cell.state = key;
    var fill, stroke, text, tfill;
    if (!ternary) {
      var a = Math.abs(cell.real);
      fill = a >= 0.8 ? C.g30 : a >= 0.5 ? C.g20 : C.white;
      stroke = a < 0.5 ? C.g30 : 'none';
      text = realText(cell.real);
      tfill = C.g100;
    } else if (cell.tern === 1) {
      fill = C.b60; stroke = 'none'; text = '+1'; tfill = C.white;
    } else if (cell.tern === -1) {
      fill = C.p60; stroke = 'none'; text = MINUS + '1'; tfill = C.white;
    } else {
      fill = C.white; stroke = C.g30; text = '0'; tfill = C.g50;
    }
    cell.rect.setAttribute('fill', fill);
    cell.rect.setAttribute('stroke', stroke);
    cell.txt.setAttribute('fill', tfill);
    cell.txt.textContent = text;
  }

  /* ---------- render the frame at time t (ms into the cycle) ---------- */
  function render(F, t) {
    var op = 1;
    if (t < FADE_IN) op = EXPR(t / FADE_IN);
    else if (t > HOLD_END) op = 1 - PROD(prog(t, HOLD_END, FADE_OUT));
    setA(F.root, 'opacity', op >= 1 ? null : f3(op));

    /* phase 2: quantize, one flip per cell */
    var half = FLIP / 2, flipped = 0;
    for (var k = 0; k < 16; k++) {
      var cell = F.cells[k], s = P2 + k * STAG, tern, sy;
      if (t < s) { tern = false; sy = 1; }
      else if (t < s + half) { tern = false; sy = 1 - PROD((t - s) / half); }
      else if (t < s + FLIP) { tern = true; sy = EXPR((t - s - half) / half); }
      else { tern = true; sy = 1; }
      if (tern) flipped++;
      styleCell(cell, tern);
      setA(cell.g, 'transform', sy >= 1 ? null : scaleAbout(cell.cx, cell.cy, 1, Math.max(sy, 0.001)));
    }
    setText(F.counter, 'multiplies: ' + (16 - flipped));

    /* phase 3: strike "×", dissolve it, bring in "±" */
    var sp = PROD(prog(t, STRIKE, STRIKE_D));
    setA(F.strike, 'stroke-dashoffset', f3(STRIKE_LEN * (1 - sp)));
    setA(F.strike, 'opacity', sp > 0 ? null : '0');
    var o1 = PROD(prog(t, OUT, OUT_D));
    setA(F.opTimes, 'opacity', o1 <= 0 ? null : f3(1 - o1));
    setA(F.opTimes, 'transform', o1 <= 0 ? null : scaleAbout(OP1X, MIDY, 1 - 0.4 * o1, 1 - 0.4 * o1));
    var p = EXPR(prog(t, PM, PM_D));
    setA(F.pm, 'opacity', p >= 1 ? null : f3(p));
    setA(F.pm, 'transform', p >= 1 ? null : scaleAbout(OP1X, MIDY, 0.6 + 0.4 * p, 0.6 + 0.4 * p));
    var ad = EXPR(prog(t, ADDS, ADDS_D));
    setA(F.adds, 'opacity', ad >= 1 ? null : f3(ad));

    /* y accumulates row by row */
    for (var r = 0; r < 4; r++) {
      var u = prog(t, Y0 + r * Y_STAG, Y_D), yr = F.ys[r];
      if (u <= 0) { setA(yr, 'opacity', '0'); continue; }
      var a = Math.min(1, u / 0.35);
      var cu = Math.max(0, (u - 0.35) / 0.65);
      setA(yr, 'opacity', a >= 1 ? null : f3(EXPR(a)));
      setA(yr, 'fill', cu >= 1 ? C.b60 : mix(RGB_B20, RGB_B60, PROD(cu)));
    }

    /* active-row bar */
    var bo = 0;
    if (t >= BAR_IN && t < Y0) bo = EXPR(prog(t, BAR_IN, 150));
    else if (t >= Y0 && t < BAR_OUT) bo = 1;
    else if (t >= BAR_OUT) bo = 1 - PROD(prog(t, BAR_OUT, 200));
    var pos = 0;
    for (var q = 1; q < 4; q++) pos += PROD(prog(t, Y0 + q * Y_STAG - 160, 160));
    setA(F.bar, 'opacity', f3(bo));
    setA(F.bar, 'y', f3(GY + pos * PITCH));
  }

  /* ---------- lifecycle ---------- */
  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  /* Returns the static frame time to show, or -1 to animate.
   * Reduced motion or ?still=1 -> final frame; ?figt=<ms> -> that frame (testing). */
  function stillTime() {
    if (mq && mq.matches) return FINAL_T;
    var q = '';
    try { q = window.location.search || ''; } catch (e) { q = ''; }
    if (/(?:^|[?&])still=1(?:&|$)/.test(q)) return FINAL_T;
    var m = /(?:^|[?&])figt=(\d+)(?:&|$)/.exec(q);
    return m ? Math.min(+m[1], CYCLE - 1) : -1;
  }
  function now() { return (window.performance && performance.now) ? performance.now() : Date.now(); }

  var instances = [];

  function Fig(host) {
    this.host = host;
    this.F = build(host);
    this.visible = typeof window.IntersectionObserver !== 'function';
    this.running = false;
    this.raf = 0;
    this.t0 = 0;
    var self = this;
    this.tick = function () {
      if (!self.running) return;
      var t = (now() - self.t0) % CYCLE;
      render(self.F, t);
      self.raf = window.requestAnimationFrame(self.tick);
    };
    if (!this.visible) {
      this.io = new IntersectionObserver(function (entries) {
        for (var i = 0; i < entries.length; i++) {
          var e = entries[i];
          self.visible = e.isIntersecting && e.intersectionRatio >= 0.3;
        }
        self.update();
      }, { threshold: [0, 0.3, 0.6, 1] });
      this.io.observe(host);
    }
    this.update();
  }
  Fig.prototype.stop = function () {
    this.running = false;
    if (this.raf) window.cancelAnimationFrame(this.raf);
    this.raf = 0;
  };
  Fig.prototype.update = function () {
    var st = stillTime();
    if (st >= 0) {
      this.stop();
      render(this.F, st);
      return;
    }
    var want = this.visible && !document.hidden && typeof window.requestAnimationFrame === 'function';
    if (want && !this.running) {
      this.running = true;
      this.t0 = now() - FADE_IN;           // restart from the beginning of the cycle
      this.raf = window.requestAnimationFrame(this.tick);
    } else if (!want) {
      if (this.running) this.stop();
      render(this.F, FADE_IN);             // parked on the opening frame
    }
  };

  function updateAll() {
    for (var i = 0; i < instances.length; i++) instances[i].update();
  }

  function mountAll() {
    injectCSS();
    var nodes = document.querySelectorAll(SEL);
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (n[FLAG]) continue;
      n[FLAG] = true;
      try { instances.push(new Fig(n)); } catch (e) { /* never break the page */ }
    }
  }

  document.addEventListener('visibilitychange', updateAll);
  if (mq) {
    if (typeof mq.addEventListener === 'function') mq.addEventListener('change', updateAll);
    else if (typeof mq.addListener === 'function') mq.addListener(updateAll);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountAll);
  else mountAll();
})();
