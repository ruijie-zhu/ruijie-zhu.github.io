/* fig-spikegpt.js — SpikeGPT: from a brain neuron to words, in three acts.
 *  1. A biological neuron: input pulses run along the dendrites, the soma
 *     brightens and fires one blue spike down the axon to its terminals.
 *  2. Abstraction: the soma shrinks into a LIF node, the dendrites straighten
 *     into inputs, and V(t) integrates, leaks, crosses the dashed threshold,
 *     spikes and resets.
 *  3. The LIF node fans out into a row of five that fire in turn; each spike
 *     lands a word: "neurons that speak in spikes". Hold ~2 s, quick reset.
 * Final frame (?still=1, reduced motion): act 3 + a neuron -> LIF breadcrumb.
 * ?figt=<ms> freezes one moment of the cycle (local testing only).
 * Plain JS, no deps. Mounts on every [data-fig="spikegpt"]. */
(function () {
  'use strict';
  if (typeof document === 'undefined') return;

  var NAME = 'spikegpt';
  var SEL = '[data-fig="' + NAME + '"]';
  var NS = 'http://www.w3.org/2000/svg';

  var COL = {
    g100: '#161616', g70: '#525252', g50: '#8d8d8d', g30: '#c6c6c6',
    white: '#ffffff', b60: '#0f62fe', b40: '#78a9ff', b20: '#d0e2ff'
  };
  var SANS = "'IBM Plex Sans', 'Helvetica Neue', Arial, sans-serif";
  var MONO = "'IBM Plex Mono', Menlo, Consolas, monospace";

  var WORDS = ['neurons', 'that', 'speak', 'in', 'spikes'];
  var N = WORDS.length;

  /* ---- geometry (viewBox 480 x 300) ---- */
  /* One shared node: act-1 soma -> act-2 LIF node -> act-3 neuron 0. */
  var SX = 110, CY = 150;            // soma / LIF node centre (acts 1-2); row y (act 3)
  var R_SOMA = 24, R = 16;           // soma radius -> LIF node radius

  /* Act 1. Three input dendrites (tip, branch, soma edge) straighten into
   * three LIF input lines (start, middle, node edge). */
  var DEND = [
    { bio: [[30, 106], [66, 116], [90.34, 136.23]], lif: [[36, 114], [65.8, 128.5], [95.61, 143]] },
    { bio: [[24, 148], [58, 151], [86, 150]],       lif: [[30, 150], [62, 150], [94, 150]] },
    { bio: [[30, 196], [68, 186], [90.34, 163.77]], lif: [[36, 186], [65.8, 171.5], [95.61, 157]] }
  ];
  var TWIGS = [                      // side branches only the biological drawing has
    [[66, 116], [50, 88]], [[44.4, 110], [36, 96]],
    [[58, 151], [36, 170]], [[38, 149.2], [30, 132]],
    [[68, 186], [54, 214]], [[44, 192.3], [38, 208]]
  ];
  var AX_X0 = SX + R_SOMA, AX_X1 = 392;            // axon
  var MYELIN = [144, 192, 240, 288, 336], MY_W = 40, MY_H = 8;
  var KNOBS = [[426, 128], [434, 150], [426, 172]];  // axon terminals

  /* Act 2. V(t) plot right of the node; its threshold sits at the act-3 row's
   * threshold height, so the dashed line carries over into act 3. */
  var PX0 = 150, PX1 = 448;
  var PY_REST = 210, PY_TH = 142, PY_TOP = 100;
  function px(u) { return PX0 + u * (PX1 - PX0); }
  function py(v) { return PY_REST - v * (PY_REST - PY_TH); }

  /* Act 3. A row of five LIF nodes. */
  var X_L = 40, X_R = 440;
  var PITCH = (X_R - X_L) / N;       // 80
  function colX(i) { return X_L + PITCH * (i + 0.5); }
  var TH = 0.75;                     // threshold (fraction of node height); CY+R-TH*2R = 142
  var TH3_X0 = 44, TH3_X1 = 436;
  var TICK_Y0 = 104, TICK_Y1 = 124;  // spike tick above each node
  var AX_Y0 = CY + R + 4, AX_Y1 = 212;
  var WORD_Y = 242, SLOT_Y = 252;
  var SLOT_HALF = PITCH / 2 - 4;

  /* ---- timeline (seconds) ---- */
  var T = 12.0;                      // one cycle
  var START_T = 0.4;                 // a (re)started cycle opens with the neuron drawn
  /* act 1 */
  var IN1 = [0.35, 0.6, 0.85], IN1_D = 0.5;  // input pulses along the dendrites
  var F1 = 1.5, AX_D = 0.6, TERM_D = 0.18;   // soma fires; spike runs the axon
  /* morph 1 -> 2 */
  var M1 = 2.7, M1S = 2.85, M1D = 0.6;       // details fade; straighten + shrink
  /* act 2 */
  var TR_S = 3.6, TR_D = 2.5, IN2_D = 0.3;   // V(t) draws left to right
  /* morph 2 -> 3 */
  var M2 = 6.55, M2S = 6.65, M2D = 0.6;      // plot fades; node fans out into a row
  /* act 3 */
  var F3 = 7.5, GAP = 0.4;           // node i fires at F3 + i * GAP
  var CHARGE = 0.4;                  // integration window before each spike
  var FLASH_HOLD = 0.12, FLASH_FADE = 0.28, RECOVER = 0.5;
  var RING = 0.45, TICK_IN = 0.15, PULSE = 0.28, TRACE_FADE = 0.35;
  var WORD_DELAY = 0.15, WORD_DUR = 0.4;
  var CALM0 = 9.7, CALM1 = 10.2;     // flicker calms down during the hold
  var RESET0 = 11.6, RESET_DUR = 0.35;
  var STILL_T = 11.0;                // final (held) frame
  var REST = 0.2;                    // resting potential (fraction)

  /* LIF input events for act 2 (u = fraction of the plot's time axis). */
  var EV_U = [0.06, 0.36, 0.45, 0.54, 0.78];
  var EV_W = [0.55, 0.55, 0.45, 0.55, 0.45];
  var EV_LINE = [0, 1, 2, 0, 1];     // which input line carries each event
  var TAU2 = 0.18;                   // leak time constant (u units)

  /* ---- easing ---- */
  function bezier(x1, y1, x2, y2) {
    var cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
    var cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
    function sx(t) { return ((ax * t + bx) * t + cx) * t; }
    function sy(t) { return ((ay * t + by) * t + cy) * t; }
    function dx(t) { return (3 * ax * t + 2 * bx) * t + cx; }
    return function (x) {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      var t = x, i, d;
      for (i = 0; i < 8; i++) {
        var e = sx(t) - x;
        if (Math.abs(e) < 1e-5) return sy(t);
        d = dx(t);
        if (Math.abs(d) < 1e-6) break;
        t -= e / d;
      }
      var lo = 0, hi = 1;
      t = x;
      for (i = 0; i < 24; i++) {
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

  /* smooth, deterministic sub-threshold flicker per neuron */
  var PH = [[0.11, 0.53, 0.29], [0.67, 0.21, 0.83], [0.37, 0.91, 0.05],
            [0.83, 0.44, 0.62], [0.25, 0.72, 0.48]];
  var TAU = Math.PI * 2;
  function noise(i, s) {
    var p = PH[i];
    return 0.055 * Math.sin(TAU * (0.7 * s + p[0])) +
           0.035 * Math.sin(TAU * (1.9 * s + p[1])) +
           0.02 * Math.sin(TAU * (3.7 * s + p[2]));
  }
  function amp(t) {
    if (t < CALM0) return 1;
    if (t < CALM1) return 1 - 0.55 * prod((t - CALM0) / (CALM1 - CALM0));
    if (t < RESET0) return 0.45;
    return 0.45 + 0.55 * prod(clamp((t - RESET0) / (T - RESET0)));
  }

  function f2(v) { return Math.round(v * 100) / 100; }
  function lerp(a, b, m) { return a + (b - a) * m; }
  function seg(t, a, d) { return clamp((t - a) / d); }
  function fin(t, a, d) { return expr(seg(t, a, d)); }        // fade in
  function fout(t, a, d) { return 1 - prod(seg(t, a, d)); }   // fade out
  function rgb(c) { return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]; }
  function mix(c1, c2, m) {
    var a = rgb(c1), b = rgb(c2);
    return 'rgb(' + Math.round(lerp(a[0], b[0], m)) + ',' + Math.round(lerp(a[1], b[1], m)) + ',' +
      Math.round(lerp(a[2], b[2], m)) + ')';
  }
  /* flash opacity d seconds after a spike */
  function flashAt(d) {
    if (d < 0) return 0;
    return d < FLASH_HOLD ? 1 : 1 - prod(clamp((d - FLASH_HOLD) / FLASH_FADE));
  }

  /* dendrite k at morph m (0 = biological, 1 = LIF input line) */
  function ptsAt(k, m) {
    var D = DEND[k], out = [];
    for (var j = 0; j < 3; j++) out.push([lerp(D.bio[j][0], D.lif[j][0], m), lerp(D.bio[j][1], D.lif[j][1], m)]);
    return out;
  }
  function pathOf(P) {
    return 'M' + f2(P[0][0]) + ' ' + f2(P[0][1]) + 'L' + f2(P[1][0]) + ' ' + f2(P[1][1]) +
      'L' + f2(P[2][0]) + ' ' + f2(P[2][1]);
  }
  function along(P, q) {                       // point at arc-length fraction q
    var l1 = Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]);
    var l2 = Math.hypot(P[2][0] - P[1][0], P[2][1] - P[1][1]);
    var s = q * (l1 + l2), a;
    if (s <= l1) { a = l1 ? s / l1 : 0; return [lerp(P[0][0], P[1][0], a), lerp(P[0][1], P[1][1], a)]; }
    a = l2 ? (s - l1) / l2 : 0;
    return [lerp(P[1][0], P[2][0], a), lerp(P[1][1], P[2][1], a)];
  }

  /* Act-2 LIF trace, precomputed as (u, V) points: exponential leak between
   * inputs, an instant jump per input, threshold (V = 1) -> spike -> reset 0. */
  var TRACE = [], SPIKE_U = 0.54;
  (function () {
    var V = 0, up = 0, e, u;
    function decayTo(u1) {
      for (u = up + 0.01; u < u1 - 1e-6; u += 0.01) TRACE.push([u, V * Math.exp(-(u - up) / TAU2)]);
      V *= Math.exp(-(u1 - up) / TAU2);
      up = u1;
      TRACE.push([u1, V]);
    }
    TRACE.push([0, 0]);
    for (e = 0; e < EV_U.length; e++) {
      decayTo(EV_U[e]);
      V += EV_W[e];
      if (V >= 1) { TRACE.push([EV_U[e], 1]); TRACE.push([EV_U[e], 0]); V = 0; SPIKE_U = EV_U[e]; }
      else TRACE.push([EV_U[e], V]);
    }
    decayTo(1);
  })();
  /* path of the trace drawn up to uNow, and V at uNow */
  function traceUpTo(uNow) {
    var d = '', last = null, v = 0;
    for (var j = 0; j < TRACE.length; j++) {
      var p = TRACE[j];
      if (p[0] > uNow) {
        if (last) {
          v = last[1] * Math.exp(-(uNow - last[0]) / TAU2);
          d += 'L' + f2(px(uNow)) + ' ' + f2(py(v));
        }
        return { d: d, v: v };
      }
      d += (d ? 'L' : 'M') + f2(px(p[0])) + ' ' + f2(py(p[1]));
      last = p;
      v = p[1];
    }
    return { d: d, v: v };
  }

  function el(tag, attrs, parent) {
    var n = document.createElementNS(NS, tag);
    for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }

  function injectCSS() {
    if (document.getElementById('fig-' + NAME + '-css')) return;
    var st = document.createElement('style');
    st.id = 'fig-' + NAME + '-css';
    st.textContent = SEL + ' > svg{display:block;overflow:hidden}' +
      SEL + ' text{font-kerning:normal;-webkit-user-select:none;user-select:none}';
    (document.head || document.documentElement).appendChild(st);
  }

  var uid = 0;

  function mount(host) {
    if (!host || host.__figSpikegpt || host.querySelector('svg[data-fig-svg="' + NAME + '"]')) return;
    host.__figSpikegpt = true;
    var id = 'fsg' + (++uid) + Math.random().toString(36).slice(2, 7);

    var svg = el('svg', {
      viewBox: '0 0 480 300', width: '100%', height: '100%',
      preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': 'true', focusable: 'false',
      'data-fig-svg': NAME
    });
    var defs = el('defs', {}, svg);
    var root = el('g', {}, svg);
    var i, j, x;
    function label(str, lx, ly, anchor, fill, parent) {
      var n = el('text', {
        x: lx, y: ly, 'text-anchor': anchor, 'font-family': MONO, 'font-size': 13,
        fill: fill, opacity: 0
      }, parent);
      n.textContent = str;
      return n;
    }
    var thin = { fill: 'none', stroke: COL.g70, 'stroke-width': 1.25, 'stroke-linejoin': 'round' };

    /* breadcrumb, top-left: neuron icon -> LIF icon (deposited as each act ends) */
    var crumb = { fill: 'none', stroke: COL.g50, 'stroke-width': 1.25, 'stroke-linejoin': 'round', opacity: 0 };
    var bcN = el('g', crumb, root);
    el('path', { d: 'M37 32.5L27 25L19 24M27 25L24 18M36 36L19 36M37 39.5L27 47L19 48M27 47L24 54' +
      'M48 36L70 36L78 28M70 36L78 44' }, bcN);
    el('circle', { cx: 42, cy: 36, r: 6, fill: COL.white }, bcN);
    el('circle', { cx: 79.5, cy: 26.5, r: 2.2, fill: COL.white }, bcN);    // terminal knobs
    el('circle', { cx: 79.5, cy: 45.5, r: 2.2, fill: COL.white }, bcN);
    var bcL = el('g', crumb, root);
    el('path', { d: 'M90 36L104 36M100 32L104 36L100 40' }, bcL);
    el('circle', { cx: 118, cy: 36, r: 6, fill: COL.white }, bcL);
    el('path', { d: 'M130 46L134 46L134 38L139 42L139 34L143 37L143 28L143 46L154 46' }, bcL);
    el('line', { x1: 143, x2: 143, y1: 28, y2: 18, stroke: COL.b60, 'stroke-width': 1.5 }, bcL);

    /* act 1: biological detail (twigs, myelinated axon, terminals) */
    var bio = el('g', { opacity: 0 }, root);
    for (i = 0; i < TWIGS.length; i++) {
      el('line', Object.assign({}, thin, { x1: TWIGS[i][0][0], y1: TWIGS[i][0][1], x2: TWIGS[i][1][0], y2: TWIGS[i][1][1] }), bio);
    }
    el('line', Object.assign({}, thin, { x1: AX_X0, x2: AX_X1, y1: CY, y2: CY }), bio);
    for (i = 0; i < KNOBS.length; i++) {
      el('line', Object.assign({}, thin, { x1: AX_X1, y1: CY, x2: KNOBS[i][0], y2: KNOBS[i][1] }), bio);
    }
    for (i = 0; i < MYELIN.length; i++) {
      el('rect', { x: MYELIN[i], y: CY - MY_H / 2, width: MY_W, height: MY_H, fill: COL.white, stroke: COL.g70, 'stroke-width': 1 }, bio);
    }
    var axLit = el('line', { x1: AX_X0, x2: AX_X0, y1: CY, y2: CY, stroke: COL.b60, 'stroke-width': 1.5, opacity: 0 }, bio);
    var axPulse = el('circle', { cx: AX_X0, cy: CY, r: 4.5, fill: COL.b60, opacity: 0 }, bio);
    var knobFlash = [], termPulse = [];
    for (i = 0; i < KNOBS.length; i++) {
      el('circle', { cx: KNOBS[i][0], cy: KNOBS[i][1], r: 3.5, fill: COL.white, stroke: COL.g70, 'stroke-width': 1 }, bio);
      knobFlash.push(el('circle', { cx: KNOBS[i][0], cy: KNOBS[i][1], r: 3.5, fill: COL.b60, opacity: 0 }, bio));
      termPulse.push(el('circle', { cx: AX_X1, cy: CY, r: 2.5, fill: COL.b60, opacity: 0 }, bio));
    }

    /* dendrites -> LIF input lines (morph), with their input pulses */
    var dends = [], inDots = [];
    for (i = 0; i < 3; i++) dends.push(el('path', Object.assign({}, thin, { d: pathOf(DEND[i].bio), opacity: 0 }), root));
    for (i = 0; i < 3; i++) inDots.push(el('circle', { cx: 0, cy: 0, r: 3.5, fill: COL.b40, opacity: 0 }, root));

    /* act 2: V(t) plot */
    var plot = el('g', {}, root);
    var axes = el('path', {
      d: 'M' + PX0 + ' ' + (PY_TOP - 4) + 'V' + PY_REST + 'H' + PX1,
      fill: 'none', stroke: COL.g30, 'stroke-width': 1, opacity: 0
    }, plot);
    var trace = el('path', { d: 'M' + PX0 + ' ' + PY_REST, fill: 'none', stroke: COL.g100, 'stroke-width': 1.5, 'stroke-linejoin': 'round', opacity: 0 }, plot);
    var sx2 = f2(px(SPIKE_U));
    var tick2 = el('line', { x1: sx2, x2: sx2, y1: PY_TH, y2: PY_TH, stroke: COL.b60, 'stroke-width': 2, opacity: 0 }, plot);
    var labTh = label('threshold', PX1, PY_TH - 6, 'end', COL.g70, plot);
    var labLeak = label('leak', 188, 170, 'start', COL.g70, plot);
    var labReset = label('reset', f2(px(SPIKE_U) + 7), PY_REST - 8, 'start', COL.g70, plot);

    /* act 3: per column axon, spike tick, word slot + word */
    var cols = [];
    for (i = 0; i < N; i++) {
      x = colX(i);
      var g = el('g', { opacity: 0 }, root);
      el('line', { x1: x, x2: x, y1: AX_Y0, y2: AX_Y1, stroke: COL.g30, 'stroke-width': 1 }, g);
      el('line', { x1: f2(x - SLOT_HALF), x2: f2(x + SLOT_HALF), y1: SLOT_Y, y2: SLOT_Y, stroke: COL.g30, 'stroke-width': 1 }, g);
      var c = {
        g: g,
        lit: el('line', { x1: x, x2: x, y1: AX_Y0, y2: AX_Y0, stroke: COL.b60, 'stroke-width': 1.5, opacity: 0 }, g),
        pulse: el('circle', { cx: x, cy: AX_Y0, r: 3, fill: COL.b60, opacity: 0 }, g),
        tick: el('line', { x1: x, x2: x, y1: TICK_Y1, y2: TICK_Y1, stroke: COL.b60, 'stroke-width': 2, opacity: 0 }, g),
        word: el('text', {
          x: f2(x), y: WORD_Y, 'text-anchor': 'middle', 'font-family': SANS, 'font-size': 18,
          fill: COL.g100, opacity: 0
        }, g)
      };
      c.word.textContent = WORDS[i];
      cols.push(c);
    }

    /* nodes: node 0 is the soma / LIF node / first neuron. Back layer (body,
     * glow, clipped membrane fill) | threshold line | front layer (flash, ring, outline). */
    var back = el('g', {}, root);
    var thLine = el('line', {
      x1: PX0, x2: PX0, y1: PY_TH, y2: PY_TH, stroke: COL.g50, 'stroke-width': 1,
      'stroke-dasharray': '4 3', opacity: 0
    }, root);
    var front = el('g', {}, root);
    var nodes = [];
    for (i = 0; i < N; i++) {
      var o = { gb: el('g', { opacity: 0 }, back), gf: el('g', { opacity: 0 }, front) };
      var cid = id + 'c' + i;
      var cp = el('clipPath', { id: cid }, defs);
      o.clip = el('circle', { cx: SX, cy: CY, r: R }, cp);
      o.bg = el('circle', { cx: SX, cy: CY, r: R, fill: COL.white }, o.gb);
      if (i === 0) o.glow = el('circle', { cx: SX, cy: CY, r: R, fill: COL.b20, opacity: 0 }, o.gb);
      o.fill = el('rect', { x: SX - R, y: CY + R, width: 2 * R, height: 0, fill: COL.b20, 'clip-path': 'url(#' + cid + ')' }, o.gb);
      if (i === 0) o.nuc = el('circle', { cx: SX, cy: CY, r: 7, fill: 'none', stroke: COL.g50, 'stroke-width': 1 }, o.gb);
      o.flash = el('circle', { cx: SX, cy: CY, r: R, fill: COL.b60, opacity: 0 }, o.gf);
      o.ring = el('circle', { cx: SX, cy: CY, r: R, fill: 'none', stroke: COL.b40, 'stroke-width': 1.5, opacity: 0 }, o.gf);
      o.outline = el('circle', { cx: SX, cy: CY, r: R, fill: 'none', stroke: COL.g50, 'stroke-width': 1.5 }, o.gf);
      nodes.push(o);
    }

    /* node labels: "neuron" (act 1) hands over to "LIF" (act 2) */
    var labNeuron = label('neuron', SX, CY + R_SOMA + 20, 'middle', COL.g100, root);
    var labLIF = label('LIF', SX, CY + R + 22, 'middle', COL.g100, root);

    host.appendChild(svg);

    /* ---- pure render(t): t = time in cycle, s = absolute time (noise) ---- */
    function set(n, k, v) { n.setAttribute(k, typeof v === 'number' ? f2(v) : v); }

    function render(t, s) {
      var k, e, d;
      set(root, 'opacity', fout(t, RESET0, RESET_DUR));

      var inA = fin(t, 0, 0.4);                    // act 1 draws in
      var m1 = prod(seg(t, M1S, M1D));             // soma -> LIF node
      var m2 = prod(seg(t, M2S, M2D));             // LIF node -> row of five
      var plotO = fout(t, M2, 0.35);               // act-2 material fades out
      var tS2 = TR_S + SPIKE_U * TR_D;             // act-2 spike time

      /* ---- act 1: biological detail, spike down the axon ---- */
      set(bio, 'opacity', inA * fout(t, M1, 0.55));   // overlaps the soma shrinking
      d = t - F1;
      if (d >= 0 && d < AX_D) {
        var ax = AX_X0 + (AX_X1 - AX_X0) * prod(d / AX_D);
        set(axPulse, 'cx', ax); set(axPulse, 'opacity', 1);
        set(axLit, 'x2', ax); set(axLit, 'opacity', 1);
      } else {
        set(axPulse, 'opacity', 0);
        if (d >= AX_D && d < AX_D + TERM_D + TRACE_FADE) {
          set(axLit, 'x2', AX_X1);
          set(axLit, 'opacity', 1 - prod((d - AX_D) / (TERM_D + TRACE_FADE)));
        } else set(axLit, 'opacity', 0);
      }
      var dT = d - AX_D;
      for (k = 0; k < KNOBS.length; k++) {
        if (dT >= 0 && dT < TERM_D) {
          var tq = prod(dT / TERM_D);
          set(termPulse[k], 'cx', lerp(AX_X1, KNOBS[k][0], tq));
          set(termPulse[k], 'cy', lerp(CY, KNOBS[k][1], tq));
          set(termPulse[k], 'opacity', 1);
        } else set(termPulse[k], 'opacity', 0);
        set(knobFlash[k], 'opacity', flashAt(dT - TERM_D));
      }

      /* ---- dendrites straighten into inputs; input pulses ride them ---- */
      var dendO = inA * plotO;
      for (k = 0; k < 3; k++) {
        var P = ptsAt(k, m1);
        set(dends[k], 'd', pathOf(P));
        set(dends[k], 'opacity', dendO);
        var q = -1;
        d = t - IN1[k];
        if (d >= 0 && d < IN1_D) q = d / IN1_D;
        for (e = 0; e < EV_U.length; e++) {
          if (EV_LINE[e] !== k) continue;
          d = t - (TR_S + EV_U[e] * TR_D - IN2_D);
          if (d >= 0 && d < IN2_D) q = d / IN2_D;
        }
        if (q >= 0) {
          var pt = along(P, prod(q));
          set(inDots[k], 'cx', pt[0]); set(inDots[k], 'cy', pt[1]);
          set(inDots[k], 'opacity', dendO);
        } else set(inDots[k], 'opacity', 0);
      }

      /* ---- act 2: V(t) plot ---- */
      set(plot, 'opacity', plotO);
      set(axes, 'opacity', fin(t, M1S + 0.4, 0.35));
      var tr = t >= TR_S ? traceUpTo(clamp((t - TR_S) / TR_D)) : { d: '', v: 0 };
      if (tr.d) { set(trace, 'd', tr.d); set(trace, 'opacity', 1); }
      else set(trace, 'opacity', 0);
      d = t - tS2;
      if (d >= 0) {
        set(tick2, 'y1', PY_TH - (PY_TH - PY_TOP) * expr(clamp(d / TICK_IN)));
        set(tick2, 'opacity', 1);
      } else set(tick2, 'opacity', 0);
      set(labTh, 'opacity', fin(t, M1S + 0.65, 0.3));
      set(labLeak, 'opacity', fin(t, TR_S + 0.22 * TR_D, 0.35));
      set(labReset, 'opacity', fin(t, tS2 + 0.12, 0.35));

      /* threshold: draws in under the plot, then re-spans the act-3 row.
       * dashoffset = x1 keeps the dash pattern still while x1 moves. */
      var thIn = expr(seg(t, M1S + 0.4, 0.45));
      var tx1 = lerp(PX0, TH3_X0, m2);
      set(thLine, 'x1', tx1);
      set(thLine, 'x2', lerp(PX0 + (PX1 - PX0) * thIn, TH3_X1, m2));
      set(thLine, 'stroke-dashoffset', tx1);
      set(thLine, 'opacity', t < M1S + 0.4 ? 0 : 1);

      /* labels + breadcrumb */
      set(labNeuron, 'opacity', fin(t, 0.1, 0.4) * fout(t, M1S, 0.3));
      set(labLIF, 'opacity', fin(t, M1S + 0.35, 0.35) * fout(t, M2, 0.3));
      set(bcN, 'opacity', fin(t, M1S + 0.45, 0.4));
      set(bcL, 'opacity', fin(t, M2S + 0.3, 0.4));

      /* ---- nodes ---- */
      var a = amp(t);
      for (k = 0; k < N; k++) {
        var o = nodes[k];
        var F = F3 + k * GAP;
        d = t - F;
        var nz = noise(k, s) * a;
        var V;
        if (d < -CHARGE) {
          V = REST + nz;
        } else if (d < 0) {
          var p = (d + CHARGE) / CHARGE;
          V = Math.min(REST + (TH - REST) * (1 - Math.pow(1 - p, 1.6)) + nz * (1 - p), TH - 0.02);
        } else {
          V = (REST + nz) * expr(clamp((d - FLASH_HOLD) / RECOVER));
        }
        if (V < 0) V = 0;

        var cx, r = R, op, flO, fires, stroke = COL.g50;
        if (k === 0) {
          r = lerp(R_SOMA, R, m1);
          cx = lerp(SX, colX(0), m2);
          V = lerp(TH * Math.min(tr.v, 1), V, m2);
          fires = [F1, tS2, F];
          flO = Math.max(flashAt(t - F1), flashAt(t - tS2), flashAt(d));
          stroke = mix(COL.g100, COL.g50, m1);
          op = inA;
          var gl = 0;
          if (t < F1) { for (e = 0; e < 3; e++) gl += fin(t, IN1[e] + IN1_D, 0.2) / 3; }
          else gl = fout(t, F1, 0.3);
          set(o.glow, 'cx', cx); set(o.glow, 'r', r); set(o.glow, 'opacity', gl);
          set(o.nuc, 'cx', cx); set(o.nuc, 'opacity', fout(t, M1, 0.55));
        } else {
          var st = M2S + 0.06 * k;
          cx = lerp(SX, colX(k), prod(seg(t, st, M2D)));
          fires = [F];
          flO = flashAt(d);
          op = fin(t, st, 0.25);
        }
        var ringR = r, ringO = 0;
        for (e = 0; e < fires.length; e++) {
          var dr = t - fires[e];
          if (dr >= 0 && dr < RING) { ringR = r + 12 * expr(dr / RING); ringO = 0.9 * (1 - dr / RING); }
        }
        var h = V * 2 * r;
        set(o.gb, 'opacity', op); set(o.gf, 'opacity', op);
        set(o.clip, 'cx', cx); set(o.clip, 'r', r);
        set(o.bg, 'cx', cx); set(o.bg, 'r', r);
        set(o.fill, 'x', cx - r); set(o.fill, 'width', 2 * r);
        set(o.fill, 'y', CY + r - h); set(o.fill, 'height', h);
        set(o.flash, 'cx', cx); set(o.flash, 'r', r); set(o.flash, 'opacity', flO);
        set(o.ring, 'cx', cx); set(o.ring, 'r', ringR); set(o.ring, 'opacity', ringO);
        set(o.outline, 'cx', cx); set(o.outline, 'r', r);
        set(o.outline, 'stroke', flO > 0.5 ? COL.b60 : stroke);

        /* ---- act 3 column: tick, pulse down the axon, word ---- */
        var c = cols[k];
        set(c.g, 'opacity', fin(t, M2S + 0.25 + 0.06 * k, 0.3));
        if (d < 0) set(c.tick, 'opacity', 0);
        else {
          set(c.tick, 'y1', TICK_Y1 - (TICK_Y1 - TICK_Y0) * expr(clamp(d / TICK_IN)));
          set(c.tick, 'opacity', 1);
        }
        if (d >= 0 && d < PULSE) {
          var ay = AX_Y0 + (AX_Y1 - AX_Y0) * prod(d / PULSE);
          set(c.pulse, 'cy', ay); set(c.pulse, 'opacity', 1);
          set(c.lit, 'y2', ay); set(c.lit, 'opacity', 1);
        } else {
          set(c.pulse, 'opacity', 0);
          if (d >= PULSE && d < PULSE + TRACE_FADE) {
            set(c.lit, 'y2', AX_Y1);
            set(c.lit, 'opacity', 1 - prod((d - PULSE) / TRACE_FADE));
          } else set(c.lit, 'opacity', 0);
        }
        var we = expr(clamp((d - WORD_DELAY) / WORD_DUR));
        set(c.word, 'opacity', we);
        set(c.word, 'transform', 'translate(0 ' + f2(8 * (1 - we)) + ')');
      }
    }

    /* ---- lifecycle ---- */
    var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    var qs = '';
    try { qs = location.search || ''; } catch (err) { qs = ''; }
    var forceStill = /[?&]still=1(?:&|$)/.test(qs);
    var mt = /[?&]figt=(\d+)(?:&|$)/.exec(qs);           // debug: freeze at t ms
    var freezeT = mt ? Math.min(+mt[1] / 1000, T - 0.001) : -1;
    /* static frame time, or -1 to animate */
    function stillT() {
      if (forceStill || (mq && mq.matches)) return STILL_T;
      return freezeT;
    }

    var visible = typeof IntersectionObserver === 'undefined';
    var running = false, raf = 0, t0 = 0;

    function frame(now) {
      if (!running) return;
      var s = (now - t0) / 1000;
      render(s % T, s);
      raf = requestAnimationFrame(frame);
    }
    function start() {
      running = true;
      t0 = performance.now() - START_T * 1000;   // open on the drawn neuron
      render(START_T, START_T);
      raf = requestAnimationFrame(frame);
    }
    function stop() {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    }
    function sync() {
      var st = stillT();
      if (st >= 0) {
        if (running) stop();
        render(st, st);
        return;
      }
      var should = visible && !document.hidden;
      if (should && !running) start();
      else if (!should && running) { stop(); render(START_T, START_T); }
    }

    if (stillT() >= 0) render(stillT(), stillT()); else render(START_T, START_T);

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

  function init() {
    injectCSS();
    var hosts = document.querySelectorAll(SEL);
    for (var i = 0; i < hosts.length; i++) {
      try { mount(hosts[i]); } catch (e) { if (window.console) console.error('[fig-' + NAME + ']', e); }
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
