/* research/matmul-free/figs.js
 * Three animated figures for the matmul-free post. One IIFE, no dependencies.
 *   matmul-free-mlgru    one MLGRU step: f gates a blend of h(t-1) and c(t),
 *                        element by element; the new state loops back.
 *   matmul-free-ternary  real weights snap into {-1, 0, +1} bins, then each
 *                        multiply becomes an add, a subtract or a skip.
 *   matmul-free-memory   memory bars: -61% in training, over 10x in inference.
 * Each figure renders as a pure function of cycle time, so ?still=1,
 * prefers-reduced-motion and ?figt=<ms> all fall out of the same render().
 * IBM Carbon palette. Mounts on every [data-fig="matmul-free-<name>"].
 */
(function () {
  'use strict';
  if (typeof document === 'undefined' || typeof window === 'undefined') return;

  var NS = 'http://www.w3.org/2000/svg';
  var FLAG = '__figMatmulFreePostMounted';
  var CSS_ID = 'post-matmul-free-figs-css';

  var C = {
    g100: '#161616', g70: '#525252', g50: '#8d8d8d', g30: '#c6c6c6', g20: '#e0e0e0',
    white: '#ffffff', b60: '#0f62fe', b40: '#78a9ff', b20: '#d0e2ff', b10: '#edf5ff'
  };
  var MONO = "'IBM Plex Mono', 'SFMono-Regular', Menlo, Consolas, monospace";
  var SANS = "'IBM Plex Sans', 'Helvetica Neue', Arial, sans-serif";
  var MINUS = '−';
  var DOT = '⊙';
  var TIMES = '×';

  /* ---------- tiny helpers ---------- */
  function el(tag, attrs, parent) {
    var n = document.createElementNS(NS, tag);
    if (attrs) for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function txt(parent, s, attrs) {
    var n = el('text', attrs, parent);
    n.textContent = s;
    n.__t = s;
    return n;
  }
  function setA(node, name, val) {
    var cache = node.__a || (node.__a = {});
    if (cache[name] !== val) {
      cache[name] = val;
      if (val === null) node.removeAttribute(name); else node.setAttribute(name, val);
    }
  }
  function setText(node, s) { if (node.__t !== s) { node.__t = s; node.textContent = s; } }
  function f3(n) { return (Math.round(n * 1000) / 1000).toString(); }
  function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }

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
  var PROD = bezier(0.2, 0, 0.38, 0.9);   /* Carbon productive */
  var EXPR = bezier(0, 0, 0.3, 1);        /* Carbon expressive entrance */

  function prog(t, start, dur) {
    if (t <= start) return 0;
    if (t >= start + dur) return 1;
    return (t - start) / dur;
  }
  function hexRgb(h) {
    return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  }
  var RGB = {
    white: hexRgb(C.white), b10: hexRgb(C.b10), b20: hexRgb(C.b20),
    b40: hexRgb(C.b40), b60: hexRgb(C.b60), g20: hexRgb(C.g20), g50: hexRgb(C.g50)
  };
  function mix(a, b, u) {
    return 'rgb(' + Math.round(a[0] + (b[0] - a[0]) * u) + ',' +
      Math.round(a[1] + (b[1] - a[1]) * u) + ',' + Math.round(a[2] + (b[2] - a[2]) * u) + ')';
  }
  /* state magnitude (0..1) -> a blue of that intensity */
  function shade(v) { return mix(RGB.b10, RGB.b60, clamp01(v)); }

  function svgRoot(host) {
    var svg = el('svg', {
      viewBox: '0 0 480 300', width: '100%', height: '100%',
      preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': 'true', focusable: 'false'
    });
    host.appendChild(svg);
    return svg;
  }
  function injectCSS() {
    if (document.getElementById(CSS_ID)) return;
    var s = document.createElement('style');
    s.id = CSS_ID;
    s.textContent =
      '[data-fig^="matmul-free-"] svg{display:block;width:100%;height:100%}' +
      '[data-fig^="matmul-free-"] text{-webkit-user-select:none;user-select:none}';
    (document.head || document.documentElement).appendChild(s);
  }

  /* =======================================================================
   * 1. MLGRU step
   * ===================================================================== */
  var MG = (function () {
    /* geometry */
    var N = 5, SZ = 22, PITCH = 26;
    var Y0 = 108;
    var HX = 105, BX = 153, BW = 76, CXc = 255, AX = 292, RX = 333;
    var rowY = function (i) { return Y0 + i * PITCH; };
    var MIDY = Y0 + (N - 1) * PITCH / 2 + SZ / 2;      /* 182 */

    /* data: state, forget gate, candidate; two consecutive steps */
    var H0 = [0.14, 0.62, 0.30, 0.76, 0.44];
    var F1 = [0.72, 0.38, 0.56, 0.82, 0.30];
    var C1 = [0.90, 0.20, 0.66, 0.34, 0.82];
    var F2 = [0.44, 0.64, 0.34, 0.52, 0.74];
    var C2 = [0.38, 0.88, 0.24, 0.60, 0.52];
    function blend(h, f, c) {
      var out = [];
      for (var i = 0; i < h.length; i++) out.push(f[i] * h[i] + (1 - f[i]) * c[i]);
      return out;
    }
    var H1 = blend(H0, F1, C1);
    var H2 = blend(H1, F2, C2);

    /* timeline (ms) */
    var FADE_IN = 320;
    var BAR_IN = 560, BAR_STAG = 90, BAR_D = 300;
    var MIX_IN = 1420, MIX_STAG = 170, MIX_D = 300;
    var LOOP_IN = 2680, LOOP_D = 520;
    var SHIFT = 3320, SHIFT_D = 360;             /* h(t) -> h(t-1) */
    var P2_BAR = 3800, P2_STAG = 70, P2_D = 240;
    var P2_MIX = 4320, P2_STAG2 = 110, P2_D2 = 240;
    var HOLD_END = 7000, FADE_OUT = 360;
    var CYCLE = HOLD_END + FADE_OUT;             /* 7360 */
    var FINAL_T = 6500;

    function build(host) {
      var svg = svgRoot(host);
      var F = { svg: svg };

      var g = el('g', null, svg);
      F.root = g;

      /* loop arrow: out of h(t)'s right side, under the row, back into h(t-1) */
      var loopY = 250, RGT = 392, LFT = 76;
      var d = 'M' + (RX + SZ + 4) + ' ' + MIDY +
        ' L' + (RGT - 8) + ' ' + MIDY +
        ' Q' + RGT + ' ' + MIDY + ' ' + RGT + ' ' + (MIDY + 8) +
        ' L' + RGT + ' ' + (loopY - 8) +
        ' Q' + RGT + ' ' + loopY + ' ' + (RGT - 8) + ' ' + loopY +
        ' L' + (LFT + 8) + ' ' + loopY +
        ' Q' + LFT + ' ' + loopY + ' ' + LFT + ' ' + (loopY - 8) +
        ' L' + LFT + ' ' + (MIDY + 8) +
        ' Q' + LFT + ' ' + MIDY + ' ' + (LFT + 8) + ' ' + MIDY +
        ' L' + (HX - 5) + ' ' + MIDY;
      F.loop = el('path', {
        d: d, fill: 'none', stroke: C.b60, 'stroke-width': '1.5',
        'stroke-linecap': 'butt', opacity: '0'
      }, g);
      F.loopHead = el('path', {
        d: 'M' + (HX - 10) + ' ' + (MIDY - 4) + ' L' + (HX - 3) + ' ' + MIDY +
           ' L' + (HX - 10) + ' ' + (MIDY + 4),
        fill: 'none', stroke: C.b60, 'stroke-width': '1.5', opacity: '0'
      }, g);
      F.loopDot = el('circle', { r: '3', fill: C.b60, opacity: '0', cx: '0', cy: '0' }, g);
      /* measure once for the travelling dot */
      try { F.loopLen = F.loop.getTotalLength ? F.loop.getTotalLength() : 0; } catch (e) { F.loopLen = 0; }

      /* column headers */
      var hdr = { 'font-family': MONO, 'font-size': '13', fill: C.g70, 'text-anchor': 'middle' };
      F.lblH0 = txt(g, 'h(t' + MINUS + '1)', { 'font-family': MONO, 'font-size': '13', fill: C.g70, 'text-anchor': 'middle', x: HX + SZ / 2, y: Y0 - 22 });
      F.lblF = txt(g, 'f(t)', { 'font-family': MONO, 'font-size': '13', fill: C.b60, 'text-anchor': 'middle', x: BX + BW / 2, y: Y0 - 22 });
      F.lblC = txt(g, 'c(t)', { 'font-family': MONO, 'font-size': '13', fill: C.g70, 'text-anchor': 'middle', x: CXc + SZ / 2, y: Y0 - 22 });
      F.lblH1 = txt(g, 'h(t)', { 'font-family': MONO, 'font-size': '13', fill: C.g70, 'text-anchor': 'middle', x: RX + SZ / 2, y: Y0 - 22 });
      void hdr;

      /* cells */
      F.h = []; F.c = []; F.r = []; F.bars = []; F.barFill = []; F.sweep = [];
      for (var i = 0; i < N; i++) {
        var y = rowY(i);
        F.h.push(el('rect', { x: HX, y: y, width: SZ, height: SZ, fill: shade(H0[i]), stroke: C.g30, 'stroke-width': '1' }, g));
        F.c.push(el('rect', { x: CXc, y: y, width: SZ, height: SZ, fill: shade(C1[i]), stroke: C.g30, 'stroke-width': '1' }, g));
        F.bars.push(el('rect', { x: BX, y: y + 4, width: BW, height: SZ - 8, fill: C.white, stroke: C.g30, 'stroke-width': '1' }, g));
        F.barFill.push(el('rect', { x: BX + 1, y: y + 5, width: 0, height: SZ - 10, fill: C.b60 }, g));
        F.sweep.push(el('line', {
          x1: HX + SZ, y1: y + SZ / 2, x2: RX, y2: y + SZ / 2,
          stroke: C.b40, 'stroke-width': '1', opacity: '0'
        }, g));
        F.r.push(el('rect', { x: RX, y: y, width: SZ, height: SZ, fill: shade(H1[i]), stroke: C.g30, 'stroke-width': '1', opacity: '0' }, g));
      }

      /* the result sign (the equation below spells out the mixing) */
      F.eq = txt(g, '=', { 'font-family': MONO, 'font-size': '15', fill: C.g70, 'text-anchor': 'middle', x: AX + 10, y: MIDY + 1 });

      /* the equation, one line, at the bottom */
      F.formula = txt(g, 'h(t) = f ' + DOT + ' h(t' + MINUS + '1) + (1' + MINUS + 'f) ' + DOT + ' c(t)', {
        'font-family': MONO, 'font-size': '13', fill: C.g70, 'text-anchor': 'middle', x: 240, y: 282
      });
      return F;
    }

    function render(F, t) {
      var inO = EXPR(prog(t, 0, FADE_IN));
      var outO = 1 - PROD(prog(t, HOLD_END, FADE_OUT));
      setA(F.root, 'opacity', f3(Math.min(inO, outO)));

      var shifted = t >= SHIFT + SHIFT_D;
      var su = PROD(prog(t, SHIFT, SHIFT_D));

      for (var i = 0; i < N; i++) {
        /* --- previous state column: holds H0, then slides to H1 --- */
        var hv = H0[i] + (H1[i] - H0[i]) * su;
        setA(F.h[i], 'fill', shade(hv));
        setA(F.h[i], 'stroke', su > 0.5 && su < 1 ? C.b40 : C.g30);

        /* --- candidate column: C1, then C2 after the shift --- */
        var cBase = shifted ? C2[i] : C1[i];
        var cu = shifted ? PROD(prog(t, P2_BAR + i * P2_STAG, P2_D)) : 1;
        setA(F.c[i], 'fill', shade(C1[i] + (cBase - C1[i]) * cu));

        /* --- forget gate bars --- */
        var fTarget, bu;
        if (!shifted) {
          bu = PROD(prog(t, BAR_IN + i * BAR_STAG, BAR_D));
          fTarget = F1[i] * bu;
        } else {
          bu = PROD(prog(t, P2_BAR + i * P2_STAG, P2_D));
          fTarget = F1[i] + (F2[i] - F1[i]) * bu;
        }
        setA(F.barFill[i], 'width', f3(Math.max(0, (BW - 2) * fTarget)));

        /* --- result column: mixed cell, row by row --- */
        var mu, rv;
        if (!shifted) {
          mu = prog(t, MIX_IN + i * MIX_STAG, MIX_D);
          rv = H1[i];
        } else {
          mu = prog(t, P2_MIX + i * P2_STAG2, P2_D2);
          rv = H2[i];
        }
        if (t >= SHIFT && t < SHIFT + SHIFT_D) mu = 1 - su;      /* result empties into h(t-1) */
        if (t >= SHIFT + SHIFT_D && t < P2_MIX) mu = 0;
        var ra = Math.min(1, mu / 0.4);
        setA(F.r[i], 'opacity', mu <= 0 ? '0' : f3(EXPR(ra)));
        setA(F.r[i], 'fill', shade(shifted ? rv : (t >= SHIFT ? H1[i] : rv)));

        /* --- sweep line across the row while that row mixes --- */
        var sw = 0;
        if (!shifted && mu > 0 && mu < 1) sw = Math.sin(Math.PI * mu);
        setA(F.sweep[i], 'opacity', sw <= 0.02 ? '0' : f3(0.9 * sw));
      }

      setA(F.eq, 'opacity', f3(EXPR(prog(t, MIX_IN - 120, 300))));
      setA(F.formula, 'opacity', f3(EXPR(prog(t, MIX_IN + 400, 400))));
      setA(F.lblH1, 'fill', t >= MIX_IN ? C.g70 : C.g50);

      /* loop arrow draws, a dot runs along it, then the state shifts */
      var lu = prog(t, LOOP_IN, LOOP_D);
      if (F.loopLen > 0) {
        setA(F.loop, 'stroke-dasharray', f3(F.loopLen));
        setA(F.loop, 'stroke-dashoffset', f3(F.loopLen * (1 - PROD(lu))));
      }
      setA(F.loop, 'opacity', lu <= 0 ? '0' : '1');
      setA(F.loopHead, 'opacity', lu >= 1 ? '1' : '0');
      var du = prog(t, LOOP_IN + 120, LOOP_D + 160);
      if (du > 0 && du < 1 && F.loopLen > 0 && F.loop.getPointAtLength) {
        var p = F.loop.getPointAtLength(F.loopLen * PROD(du));
        setA(F.loopDot, 'cx', f3(p.x));
        setA(F.loopDot, 'cy', f3(p.y));
        setA(F.loopDot, 'opacity', '1');
      } else {
        setA(F.loopDot, 'opacity', '0');
      }
    }

    return { build: build, render: render, cycle: CYCLE, final: FINAL_T, start: FADE_IN };
  })();

  /* =======================================================================
   * 2. Ternary weights: quantize, then add / subtract / skip
   * ===================================================================== */
  var TN = (function () {
    /* top strip: value axis from -1 to +1 */
    var AX0 = 64, AX1 = 416, AXY = 92;
    var MIDX = (AX0 + AX1) / 2;                 /* 240 -> value 0 */
    var THR = 0.5;                              /* bin edges drawn at +-0.5 */
    function vx(v) { return MIDX + v * (AX1 - MIDX); }
    var BIN = [vx(-0.75), vx(0), vx(0.75)];     /* bin centres */
    var WS = [-0.91, -0.62, -0.04, 0.07, 0.66, 0.88];
    function binOf(v) { return v <= -THR ? 0 : (v >= THR ? 2 : 1); }
    /* where each weight lands: bin centre, fanned out so none hides another */
    var SEATS = (function () {
      var count = [0, 0, 0], seat = [], i;
      for (i = 0; i < WS.length; i++) { seat.push(count[binOf(WS[i])]++); }
      var out = [];
      for (i = 0; i < WS.length; i++) {
        var b = binOf(WS[i]);
        out.push(BIN[b] + (seat[i] - (count[b] - 1) / 2) * 12);
      }
      return out;
    })();

    /* bottom rows: one per case */
    var ROWS = [
      { w: '+1', op: '+ x', sign: 1 },
      { w: '0', op: 'skip', sign: 0 },
      { w: MINUS + '1', op: MINUS + ' x', sign: -1 }
    ];
    var RY = [168, 204, 240], CELL = 24;
    var CELLX = 92, SRCX = 140, ARRX0 = 196, ARRX1 = 226, OPX = 236;
    var ACCX = 344, ACCW = 84, ACCY = 160, ACCH = 112;

    /* timeline */
    var FADE_IN = 300;
    var DOT_IN = 420, DOT_STAG = 70, DOT_D = 260;
    var SNAP = 1250, SNAP_STAG = 110, SNAP_D = 320;
    var ROW_IN = 2500, ROW_STAG = 260, ROW_D = 280;
    var STRIKE = 3400, STRIKE_STAG = 260, STRIKE_D = 220;
    var OP_IN = 3620, OP_STAG = 260, OP_D = 280;
    var FLY = 4600, FLY_STAG = 340, FLY_D = 520;
    var CNT = 5500;
    var HOLD_END = 7400, FADE_OUT = 360;
    var CYCLE = HOLD_END + FADE_OUT;            /* 7760 */
    var FINAL_T = 6800;

    function build(host) {
      var svg = svgRoot(host);
      var F = { svg: svg };
      var g = el('g', null, svg);
      F.root = g;

      /* --- the quantizer strip --- */
      el('line', { x1: AX0, y1: AXY, x2: AX1, y2: AXY, stroke: C.g30, 'stroke-width': '1' }, g);
      [-1, 1].forEach(function (s) {
        el('line', { x1: vx(s * THR), y1: AXY - 9, x2: vx(s * THR), y2: AXY + 9, stroke: C.g50, 'stroke-width': '1', 'stroke-dasharray': '3 3' }, g);
      });
      F.bins = [];
      var names = [MINUS + '1', '0', '+1'];
      for (var b = 0; b < 3; b++) {
        F.bins.push(txt(g, names[b], {
          'font-family': MONO, 'font-size': '13', fill: b === 1 ? C.g50 : C.b60,
          'text-anchor': 'middle', x: BIN[b], y: AXY + 30
        }));
      }
      txt(g, 'weights', { 'font-family': MONO, 'font-size': '13', fill: C.g70, 'text-anchor': 'middle', x: 240, y: AXY - 30 });

      F.dots = [];
      for (var i = 0; i < WS.length; i++) {
        F.dots.push(el('circle', { cx: vx(WS[i]), cy: AXY, r: '4', fill: C.g50, opacity: '0' }, g));
      }

      /* --- the op rows --- */
      F.rows = [];
      for (var r = 0; r < ROWS.length; r++) {
        var y = RY[r], rg = el('g', { opacity: '0' }, g);
        var zero = ROWS[r].sign === 0;
        var cell = el('rect', {
          x: CELLX, y: y - CELL / 2, width: CELL, height: CELL,
          fill: zero ? C.white : C.b60, stroke: zero ? C.g30 : C.b60, 'stroke-width': '1'
        }, rg);
        var cellT = txt(rg, ROWS[r].w, {
          'font-family': MONO, 'font-size': '13', fill: zero ? C.g50 : C.white,
          'text-anchor': 'middle', x: CELLX + CELL / 2, y: y + 5
        });
        var src = txt(rg, 'w ' + TIMES + ' x', {
          'font-family': MONO, 'font-size': '13', fill: C.g70, 'text-anchor': 'start', x: SRCX, y: y + 5
        });
        var strike = el('line', {
          x1: SRCX - 2, y1: y - 1, x2: SRCX - 2, y2: y - 1,
          stroke: C.g70, 'stroke-width': '1.25'
        }, rg);
        var arrow = el('path', {
          d: 'M' + ARRX0 + ' ' + y + ' L' + ARRX1 + ' ' + y +
             ' M' + (ARRX1 - 5) + ' ' + (y - 4) + ' L' + ARRX1 + ' ' + y + ' L' + (ARRX1 - 5) + ' ' + (y + 4),
          fill: 'none', stroke: C.g50, 'stroke-width': '1', opacity: '0'
        }, rg);
        var op = txt(rg, ROWS[r].op, {
          'font-family': MONO, 'font-size': '14', fill: zero ? C.g50 : C.b60,
          'text-anchor': 'start', x: OPX, y: y + 5, opacity: '0'
        });
        var wire = el('line', {
          x1: OPX + 56, y1: y, x2: ACCX, y2: ACCY + ACCH / 2,
          stroke: zero ? C.g30 : C.b40, 'stroke-width': '1',
          'stroke-dasharray': zero ? '3 3' : null, opacity: '0'
        }, rg);
        var fly = el('circle', { cx: OPX + 56, cy: y, r: '3.5', fill: C.b60, opacity: '0' }, rg);
        F.rows.push({ g: rg, cell: cell, cellT: cellT, src: src, strike: strike, arrow: arrow, op: op, wire: wire, fly: fly, y: y, sign: ROWS[r].sign });
        void cellT;
      }

      /* --- the accumulator --- */
      F.acc = el('rect', { x: ACCX, y: ACCY, width: ACCW, height: ACCH, fill: C.white, stroke: C.g30, 'stroke-width': '1', opacity: '0' }, g);
      F.accFill = el('rect', { x: ACCX + 1, y: ACCY + ACCH - 1, width: ACCW - 2, height: 0, fill: C.b20, opacity: '0' }, g);
      F.accT = txt(g, 'y', { 'font-family': MONO, 'font-size': '15', fill: C.g70, 'text-anchor': 'middle', x: ACCX + ACCW / 2, y: ACCY + ACCH / 2 + 5, opacity: '0' });
      F.counter = txt(g, 'multiplies: 0', {
        'font-family': MONO, 'font-size': '13', fill: C.b60, 'text-anchor': 'middle', x: 240, y: 284, opacity: '0'
      });
      return F;
    }

    function render(F, t) {
      var inO = EXPR(prog(t, 0, FADE_IN));
      var outO = 1 - PROD(prog(t, HOLD_END, FADE_OUT));
      setA(F.root, 'opacity', f3(Math.min(inO, outO)));

      /* dots appear at their real value, then snap to the bin centre */
      for (var i = 0; i < F.dots.length; i++) {
        var a = EXPR(prog(t, DOT_IN + i * DOT_STAG, DOT_D));
        setA(F.dots[i], 'opacity', a <= 0 ? '0' : f3(a));
        var u = PROD(prog(t, SNAP + i * SNAP_STAG, SNAP_D));
        var from = vx(WS[i]), to = SEATS[i];
        setA(F.dots[i], 'cx', f3(from + (to - from) * u));
        setA(F.dots[i], 'r', f3(4 + 1.2 * Math.sin(Math.PI * u)));
        setA(F.dots[i], 'fill', binOf(WS[i]) === 1 ? mix(RGB.g50, RGB.g50, u) : mix(RGB.g50, RGB.b60, u));
      }
      for (var b = 0; b < 3; b++) {
        setA(F.bins[b], 'opacity', f3(EXPR(prog(t, SNAP - 200, 320))));
      }

      /* rows: appear, the multiply is struck out, the op replaces it */
      var landed = 0;
      for (var r = 0; r < F.rows.length; r++) {
        var R = F.rows[r];
        var ra = EXPR(prog(t, ROW_IN + r * ROW_STAG, ROW_D));
        setA(R.g, 'opacity', ra <= 0 ? '0' : f3(ra));

        var su = PROD(prog(t, STRIKE + r * STRIKE_STAG, STRIKE_D));
        setA(R.strike, 'x2', f3(SRCX - 2 + su * 44));
        setA(R.strike, 'y2', f3(R.y - 1));
        setA(R.src, 'opacity', f3(1 - 0.55 * su));

        var ou = EXPR(prog(t, OP_IN + r * OP_STAG, OP_D));
        setA(R.arrow, 'opacity', f3(ou));
        setA(R.op, 'opacity', f3(ou));

        var wu = EXPR(prog(t, FLY - 200, 300));
        setA(R.wire, 'opacity', f3(wu * (R.sign === 0 ? 0.8 : 1)));

        if (R.sign !== 0) {
          var start = FLY + r * FLY_STAG;
          var fu = prog(t, start, FLY_D);
          if (fu > 0 && fu < 1) {
            var p = PROD(fu);
            setA(R.fly, 'cx', f3(OPX + 56 + p * (ACCX - OPX - 56)));
            setA(R.fly, 'cy', f3(R.y + p * (ACCY + ACCH / 2 - R.y)));
            setA(R.fly, 'opacity', '1');
          } else {
            setA(R.fly, 'opacity', '0');
          }
          if (t >= start + FLY_D) landed++;
        } else {
          setA(R.fly, 'opacity', '0');
        }
      }

      /* accumulator fills as the adds land */
      var accA = EXPR(prog(t, FLY - 300, 320));
      setA(F.acc, 'opacity', f3(accA));
      setA(F.accT, 'opacity', f3(accA));
      var lvl = 0;
      for (var k = 0; k < F.rows.length; k++) {
        if (F.rows[k].sign === 0) continue;
        lvl += 0.5 * PROD(prog(t, FLY + k * FLY_STAG + FLY_D - 160, 300));
      }
      var h = (ACCH - 2) * Math.min(1, lvl);
      setA(F.accFill, 'opacity', lvl <= 0 ? '0' : '1');
      setA(F.accFill, 'height', f3(h));
      setA(F.accFill, 'y', f3(ACCY + ACCH - 1 - h));
      setA(F.acc, 'stroke', landed > 0 ? C.b60 : C.g30);
      setA(F.accT, 'fill', landed > 0 ? C.b60 : C.g70);
      setA(F.counter, 'opacity', f3(EXPR(prog(t, CNT, 360))));
    }

    return { build: build, render: render, cycle: CYCLE, final: FINAL_T, start: FADE_IN };
  })();

  /* =======================================================================
   * 3. Memory bars
   * ===================================================================== */
  var MM = (function () {
    var BASE_Y = 248, TOP_Y = 96, FULL = BASE_Y - TOP_Y;     /* 152 = 100% */
    var BW = 42;
    var G = [
      { label: 'training', bx: 100, mx: 158, frac: 0.39, note: MINUS + '61%' },
      { label: 'inference', bx: 288, mx: 346, frac: 0.10, note: 'over 10' + '×' + ' less' }
    ];

    /* timeline */
    var FADE_IN = 300;
    var AXIS = 240, AXIS_D = 300;
    var BASE_IN = 620, BASE_STAG = 140, BASE_D = 460;
    var G0 = 1320, G_STEP = 1680;      /* per group: grow, then drop */
    var GROW_D = 420, DROP_W = 300, DROP_D = 540, NOTE_W = 160, NOTE_D = 320;
    var HOLD_END = G0 + G_STEP + DROP_W + DROP_D + NOTE_W + NOTE_D + 1800;   /* 6520 */
    var FADE_OUT = 360;
    var CYCLE = HOLD_END + FADE_OUT;
    var FINAL_T = HOLD_END - 700;

    function build(host) {
      var svg = svgRoot(host);
      var F = { svg: svg };
      var g = el('g', null, svg);
      F.root = g;

      F.axis = el('line', { x1: 64, y1: BASE_Y, x2: 416, y2: BASE_Y, stroke: C.g30, 'stroke-width': '1' }, g);

      /* legend */
      F.legend = el('g', { opacity: '0' }, g);
      el('rect', { x: 100, y: 38, width: 12, height: 12, fill: C.g20, stroke: C.g30, 'stroke-width': '1' }, F.legend);
      txt(F.legend, 'baseline', { 'font-family': MONO, 'font-size': '13', fill: C.g70, 'text-anchor': 'start', x: 118, y: 48 });
      el('rect', { x: 210, y: 38, width: 12, height: 12, fill: C.b60 }, F.legend);
      txt(F.legend, 'MatMul-free', { 'font-family': MONO, 'font-size': '13', fill: C.g70, 'text-anchor': 'start', x: 228, y: 48 });

      F.groups = [];
      for (var i = 0; i < G.length; i++) {
        var d = G[i];
        var ghost = el('rect', {
          x: d.mx, y: TOP_Y, width: BW, height: FULL,
          fill: 'none', stroke: C.g30, 'stroke-width': '1', 'stroke-dasharray': '3 3', opacity: '0'
        }, g);
        var base = el('rect', { x: d.bx, y: BASE_Y, width: BW, height: 0, fill: C.g20, stroke: C.g30, 'stroke-width': '1' }, g);
        var bar = el('rect', { x: d.mx, y: BASE_Y, width: BW, height: 0, fill: C.b60 }, g);
        var brk = el('path', { d: '', fill: 'none', stroke: C.b60, 'stroke-width': '1', opacity: '0' }, g);
        var note = txt(g, d.note, {
          'font-family': MONO, 'font-size': '14', fill: C.b60, 'text-anchor': 'middle',
          x: d.mx + BW / 2, y: TOP_Y - 14, opacity: '0'
        });
        var lab = txt(g, d.label, {
          'font-family': MONO, 'font-size': '13', fill: C.g70, 'text-anchor': 'middle',
          x: (d.bx + d.mx + BW) / 2, y: BASE_Y + 22, opacity: '0'
        });
        F.groups.push({ ghost: ghost, base: base, bar: bar, brk: brk, note: note, lab: lab, d: d });
      }
      return F;
    }

    function render(F, t) {
      var inO = EXPR(prog(t, 0, FADE_IN));
      var outO = 1 - PROD(prog(t, HOLD_END, FADE_OUT));
      setA(F.root, 'opacity', f3(Math.min(inO, outO)));

      var au = EXPR(prog(t, AXIS, AXIS_D));
      setA(F.axis, 'opacity', f3(au));
      setA(F.legend, 'opacity', f3(EXPR(prog(t, AXIS + 120, 320))));

      for (var i = 0; i < F.groups.length; i++) {
        var Gi = F.groups[i], d = Gi.d;
        var t0 = G0 + i * G_STEP;

        var bu = EXPR(prog(t, BASE_IN + i * BASE_STAG, BASE_D));
        var bh = FULL * bu;
        setA(Gi.base, 'height', f3(bh));
        setA(Gi.base, 'y', f3(BASE_Y - bh));
        setA(Gi.lab, 'opacity', f3(EXPR(prog(t, BASE_IN + i * BASE_STAG, 320))));

        /* the blue bar grows to the baseline, then drops to its share */
        var gu = EXPR(prog(t, t0, GROW_D));
        var du = PROD(prog(t, t0 + DROP_W, DROP_D));
        var frac = 1 - (1 - d.frac) * du;
        var h = FULL * gu * frac;
        setA(Gi.bar, 'height', f3(h));
        setA(Gi.bar, 'y', f3(BASE_Y - h));
        setA(Gi.ghost, 'opacity', f3(Math.min(1, du * 2) * (du > 0 ? 1 : 0)));

        /* bracket over the memory that is gone, then the number */
        var nu = EXPR(prog(t, t0 + DROP_W + DROP_D + NOTE_W, NOTE_D));
        var yTop = TOP_Y, yBot = BASE_Y - FULL * d.frac;
        var bxx = d.mx + BW + 10;
        setA(Gi.brk, 'd', 'M' + (bxx - 5) + ' ' + yTop + ' L' + bxx + ' ' + yTop +
          ' L' + bxx + ' ' + yBot + ' L' + (bxx - 5) + ' ' + yBot);
        setA(Gi.brk, 'opacity', f3(nu));
        setA(Gi.note, 'opacity', f3(nu));
      }
    }

    return { build: build, render: render, cycle: CYCLE, final: FINAL_T, start: FADE_IN };
  })();

  /* =======================================================================
   * lifecycle, shared by the three figures
   * ===================================================================== */
  var SPECS = { mlgru: MG, ternary: TN, memory: MM };

  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  function search() {
    try { return window.location.search || ''; } catch (e) { return ''; }
  }
  /* -1 = animate; otherwise freeze at this time. ?still=1 and reduced motion
   * give the final frame; ?figt=<ms> freezes one moment (local testing). */
  function stillTime(spec) {
    if (mq && mq.matches) return spec.final;
    var q = search();
    if (/(?:^|[?&])still=1(?:&|$)/.test(q)) return spec.final;
    var m = /(?:^|[?&])figt=(\d+)(?:&|$)/.exec(q);
    return m ? Math.min(+m[1], spec.cycle - 1) : -1;
  }
  function now() { return (window.performance && performance.now) ? performance.now() : Date.now(); }

  var instances = [];

  function Fig(host, spec) {
    this.host = host;
    this.spec = spec;
    this.F = spec.build(host);
    this.visible = typeof window.IntersectionObserver !== 'function';
    this.running = false;
    this.raf = 0;
    this.t0 = 0;
    var self = this;
    this.tick = function () {
      if (!self.running) return;
      self.spec.render(self.F, (now() - self.t0) % self.spec.cycle);
      self.raf = window.requestAnimationFrame(self.tick);
    };
    if (!this.visible) {
      this.io = new IntersectionObserver(function (entries) {
        for (var i = 0; i < entries.length; i++) {
          self.visible = entries[i].isIntersecting && entries[i].intersectionRatio >= 0.3;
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
    var st = stillTime(this.spec);
    if (st >= 0) { this.stop(); this.spec.render(this.F, st); return; }
    var want = this.visible && !document.hidden && typeof window.requestAnimationFrame === 'function';
    if (want && !this.running) {
      this.running = true;
      this.t0 = now() - this.spec.start;        /* restart from the beginning */
      this.raf = window.requestAnimationFrame(this.tick);
    } else if (!want) {
      if (this.running) this.stop();
      this.spec.render(this.F, this.spec.start); /* parked on the opening frame */
    }
  };

  function updateAll() {
    for (var i = 0; i < instances.length; i++) instances[i].update();
  }
  function mountAll() {
    injectCSS();
    for (var key in SPECS) {
      if (!Object.prototype.hasOwnProperty.call(SPECS, key)) continue;
      var nodes = document.querySelectorAll('[data-fig="matmul-free-' + key + '"]');
      for (var i = 0; i < nodes.length; i++) {
        var n = nodes[i];
        if (n[FLAG]) continue;
        n[FLAG] = true;
        try { instances.push(new Fig(n, SPECS[key])); } catch (e) { /* never break the page */ }
      }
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
