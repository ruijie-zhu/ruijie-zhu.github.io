/* research/spikegpt/figs.js — animated figures for the SpikeGPT post.
 * Mounts into [data-fig="spikegpt-lif"], [data-fig="spikegpt-stream"], [data-fig="spikegpt-ops"].
 *   lif    : one neuron integrates inputs, fires at the threshold, resets; output row of 0s and 1s.
 *   stream : tokens enter an unrolled recurrent spiking block one at a time; a state arrow carries the past.
 *   ops    : dense values vs sparse spikes each step; operations bars end at the abstract's 20x ratio.
 * Each figure is a pure render(t). ?still=1 or prefers-reduced-motion -> final frame, no loop.
 * ?figt=<ms> freezes every figure at that time in its cycle (for checks). Plain JS, no deps. */
(function () {
  'use strict';
  if (typeof document === 'undefined' || typeof window === 'undefined') return;

  var NS = 'http://www.w3.org/2000/svg';
  var COL = {
    g100: '#161616', g70: '#525252', g50: '#8d8d8d', g30: '#c6c6c6', g20: '#e0e0e0',
    white: '#ffffff', b60: '#0f62fe', b40: '#78a9ff'
  };
  var SANS = "'IBM Plex Sans', 'Helvetica Neue', Arial, sans-serif";
  var MONO = "'IBM Plex Mono', Menlo, Consolas, monospace";

  var search = (window.location && window.location.search) || '';
  var FORCE_STILL = /[?&]still=1(?:&|$)/.test(search);
  var mt = /[?&]figt=(\d+(?:\.\d+)?)/.exec(search);
  var FIGT = mt ? parseFloat(mt[1]) / 1000 : null;

  /* ---- easing ---- */
  function bezier(x1, y1, x2, y2) {
    var cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
    var cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
    function sx(t) { return ((ax * t + bx) * t + cx) * t; }
    function sy(t) { return ((ay * t + by) * t + cy) * t; }
    return function (x) {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      var lo = 0, hi = 1, t = x;
      for (var i = 0; i < 28; i++) {
        var v = sx(t);
        if (Math.abs(v - x) < 1e-5) break;
        if (v < x) lo = t; else hi = t;
        t = (lo + hi) / 2;
      }
      return sy(t);
    };
  }
  var prod = bezier(0.2, 0, 0.38, 0.9);   // Carbon productive
  var expr = bezier(0, 0, 0.3, 1);        // Carbon expressive entrance
  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function f2(v) { return Math.round(v * 100) / 100; }

  function el(tag, attrs, parent) {
    var n = document.createElementNS(NS, tag);
    for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function txt(parent, x, y, s, attrs) {
    var a = { x: x, y: y };
    for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) a[k] = attrs[k];
    var n = el('text', a, parent);
    n.textContent = s;
    return n;
  }
  function op(node, o) { node.setAttribute('opacity', f2(o)); }
  var LABEL = { 'font-family': MONO, 'font-size': 13, fill: COL.g70 };
  function arrowUp(parent, x, tipY, fill) {
    return el('polygon', { points: (x - 4) + ',' + (tipY + 6) + ' ' + (x + 4) + ',' + (tipY + 6) + ' ' + x + ',' + tipY, fill: fill }, parent);
  }
  function arrowRight(parent, tipX, y, fill) {
    return el('polygon', { points: (tipX - 6) + ',' + (y - 4) + ' ' + (tipX - 6) + ',' + (y + 4) + ' ' + tipX + ',' + y, fill: fill }, parent);
  }
  /* deterministic pseudo-random in [0,1) */
  function hash(a, b) {
    var s = Math.sin(a * 12.9898 + b * 78.233 + 0.5) * 43758.5453;
    return s - Math.floor(s);
  }

  /* =====================================================================
   * 1. LIF neuron: integrate, fire, reset
   * ===================================================================== */
  function buildLif(svg, id) {
    var N = 16, X_L = 112, X_R = 464, DX = (X_R - X_L) / N;   // 22 per step
    var IN_Y = 70, IN_S = 56;                                   // input row baseline, bar scale
    var P_TOP = 86, P_BOT = 206, Y0 = 196, VS = 68;             // panel, rest line, V -> y
    var TH = 1, B = 0.8, PEAK = 1.5;                            // threshold, leak per step, spike top
    var DIG_Y = 248;
    var I = [0.30, 0, 0.35, 0.30, 0.45, 0, 0, 0.45, 0.25, 0.55, 0, 0.2, 0.55, 0.5, 0, 0.15];
    var SW0 = 0.5, SW = 5.4, CUR_FADE = 0.3, RST = 8.0, RST_D = 0.4;
    var T = 8.5, STILL = 7.2;

    function vy(v) { return Y0 - v * VS; }
    function ux(u) { return X_L + u * DX; }

    /* simulate: input k arrives at u = k + 0.5; leak between inputs; reset after a spike */
    var pts = [[0, 0]], bits = [], V = 0, up = 0, k, s, u;
    for (k = 0; k < N; k++) {
      var uk = k + 0.5;
      for (s = 1; s <= 4; s++) { u = up + (uk - up) * s / 4; pts.push([u, V * Math.pow(B, u - up)]); }
      var va = V * Math.pow(B, uk - up) + I[k];
      pts.push([uk, va]);
      if (va >= TH) { bits.push(1); pts.push([uk, 0]); V = 0; } else { bits.push(0); V = va; }
      up = uk;
    }
    for (s = 1; s <= 2; s++) { u = up + (N - up) * s / 2; pts.push([u, V * Math.pow(B, u - up)]); }
    function vAt(uu) {
      var v = 0, p = 0;
      for (var j = 0; j < N; j++) {
        var uj = j + 0.5;
        if (uj > uu) break;
        var a = v * Math.pow(B, uj - p) + I[j];
        v = a >= TH ? 0 : a;
        p = uj;
      }
      return v * Math.pow(B, uu - p);
    }
    var firstSpike = bits.indexOf(1);

    /* static */
    txt(svg, 16, 59, 'input', LABEL);
    txt(svg, 16, vy(TH) + 4.5, 'threshold', LABEL);
    txt(svg, 16, 190, 'membrane', LABEL);
    txt(svg, 16, DIG_Y, 'spikes', LABEL);
    el('line', { x1: X_L, x2: X_R, y1: IN_Y + 0.5, y2: IN_Y + 0.5, stroke: COL.g30, 'stroke-width': 1 }, svg);
    el('rect', { x: X_L, y: P_TOP, width: X_R - X_L, height: P_BOT - P_TOP, fill: COL.white }, svg);
    el('line', { x1: X_L, x2: X_R, y1: vy(TH), y2: vy(TH), stroke: COL.g50, 'stroke-width': 1, 'stroke-dasharray': '4 3' }, svg);

    /* dynamic */
    var g = el('g', {}, svg);
    var defs = el('defs', {}, svg);
    var cp = el('clipPath', { id: id + 'clip' }, defs);
    var clipRect = el('rect', { x: X_L - 1, y: P_TOP - 12, width: 0, height: P_BOT - P_TOP + 14 }, cp);
    var cursor = el('line', { x1: X_L, x2: X_L, y1: P_TOP, y2: P_BOT, stroke: COL.g30, 'stroke-width': 1, opacity: 0 }, g);

    var d = '';
    for (k = 0; k < pts.length; k++) d += (k ? 'L' : 'M') + f2(ux(pts[k][0])) + ',' + f2(vy(pts[k][1]));
    el('path', {
      d: d, fill: 'none', stroke: COL.g100, 'stroke-width': 1.5, 'stroke-linejoin': 'round',
      'clip-path': 'url(#' + id + 'clip)'
    }, g);

    var bars = [], digits = [], spk = [], rings = [];
    for (k = 0; k < N; k++) {
      var x = ux(k + 0.5);
      bars.push(I[k] > 0 ? el('rect', { x: f2(x - 2), y: IN_Y, width: 4, height: 0, fill: COL.g70 }, g) : null);
      digits.push(txt(g, f2(x), DIG_Y, String(bits[k]), {
        'text-anchor': 'middle', 'font-family': MONO, 'font-size': 14,
        fill: bits[k] ? COL.b60 : COL.g50, opacity: 0
      }));
      if (bits[k]) {
        spk[k] = el('line', { x1: f2(x), x2: f2(x), y1: vy(TH), y2: vy(TH), stroke: COL.b60, 'stroke-width': 2, opacity: 0 }, g);
        rings[k] = el('circle', { cx: f2(x), cy: vy(TH), r: 3, fill: 'none', stroke: COL.b40, 'stroke-width': 1.5, opacity: 0 }, g);
      }
    }
    var head = el('circle', { cx: X_L, cy: Y0, r: 3, fill: COL.g100, opacity: 0 }, g);
    var fx = ux(firstSpike + 0.5) + 7;
    var lFire = txt(g, f2(fx), vy(PEAK) + 10, 'fire', { 'font-family': MONO, 'font-size': 13, fill: COL.b60, opacity: 0 });
    var lReset = txt(g, f2(fx), Y0 - 8, 'reset', { 'font-family': MONO, 'font-size': 13, fill: COL.g70, opacity: 0 });

    function render(t) {
      op(g, t < RST ? 1 : 1 - prod(clamp((t - RST) / RST_D)));
      var uu = N * clamp((t - SW0) / SW);
      var cx = ux(uu);
      clipRect.setAttribute('width', f2(uu > 0 ? cx - X_L + 1.5 : 0));
      var co = t < SW0 ? 0 : t < SW0 + SW ? 1 : 1 - prod(clamp((t - SW0 - SW) / CUR_FADE));
      cursor.setAttribute('x1', f2(cx));
      cursor.setAttribute('x2', f2(cx));
      op(cursor, co);
      head.setAttribute('cx', f2(cx));
      head.setAttribute('cy', f2(vy(vAt(uu))));
      op(head, co);
      for (var j = 0; j < N; j++) {
        var dj = t - (SW0 + SW * (j + 0.5) / N);
        if (bars[j]) {
          var h = I[j] * IN_S * expr(clamp(dj / 0.15));
          bars[j].setAttribute('y', f2(IN_Y - h));
          bars[j].setAttribute('height', f2(h));
        }
        var e = expr(clamp(dj / 0.22));
        op(digits[j], e);
        digits[j].setAttribute('transform', 'translate(0 ' + f2(6 * (1 - e)) + ')');
        if (spk[j]) {
          op(spk[j], dj >= 0 ? 1 : 0);
          spk[j].setAttribute('y2', f2(vy(TH) - (vy(TH) - vy(PEAK)) * expr(clamp(dj / 0.15))));
          if (dj >= 0 && dj < 0.5) {
            rings[j].setAttribute('r', f2(3 + 12 * expr(dj / 0.5)));
            op(rings[j], 0.9 * (1 - dj / 0.5));
          } else {
            op(rings[j], 0);
          }
        }
        if (j === firstSpike) {
          var le = expr(clamp((dj - 0.1) / 0.3));
          op(lFire, le);
          op(lReset, le);
        }
      }
    }
    return { T: T, STILL: STILL, render: render };
  }

  /* =====================================================================
   * 2. Token stream through a recurrent spiking block (unrolled in time)
   * ===================================================================== */
  function buildStream(svg) {
    var N = 5, X_L = 88, X_R = 464, P = (X_R - X_L) / N;
    var OUT_Y = 50, OA_TIP = 62, B_TOP = 100, B_BOT = 176, BW = 22, CY = 138;
    var IA_BOT = 210, IA_TIP = B_BOT + 3, IN_Y = 228, NOTE_Y = 272;
    var INW = ['a', 'model', 'that', 'speaks', 'in'];
    var OUTW = ['model', 'that', 'speaks', 'in', 'spikes'];
    var LIT = [[1, 5, 12], [0, 7, 11, 14], [4, 8, 13], [2, 6, 10], [3, 9, 14]];
    var START = 0.4, STEP = 1.1, RST = 7.9, RST_D = 0.4;
    var T = 8.4, STILL = 7.0;
    function cx(i) { return X_L + P * (i + 0.5); }

    /* static */
    txt(svg, 16, OUT_Y, 'next', LABEL);
    txt(svg, 16, CY + 4.5, 'state', LABEL);
    txt(svg, 16, IN_Y, 'input', LABEL);
    var i, j;
    /* state arrows: in from the gutter, between blocks, out to the right edge */
    el('line', { x1: 62, x2: cx(0) - BW - 6, y1: CY, y2: CY, stroke: COL.g50, 'stroke-width': 1 }, svg);
    arrowRight(svg, cx(0) - BW - 1, CY, COL.g50);
    for (i = 0; i < N; i++) {
      var x0 = cx(i) + BW, x1 = i < N - 1 ? cx(i + 1) - BW - 1 : X_R;
      el('line', { x1: x0, x2: x1 - 5, y1: CY, y2: CY, stroke: COL.g50, 'stroke-width': 1 }, svg);
      arrowRight(svg, x1, CY, COL.g50);
    }

    var base = el('g', {}, svg);   // static blocks + neurons, under the animated layer
    var g = el('g', {}, svg);
    var hl = [], lit = [], inW = [], outW = [], ia = [], iah = [], oa = [], oah = [], pulses = [];
    for (i = 0; i < N; i++) {
      var x = cx(i);
      el('rect', { x: f2(x - BW), y: B_TOP, width: 2 * BW, height: B_BOT - B_TOP, fill: COL.white, stroke: COL.g50, 'stroke-width': 1 }, base);
      var row = [];
      for (j = 0; j < 15; j++) {
        var nx = x + ((j % 3) - 1) * 12, ny = 110 + Math.floor(j / 3) * 14;
        el('circle', { cx: f2(nx), cy: ny, r: 4.5, fill: COL.white, stroke: COL.g30, 'stroke-width': 1 }, base);
        if (LIT[i].indexOf(j) >= 0) row.push(el('circle', { cx: f2(nx), cy: ny, r: 4.5, fill: COL.b60, opacity: 0 }, g));
      }
      lit.push(row);
      hl.push(el('rect', { x: f2(x - BW), y: B_TOP, width: 2 * BW, height: B_BOT - B_TOP, fill: 'none', stroke: COL.b60, 'stroke-width': 1.5, opacity: 0 }, g));
      ia.push(el('line', { x1: f2(x), x2: f2(x), y1: IA_BOT, y2: IA_BOT, stroke: COL.g70, 'stroke-width': 1, opacity: 0 }, g));
      iah.push(arrowUp(g, f2(x), IA_TIP, COL.g70));
      oa.push(el('line', { x1: f2(x), x2: f2(x), y1: B_TOP - 4, y2: B_TOP - 4, stroke: COL.g70, 'stroke-width': 1, opacity: 0 }, g));
      oah.push(arrowUp(g, f2(x), OA_TIP, COL.g70));
      inW.push(txt(g, f2(x), IN_Y, INW[i], { 'text-anchor': 'middle', 'font-family': SANS, 'font-size': 15, fill: COL.g100, opacity: 0 }));
      outW.push(txt(g, f2(x), OUT_Y, OUTW[i], { 'text-anchor': 'middle', 'font-family': SANS, 'font-size': 15, fill: COL.g100, opacity: 0 }));
      pulses.push(el('circle', { cx: f2(x + BW), cy: CY, r: 3, fill: COL.b60, opacity: 0 }, g));
    }

    /* counters: linear updates vs causal attention pairs */
    var upT = txt(svg, 16, NOTE_Y, 'state updates ', LABEL);
    var upN = el('tspan', { fill: COL.g100 }, upT);
    var prT = txt(svg, X_R, NOTE_Y, 'attention pairs ', { 'font-family': MONO, 'font-size': 13, fill: COL.g70, 'text-anchor': 'end' });
    var prN = el('tspan', { fill: COL.g100 }, prT);
    var lastDone = -1;

    function render(t) {
      var fade = t < RST ? 1 : 1 - prod(clamp((t - RST) / RST_D));
      op(g, fade);
      var done = 0;
      for (var k = 0; k < N; k++) {
        var d = t - (START + k * STEP);
        var e = expr(clamp(d / 0.3));
        op(inW[k], e);
        inW[k].setAttribute('transform', 'translate(0 ' + f2(6 * (1 - e)) + ')');

        var a = prod(clamp((d - 0.15) / 0.25));
        ia[k].setAttribute('y2', f2(IA_BOT - (IA_BOT - IA_TIP - 5) * a));
        op(ia[k], d >= 0.15 ? 1 : 0);
        op(iah[k], a >= 0.98 ? 1 : 0);

        var l = expr(clamp((d - 0.4) / 0.15));
        for (var m = 0; m < lit[k].length; m++) op(lit[k][m], l);
        op(hl[k], clamp((d - 0.35) / 0.15) * (1 - clamp((d - 1.0) / 0.2)));

        var b = prod(clamp((d - 0.6) / 0.2));
        oa[k].setAttribute('y2', f2(B_TOP - 4 - (B_TOP - 4 - OA_TIP - 5) * b));
        op(oa[k], d >= 0.6 ? 1 : 0);
        op(oah[k], b >= 0.98 ? 1 : 0);

        var eo = expr(clamp((d - 0.72) / 0.3));
        op(outW[k], eo);
        outW[k].setAttribute('transform', 'translate(0 ' + f2(5 * (1 - eo)) + ')');

        var q = (d - 0.8) / 0.32;
        if (q >= 0 && q < 1) {
          var px0 = cx(k) + BW, px1 = k < N - 1 ? cx(k + 1) - BW - 4 : X_R - 4;
          pulses[k].setAttribute('cx', f2(px0 + (px1 - px0) * prod(q)));
          op(pulses[k], 1);
        } else {
          op(pulses[k], 0);
        }
        if (d >= 0.45) done = k + 1;
      }
      if (t >= RST + RST_D * 0.5) done = 0;
      if (done !== lastDone) {
        lastDone = done;
        upN.textContent = String(done);
        prN.textContent = String(done * (done + 1) / 2);
      }
    }
    return { T: T, STILL: STILL, render: render };
  }

  /* =====================================================================
   * 3. Dense values vs sparse spikes, and the operations they cost
   * ===================================================================== */
  function buildOps(svg) {
    var COLS = 6, ROWS = 5, PITCH = 28, R = 9, LCX = 128, RCX = 352, ROW0 = 86;
    var LX = LCX - 2.5 * PITCH - R, RX = RCX - 2.5 * PITCH - R;   // panel left edges (49, 273)
    var W = 2.5 * PITCH * 2 + 2 * R;                               // 158
    var TRACK_Y = 246, TRACK_H = 10, RATIO = 20;
    var STEPS = 10, START = 0.4, STEP = 0.5, END = START + STEPS * STEP;
    var RST = 7.8, RST_D = 0.4, T = 8.3, STILL = 7.0;
    var SHADES = [COL.g30, COL.g50, COL.g70];
    var NC = COLS * ROWS;

    /* per-step patterns */
    var shade = [], spikes = [], k, i;
    for (k = 0; k < STEPS; k++) {
      var row = [];
      for (i = 0; i < NC; i++) row.push(SHADES[Math.floor(hash(k + 1, i + 1) * SHADES.length)]);
      shade.push(row);
      var set = [], n = 0;
      while (set.length < 3 && n < 50) {
        var c = Math.floor(hash(k + 17, n + 3) * NC);
        if (set.indexOf(c) < 0) set.push(c);
        n++;
      }
      spikes.push(set);
    }

    txt(svg, LX, 56, 'dense', { 'font-family': SANS, 'font-size': 15, fill: COL.g100 });
    txt(svg, RX, 56, 'spiking', { 'font-family': SANS, 'font-size': 15, fill: COL.g100 });
    txt(svg, LX, TRACK_Y - 8, 'operations', LABEL);
    txt(svg, RX, TRACK_Y - 8, 'operations', LABEL);
    el('rect', { x: LX, y: TRACK_Y, width: W, height: TRACK_H, fill: COL.g20 }, svg);
    el('rect', { x: RX, y: TRACK_Y, width: W, height: TRACK_H, fill: COL.g20 }, svg);

    var base = el('g', {}, svg);   // empty units, under the animated layer
    var g = el('g', {}, svg);
    var dense = [], spk = [];
    for (i = 0; i < NC; i++) {
      var ox = ((i % COLS) - 2.5) * PITCH, oy = ROW0 + Math.floor(i / COLS) * PITCH;
      el('circle', { cx: LCX + ox, cy: oy, r: R, fill: COL.white, stroke: COL.g30, 'stroke-width': 1 }, base);
      el('circle', { cx: RCX + ox, cy: oy, r: R, fill: COL.white, stroke: COL.g30, 'stroke-width': 1 }, base);
      dense.push(el('circle', { cx: LCX + ox, cy: oy, r: R, fill: COL.g50, opacity: 0 }, g));
      spk.push(el('circle', { cx: RCX + ox, cy: oy, r: R, fill: COL.b60, opacity: 0 }, g));
    }
    var barD = el('rect', { x: LX, y: TRACK_Y, width: 0, height: TRACK_H, fill: COL.g70 }, g);
    var barS = el('rect', { x: RX, y: TRACK_Y, width: 0, height: TRACK_H, fill: COL.b60 }, g);
    var lab = txt(g, RX, TRACK_Y + TRACK_H + 18, '20× fewer', {   // under the short bar, off the track
      'font-family': MONO, 'font-size': 13, fill: COL.b60, opacity: 0
    });
    var lastStep = -2;

    function render(t) {
      op(g, t < RST ? 1 : 1 - prod(clamp((t - RST) / RST_D)));
      var s = t < START ? -1 : Math.min(STEPS - 1, Math.floor((t - START) / STEP));
      var ds = s < 0 ? 0 : t - (START + s * STEP);
      if (s !== lastStep) {
        lastStep = s;
        for (var j = 0; j < NC; j++) {
          if (s < 0) { op(dense[j], 0); op(spk[j], 0); continue; }
          dense[j].setAttribute('fill', shade[s][j]);
          op(dense[j], 1);
          if (spikes[s].indexOf(j) < 0) op(spk[j], 0);
        }
      }
      if (s >= 0) {
        var e = expr(clamp(ds / 0.12));
        for (var m = 0; m < spikes[s].length; m++) op(spk[spikes[s][m]], e);
      }
      var p = t >= END ? 1 : s < 0 ? 0 : (s + prod(clamp(ds / 0.25))) / STEPS;
      barD.setAttribute('width', f2(W * p));
      barS.setAttribute('width', f2(W / RATIO * p));
      op(lab, expr(clamp((t - END) / 0.4)));
    }
    return { T: T, STILL: STILL, render: render };
  }

  /* =====================================================================
   * mounting + lifecycle (own IntersectionObserver per figure)
   * ===================================================================== */
  var FIGS = { lif: buildLif, stream: buildStream, ops: buildOps };
  var uid = 0;

  function injectCSS() {
    if (document.getElementById('post-spikegpt-figs-css')) return;
    var st = document.createElement('style');
    st.id = 'post-spikegpt-figs-css';
    var sel = '[data-fig="spikegpt-lif"],[data-fig="spikegpt-stream"],[data-fig="spikegpt-ops"]';
    st.textContent = sel.split(',').map(function (s) { return s + '>svg'; }).join(',') + '{display:block;overflow:hidden}' +
      sel.split(',').map(function (s) { return s + ' text'; }).join(',') + '{font-kerning:normal;-webkit-user-select:none;user-select:none}';
    (document.head || document.documentElement).appendChild(st);
  }

  function run(host, fig) {
    var T = fig.T;
    if (FIGT !== null) { fig.render(FIGT % T); return; }

    var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    function reduced() { return FORCE_STILL || !!(mq && mq.matches); }

    var visible = typeof IntersectionObserver === 'undefined';
    var running = false, raf = 0, t0 = 0;

    function frame(now) {
      if (!running) return;
      fig.render(((now - t0) / 1000) % T);
      raf = requestAnimationFrame(frame);
    }
    function start() {
      running = true;
      t0 = performance.now();
      fig.render(0);
      raf = requestAnimationFrame(frame);
    }
    function stop() {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    }
    function sync() {
      if (reduced()) {
        if (running) stop();
        fig.render(fig.STILL);
        return;
      }
      var should = visible && !document.hidden;
      if (should && !running) start();
      else if (!should && running) { stop(); fig.render(0); }
    }

    fig.render(reduced() ? fig.STILL : 0);
    if (!visible) {
      var io = new IntersectionObserver(function (entries) {
        for (var j = 0; j < entries.length; j++) {
          visible = entries[j].isIntersecting && entries[j].intersectionRatio >= 0.29;
        }
        sync();
      }, { threshold: [0, 0.3, 0.6, 1] });
      io.observe(host);
    }
    document.addEventListener('visibilitychange', sync);
    if (mq) {
      if (mq.addEventListener) mq.addEventListener('change', sync);
      else if (mq.addListener) mq.addListener(sync);
    }
    sync();
  }

  function mount(host, name) {
    if (!host || host.__spikegptPostFig || host.querySelector('svg[data-post-fig]')) return;
    host.__spikegptPostFig = true;
    var id = 'psg' + (++uid) + Math.random().toString(36).slice(2, 7);
    var svg = el('svg', {
      viewBox: '0 0 480 300', width: '100%', height: '100%',
      preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': 'true', focusable: 'false',
      'data-post-fig': 'spikegpt-' + name
    });
    var fig = FIGS[name](svg, id);
    host.appendChild(svg);
    run(host, fig);
  }

  function init() {
    injectCSS();
    Object.keys(FIGS).forEach(function (name) {
      var hosts = document.querySelectorAll('[data-fig="spikegpt-' + name + '"]');
      for (var i = 0; i < hosts.length; i++) {
        try { mount(hosts[i], name); } catch (e) { if (window.console) console.error('[spikegpt figs]', name, e); }
      }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
