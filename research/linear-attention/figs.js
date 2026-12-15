/* research/linear-attention/figs.js
 * Step figures for the linear-attention post. One IIFE mounts every
 * [data-fig="linear-attention-<name>"]:
 *   update : each token adds the outer product k v^T to a 4x4 state S; a query reads o = q^T S
 *   slots  : gated memory slots (GSA): low gates overwrite a slot, high gates keep it; softmax read
 *   hybrid : layer stacks at 6:1 and 3:1 linear-to-full; only full-attention layers grow a KV cache
 * Plain browser JS, no dependencies, viewBox 480 x 300 per figure.
 * ?still=1 or prefers-reduced-motion -> final frame, no loop. ?figt=<ms> -> one fixed frame (testing).
 */
(function () {
  'use strict';
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  var PREFIX = 'linear-attention-';
  var NS = 'http://www.w3.org/2000/svg';
  var FLAG = '__postLinearAttentionFig';
  var CSS_ID = 'post-linear-attention-figs-css';

  var C = {
    g100: '#161616', g70: '#525252', g50: '#8d8d8d', g30: '#c6c6c6', g20: '#e0e0e0', white: '#ffffff',
    b60: '#0f62fe', b40: '#78a9ff', b20: '#d0e2ff', b10: '#edf5ff'
  };

  /* ---------- easing ---------- */
  function bezier(x1, y1, x2, y2) {
    function at(t, p1, p2) { return ((1 - 3 * p2 + 3 * p1) * t * t + (3 * p2 - 6 * p1) * t + 3 * p1) * t; }
    return function (x) {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      var lo = 0, hi = 1, t = x;
      for (var i = 0; i < 24; i++) {
        if (at(t, x1, x2) < x) lo = t; else hi = t;
        t = (lo + hi) / 2;
      }
      return at(t, y1, y2);
    };
  }
  var PROD = bezier(0.2, 0, 0.38, 0.9);   // Carbon productive
  var EXPR = bezier(0, 0, 0.3, 1);        // Carbon expressive entrance
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function prog(ms, start, dur) { return clamp01((ms - start) / dur); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  /* ---------- colour ---------- */
  function hex(h) { var n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function mix(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
  function css(c) { return 'rgb(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ')'; }
  var WHITE = hex(C.white), B10 = hex(C.b10), B20 = hex(C.b20), B40 = hex(C.b40), B60 = hex(C.b60);
  var G30 = hex(C.g30), G70 = hex(C.g70), G100 = hex(C.g100);
  var STOPS = [[0, WHITE], [0.12, B10], [0.3, B20], [0.55, B40], [0.85, B60]];
  function ramp(v) {                      // value in [0,1] -> white..blue-60
    if (v <= 0) return WHITE;
    for (var i = 1; i < STOPS.length; i++) {
      if (v <= STOPS[i][0]) {
        var a = STOPS[i - 1], b = STOPS[i];
        return mix(a[1], b[1], (v - a[0]) / (b[0] - a[0]));
      }
    }
    return B60;
  }

  /* ---------- DOM ---------- */
  function mk(name, attrs, parent) {
    var e = document.createElementNS(NS, name);
    for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function set(e, attr, val) {            // skip redundant DOM writes
    var c = e.__c || (e.__c = {});
    val = String(val);
    if (c[attr] !== val) { c[attr] = val; e.setAttribute(attr, val); }
  }
  function r2(v) { return Math.round(v * 100) / 100; }
  function rect(parent, x, y, w, h, fill, stroke) {
    var a = { x: x, y: y, width: w, height: h, fill: fill };
    if (stroke) { a.stroke = stroke; a['stroke-width'] = 1; }
    return mk('rect', a, parent);
  }
  // label: parts is a string or [{s:'v'},{s:'T',sup:true}]
  function label(parent, x, y, parts, cls, fill, anchor) {
    var t = mk('text', { x: x, y: y, 'class': cls || 'pla-t', fill: fill || C.g70 }, parent);
    if (anchor) t.setAttribute('text-anchor', anchor);
    if (typeof parts === 'string') { t.textContent = parts; return t; }
    var up = false;
    for (var i = 0; i < parts.length; i++) {
      var s = mk('tspan', {}, t);
      if (parts[i].sup) { s.setAttribute('dy', '-6'); s.setAttribute('font-size', '13'); up = true; }
      else if (up) { s.setAttribute('dy', '6'); up = false; }
      s.textContent = parts[i].s;
    }
    return t;
  }
  function newSvg(host) {
    var svg = mk('svg', {
      viewBox: '0 0 480 300', width: '100%', height: '100%',
      preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': 'true', focusable: 'false'
    });
    host.appendChild(svg);
    return svg;
  }
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* =====================================================================
   * 1. update: S <- S + k v^T for three tokens, then o = q^T S
   * ===================================================================== */
  var FIG_UPDATE = (function () {
    var CS = 20, P = 24, N = 4, NT = 3;
    var KX = 72, OX = 104, VY = 68, GY = 100, QX = 300, SX = 332, OY = 208;
    var FX_W = OX + 30, FX_R = QX + 62;             // centres of the write / read formulas
    var K = [[0.95, 0.2, 0.1, 0.35], [0.1, 0.3, 0.9, 0.2], [0.3, 0.9, 0.15, 0.1]];
    var V = [[0.15, 0.9, 0.3, 0.1], [0.85, 0.2, 0.1, 0.4], [0.1, 0.3, 0.25, 0.95]];
    var Q = [0.05, 0.1, 0.95, 0.1];      // matches token 2's key -> reads row 2
    var QROW = 2;

    // outer products and running state
    var PR = [], SS = [[]], i, j, t;
    for (i = 0; i < N * N; i++) SS[0].push(0);
    for (t = 0; t < NT; t++) {
      var p = [], s = [];
      for (i = 0; i < N; i++) for (j = 0; j < N; j++) {
        p.push(K[t][i] * V[t][j]);
        s.push(SS[t][i * N + j] + K[t][i] * V[t][j]);
      }
      PR.push(p); SS.push(s);
    }
    var SMAX = Math.max.apply(null, SS[NT]);
    var O = [], OMAX = 0;
    for (j = 0; j < N; j++) {
      var o = 0;
      for (i = 0; i < N; i++) o += Q[i] * SS[NT][i * N + j];
      O.push(o); if (o > OMAX) OMAX = o;
    }

    // timeline (ms)
    var LEAD = 300, TOK = 1500;
    var R0 = LEAD + NT * TOK + 100;                 // read phase
    var BUILD_END = R0 + 800 + 3 * 90 + 220;
    var HOLD = 1800, FADE = 350;
    var CYCLE = BUILD_END + HOLD + FADE;            // ~8.3 s
    var STILL_T = BUILD_END + HOLD / 2;
    var UW = 88, UX_W = FX_W - UW / 2, UX_R = FX_R - UW / 2;

    function build(host) {
      var svg = newSvg(host);
      var kC = [], vC = [], oG = [], sC = [], qC = [], oC = [], gC = [];

      // arrow from k v^T to S
      var AX0 = OX + 3 * P + CS + 12, AX1 = QX - 18;
      mk('line', { x1: AX0, y1: GY + 46, x2: AX1, y2: GY + 46, stroke: C.g50, 'stroke-width': 1 }, svg);
      mk('polygon', { points: AX1 + ',' + (GY + 41) + ' ' + (AX1 + 8) + ',' + (GY + 46) + ' ' + AX1 + ',' + (GY + 51), fill: C.g50 }, svg);

      for (i = 0; i < N; i++) {
        kC.push(rect(svg, KX, GY + i * P, CS, CS, C.white, C.g30));
        vC.push(rect(svg, OX + i * P, VY, CS, CS, C.white, C.g30));
        qC.push(rect(svg, QX, GY + i * P, CS, CS, C.white, C.g30));
        oC.push(rect(svg, SX + i * P, OY, CS, CS, C.white, C.g30));
      }
      for (i = 0; i < N; i++) for (j = 0; j < N; j++) {
        oG.push(rect(svg, OX + j * P, GY + i * P, CS, CS, C.white, C.g30));
        sC.push(rect(svg, SX + j * P, GY + i * P, CS, CS, C.white, C.g30));
      }
      var sFrame = mk('rect', { x: SX - 4, y: GY - 4, width: 3 * P + CS + 8, height: 3 * P + CS + 8,
        fill: 'none', stroke: C.b60, 'stroke-width': 1.5, opacity: 0 }, svg);
      var rowBox = mk('rect', { x: SX - 3, y: GY + QROW * P - 3, width: 3 * P + CS + 6, height: CS + 6,
        fill: 'none', stroke: C.b60, 'stroke-width': 1.5, opacity: 0 }, svg);

      // ghost copy of k v^T that slides into S
      var ghost = mk('g', { opacity: 0 }, svg);
      for (i = 0; i < N; i++) for (j = 0; j < N; j++) gC.push(rect(ghost, OX + j * P, GY + i * P, CS, CS, C.white));

      // labels
      label(svg, KX - 14, GY + 51, 'k', 'pla-m', C.g100, 'middle');
      label(svg, OX + 46, VY - 10, [{ s: 'v' }, { s: 'T', sup: true }], 'pla-m', C.g100, 'middle');
      label(svg, SX + 46, GY - 10, 'S', 'pla-m', C.g100, 'middle');
      var qL = label(svg, QX + 10, GY - 10, 'q', 'pla-m', C.g100, 'middle');
      var oL = label(svg, QX + 10, OY + 16, 'o', 'pla-m', C.g100, 'middle');
      var fW = label(svg, FX_W, 262, [{ s: 'S += k v' }, { s: 'T', sup: true }], 'pla-m', C.g70, 'middle');
      var fR = label(svg, FX_R, 262, [{ s: 'o = q' }, { s: 'T', sup: true }, { s: ' S' }], 'pla-m', C.g70, 'middle');
      var under = mk('rect', { x: UX_W, y: 270, width: UW, height: 2, fill: C.b60, opacity: 0 }, svg);
      var counter = label(svg, KX, 36, 't = 0', 'pla-t', C.b60);
      set(counter, 'opacity', 0);
      svg.appendChild(ghost);              // keep the ghost on top

      var lastK = -2, lastT = '';
      function render(ms) {
        var fadeP = ms > BUILD_END + HOLD ? PROD(prog(ms, BUILD_END + HOLD, FADE)) : 0;
        var vis = 1 - fadeP;
        var k = ms < LEAD ? -1 : Math.min(NT - 1, Math.floor((ms - LEAD) / TOK));
        var T0 = LEAD + k * TOK;
        var a, b, c, e, x;

        var tt = 't = ' + (k + 1);
        if (tt !== lastT) { counter.textContent = tt; lastT = tt; }
        set(counter, 'opacity', k < 0 ? 0 : r2(EXPR(prog(ms, LEAD, 200)) * vis));

        // k and v^T: crossfade to this token's values
        for (i = 0; i < N; i++) {
          e = k < 0 ? 0 : EXPR(prog(ms, T0 + i * 40, 200));
          a = k <= 0 ? WHITE : ramp(K[k - 1][i]); b = k < 0 ? WHITE : ramp(K[k][i]);
          set(kC[i], 'fill', css(mix(mix(a, b, e), WHITE, fadeP)));
          a = k <= 0 ? WHITE : ramp(V[k - 1][i]); b = k < 0 ? WHITE : ramp(V[k][i]);
          set(vC[i], 'fill', css(mix(mix(a, b, e), WHITE, fadeP)));
        }

        // outer product: clear, then fill as a diagonal wave
        for (i = 0; i < N; i++) for (j = 0; j < N; j++) {
          var n = i * N + j;
          if (k < 0) c = WHITE;
          else if (ms < T0 + 300) c = mix(k > 0 ? ramp(PR[k - 1][n] / SMAX) : WHITE, WHITE, PROD(prog(ms, T0, 200)));
          else c = mix(WHITE, ramp(PR[k][n] / SMAX), EXPR(prog(ms, T0 + 300 + (i + j) * 45, 200)));
          set(oG[n], 'fill', css(mix(c, WHITE, fadeP)));
        }

        // ghost slides along the arrow and lands on S
        if (k !== lastK) {
          for (n = 0; n < N * N; n++) {   // only the cells with weight travel; near-empty ones stay clear
            var gv = k < 0 ? 0 : PR[k][n] / SMAX;
            set(gC[n], 'fill', css(ramp(gv)));
            set(gC[n], 'fill-opacity', r2(clamp01((gv - 0.08) / 0.25)));
          }
          lastK = k;
        }
        if (k >= 0 && ms >= T0 + 800 && ms < T0 + 1400) {
          x = (SX - OX) * PROD(prog(ms, T0 + 800, 450));
          set(ghost, 'transform', 'translate(' + r2(x) + ' 0)');
          set(ghost, 'opacity', r2(0.9 * (1 - prog(ms, T0 + 1250, 150))));
        } else {
          set(ghost, 'opacity', 0);
        }

        // S: add k v^T when the ghost lands
        for (n = 0; n < N * N; n++) {
          if (k < 0) c = WHITE;
          else {
            a = ramp(SS[k][n] / SMAX);
            c = ms < T0 + 1250 ? a : mix(a, ramp(SS[k + 1][n] / SMAX), PROD(prog(ms, T0 + 1250, 250)));
          }
          set(sC[n], 'fill', css(mix(c, WHITE, fadeP)));
        }
        set(sFrame, 'opacity', k < 0 ? 0 : r2(prog(ms, T0 + 1250, 100) * (1 - prog(ms, T0 + 1350, 400))));

        // write -> read: the underline moves to the read formula
        var sw = PROD(prog(ms, R0, 300)) * vis;
        set(under, 'x', r2(lerp(UX_W, UX_R, sw)));
        set(under, 'opacity', r2(EXPR(prog(ms, 0, 300))));
        set(fW, 'fill', css(mix(G100, G70, sw)));
        set(fR, 'fill', css(mix(G70, G100, sw)));

        // q appears, picks a row of S, o fills
        for (i = 0; i < N; i++) {
          e = EXPR(prog(ms, R0 + 150 + i * 40, 200)) * vis;
          set(qC[i], 'opacity', r2(e));
          set(qC[i], 'x', r2(QX - 8 * (1 - e)));
          set(qC[i], 'fill', css(ramp(Q[i])));
          set(oC[i], 'opacity', r2(EXPR(prog(ms, R0 + 150, 200)) * vis));
          set(oC[i], 'fill', css(mix(WHITE, ramp(O[i] / OMAX), EXPR(prog(ms, R0 + 800 + i * 90, 220)) * vis)));
        }
        set(qL, 'opacity', r2(EXPR(prog(ms, R0 + 150, 200)) * vis));
        set(oL, 'opacity', r2(EXPR(prog(ms, R0 + 150, 200)) * vis));
        set(rowBox, 'opacity', r2(EXPR(prog(ms, R0 + 550, 200)) * vis));
      }
      return { render: render };
    }
    return { build: build, CYCLE: CYCLE, STILL_T: STILL_T };
  })();

  /* =====================================================================
   * 2. slots: six gated slots, eleven tokens, then a softmax read
   * ===================================================================== */
  var FIG_SLOTS = (function () {
    var M = 6, SP = 60, SW = 44, X0 = 104;
    var LANE_Y = 40, TB = 24, BOX_X = 72;
    var GT = 88, GH = 40, GW = 8;
    var SY = 144;
    var RB = 248, RH = 40, RW = 12;
    var TARGET = [0, 1, 2, 3, 4, 5, 1, 4, 2, 5, 1];   // slot written by token n (1-based)
    var NS_ = TARGET.length, FILL = 6, FSTEP = 200, OSTEP = 900, LEAD = 300;
    var W = [0.62, 0.05, 0.09, 0.08, 0.07, 0.09];      // softmax read: token 1's slot wins
    var WMAX = 0.62;

    function cx(i) { return X0 + SW / 2 + i * SP; }

    // per-step slot contents, strengths, gates
    var OCC = [[]], STR = [[]], GATE = [[]], n, i;
    for (i = 0; i < M; i++) { OCC[0].push(0); STR[0].push(0); GATE[0].push(0); }
    var rnd = mulberry32(7);
    for (n = 1; n <= NS_; n++) {
      var tg = TARGET[n - 1], oc = [], st = [], ga = [];
      for (i = 0; i < M; i++) {
        var prev = OCC[n - 1][i], g;
        if (prev === 0) g = 0;
        else if (i === tg) g = 0.1;
        else if (prev === 1) g = 0.97;
        else g = 0.72 + 0.2 * rnd();
        ga.push(g);
        if (i === tg) { oc.push(n); st.push(1); }
        else { oc.push(prev); st.push(STR[n - 1][i] * g); }
      }
      OCC.push(oc); STR.push(st); GATE.push(ga);
    }

    function stepStart(k) { return k <= FILL ? LEAD + (k - 1) * FSTEP : LEAD + FILL * FSTEP + (k - FILL - 1) * OSTEP; }
    var R0 = stepStart(NS_) + OSTEP;
    var BUILD_END = R0 + 200 + (M - 1) * 50 + 300;
    var HOLD = 1800, FADE = 350;
    var CYCLE = BUILD_END + HOLD + FADE;             // ~8.9 s
    var STILL_T = BUILD_END + HOLD / 2;
    var PH_FILL = { enter: [0, 60], gate: [0, 150], mx: null, my: [0, 140], write: [100, 90], hide: [140, 50] };
    var PH_OVER = { enter: [0, 150], gate: [150, 200], mx: [300, 250], my: [450, 200], write: [620, 180], hide: [620, 100] };

    function slotCol(s) { return s <= 0 ? WHITE : mix(B10, B40, clamp01((s - 0.1) / 0.9)); }

    function build(host) {
      var svg = newSvg(host);
      var gTrack = [], gBar = [], slot = [], num = [], rBar = [];

      label(svg, 16, LANE_Y + 17, 'input');
      label(svg, 16, GT + 25, 'gate');
      label(svg, 16, SY + 27, 'slots');
      label(svg, 16, RB - 15, 'read');
      mk('line', { x1: X0, y1: RB + 0.5, x2: X0 + (M - 1) * SP + SW, y2: RB + 0.5, stroke: C.g30, 'stroke-width': 1 }, svg);

      for (i = 0; i < M; i++) {
        gTrack.push(rect(svg, cx(i) - GW / 2, GT, GW, GH, C.g20));
        gBar.push(rect(svg, cx(i) - GW / 2, GT + GH, GW, 0, C.b40));
        slot.push(mk('rect', { x: X0 + i * SP, y: SY, width: SW, height: SW, fill: C.white, stroke: C.g30, 'stroke-width': 1 }, svg));
        var t = label(svg, cx(i), SY + SW / 2 + 5, '', 'pla-m', C.g100, 'middle');
        set(t, 'opacity', 0);
        num.push(t);
        rBar.push(rect(svg, cx(i) - RW / 2, RB, RW, 0, i === 0 ? C.b60 : C.b40));
      }
      var counter = label(svg, 464, LANE_Y + 17, 't = 0', 'pla-t', C.b60, 'end');
      set(counter, 'opacity', 0);

      // moving token box, and the query box for the read
      var box = mk('g', { opacity: 0 }, svg);
      mk('rect', { x: 0, y: 0, width: TB, height: TB, fill: C.b20, stroke: C.b60, 'stroke-width': 1.5 }, box);
      var boxT = label(box, TB / 2, TB / 2 + 5, '', 'pla-t', C.g100, 'middle');
      var qBox = mk('g', { opacity: 0, transform: 'translate(' + BOX_X + ' ' + LANE_Y + ')' }, svg);
      mk('rect', { x: 0, y: 0, width: TB, height: TB, fill: C.white, stroke: C.b60, 'stroke-width': 1.5 }, qBox);
      label(qBox, TB / 2, TB / 2 + 5, 'q', 'pla-t', C.g100, 'middle');

      var lastN = -1;
      function render(ms) {
        var fadeP = ms > BUILD_END + HOLD ? PROD(prog(ms, BUILD_END + HOLD, FADE)) : 0;
        var vis = 1 - fadeP;
        var k = 0;
        while (k < NS_ && stepStart(k + 1) <= ms) k++;
        var u = k ? ms - stepStart(k) : 0;
        var ph = k <= FILL ? PH_FILL : PH_OVER;
        var tg = k ? TARGET[k - 1] : -1;
        var gp = k ? PROD(prog(u, ph.gate[0], ph.gate[1])) : 0;
        var wp = k ? prog(u, ph.write[0], ph.write[1]) : 0;
        var hl = k ? prog(u, ph.gate[0], 100) * (1 - prog(u, ph.write[0] + ph.write[1] + 150, 250)) : 0;
        var sel = PROD(prog(ms, R0 + 500, 200)) * vis;

        if (k !== lastN) { counter.textContent = 't = ' + k; boxT.textContent = String(k); lastN = k; }
        set(counter, 'opacity', k ? r2(vis) : 0);

        for (i = 0; i < M; i++) {
          var pO = k ? OCC[k - 1][i] : 0, nO = OCC[k][i];
          var pS = k ? STR[k - 1][i] : 0, nS = STR[k][i];
          var col, txt, op;
          if (i === tg) {
            col = mix(mix(slotCol(pS), slotCol(pS * GATE[k][i]), gp), slotCol(1), EXPR(wp));
            if (wp < 0.5) { txt = pO; op = (1 - 0.4 * gp) * (1 - 2 * wp); }
            else { txt = nO; op = 2 * wp - 1; }
          } else {
            col = mix(slotCol(pS), slotCol(nS), gp);
            txt = nO; op = 1;
          }
          if (!txt) op = 0;
          set(slot[i], 'fill', css(mix(col, WHITE, fadeP)));
          var sc = i === tg ? mix(G30, B60, hl) : G30;
          if (i === 0) sc = mix(sc, B60, sel);
          set(slot[i], 'stroke', css(sc));
          set(slot[i], 'stroke-width', i === 0 && sel > 0.5 ? 2 : 1);
          var s = txt ? String(txt) : '';
          if (num[i].textContent !== s) num[i].textContent = s;
          set(num[i], 'opacity', r2(op * vis));

          var gh = GH * lerp(k ? GATE[k - 1][i] : 0, GATE[k][i], gp) * vis;
          set(gBar[i], 'y', r2(GT + GH - gh));
          set(gBar[i], 'height', r2(gh));

          var rh = RH * W[i] / WMAX * EXPR(prog(ms, R0 + 200 + i * 50, 300)) * vis;
          set(rBar[i], 'y', r2(RB - rh));
          set(rBar[i], 'height', r2(rh));
        }

        // token box: enter the input lane (or drop straight in while filling), travel, land
        if (k && u < ph.hide[0] + ph.hide[1]) {
          var bx, by, tx = cx(tg) - TB / 2, ty = SY + SW / 2 - TB / 2;
          if (ph.mx) {
            var e = EXPR(prog(u, ph.enter[0], ph.enter[1]));
            bx = lerp(BOX_X - 8 * (1 - e), tx, PROD(prog(u, ph.mx[0], ph.mx[1])));
            by = lerp(LANE_Y, ty, PROD(prog(u, ph.my[0], ph.my[1])));
          } else {
            bx = tx;
            by = lerp(SY - 40, ty, EXPR(prog(u, ph.my[0], ph.my[1])));
          }
          set(box, 'transform', 'translate(' + r2(bx) + ' ' + r2(by) + ')');
          set(box, 'opacity', r2(EXPR(prog(u, ph.enter[0], ph.enter[1])) * (1 - prog(u, ph.hide[0], ph.hide[1]))));
        } else {
          set(box, 'opacity', 0);
        }

        set(qBox, 'opacity', r2(EXPR(prog(ms, R0, 200)) * vis));
      }
      return { render: render };
    }
    return { build: build, CYCLE: CYCLE, STILL_T: STILL_T };
  })();

  /* =====================================================================
   * 3. hybrid: two stacks (6:1 and 3:1); KV cache grows only under full layers
   * ===================================================================== */
  var FIG_HYBRID = (function () {
    var L = 28, LP = 13, LW = 9, LX = 92, LH = 44;
    var ROWS = [
      { y: 64, every: 7, name: '6:1', build: 300, flip: 1250 },
      { y: 176, every: 4, name: '3:1', build: 1800, flip: 2750 }
    ];
    var G0 = 3500, NTOK = 10, TOKMS = 250, STEP_H = 4;
    var BUILD_END = G0 + NTOK * TOKMS;
    var HOLD = 1800, FADE = 350;
    var CYCLE = BUILD_END + HOLD + FADE;             // ~8.2 s
    var STILL_T = BUILD_END + HOLD / 2;

    function isFull(r, i) { return i % ROWS[r].every === ROWS[r].every - 1; }

    function build(host) {
      var svg = newSvg(host);
      var rows = [], r, i;

      // legend
      rect(svg, LX, 34, 10, 10, C.b20);
      label(svg, LX + 16, 44, 'linear');
      rect(svg, LX + 80, 34, 10, 10, C.b60);
      label(svg, LX + 96, 44, 'full attention');

      for (r = 0; r < ROWS.length; r++) {
        var R = ROWS[r], lane = R.y + LH + 4, row = { layer: [], state: [], cache: [] };
        row.name = label(svg, 16, R.y + 28, R.name, 'pla-m', C.g100);
        row.mem = label(svg, 16, lane + 24, 'memory');
        for (i = 0; i < L; i++) {
          var x = LX + i * LP;
          row.layer.push(rect(svg, x, R.y, LW, LH, C.b20));
          row.state.push(rect(svg, x, lane, LW, LW, C.b20));
          row.cache.push(isFull(r, i) ? rect(svg, x, lane, LW, 0, C.b40) : null);
        }
        row.lane = lane;
        rows.push(row);
      }

      function render(ms) {
        var fadeP = ms > BUILD_END + HOLD ? PROD(prog(ms, BUILD_END + HOLD, FADE)) : 0;
        var vis = 1 - fadeP;
        var n = ms < G0 ? 0 : Math.min(NTOK, Math.floor((ms - G0) / TOKMS) + 1);
        var tokStart = G0 + (n - 1) * TOKMS;
        var h = n ? STEP_H * (n - 1) + STEP_H * EXPR(prog(ms, tokStart, 160)) : 0;
        var pulse = n && n <= NTOK && ms < BUILD_END ? 0.6 * (1 - prog(ms, tokStart, 220)) : 0;

        for (r = 0; r < rows.length; r++) {
          var R = ROWS[r], row = rows[r], f = 0;
          set(row.name, 'opacity', r2(EXPR(prog(ms, R.flip, 300)) * vis));
          set(row.mem, 'opacity', r2(EXPR(prog(ms, R.build, 300)) * vis));
          for (i = 0; i < L; i++) {
            var e = EXPR(prog(ms, R.build + i * 22, 200));
            var op = r2(e * vis);
            set(row.layer[i], 'y', r2(R.y + 8 * (1 - e)));
            set(row.layer[i], 'opacity', op);
            if (isFull(r, i)) {
              var p = PROD(prog(ms, R.flip + f * 80, 200));
              f++;
              set(row.layer[i], 'fill', css(mix(B20, B60, p)));
              set(row.state[i], 'opacity', r2(e * (1 - p) * vis));
              set(row.cache[i], 'height', r2(h * vis));
              set(row.cache[i], 'opacity', r2(vis));
            } else {
              set(row.state[i], 'opacity', op);
              set(row.state[i], 'fill', css(mix(B20, B40, pulse)));
            }
          }
        }
      }
      return { render: render };
    }
    return { build: build, CYCLE: CYCLE, STILL_T: STILL_T };
  })();

  var FIGS = { update: FIG_UPDATE, slots: FIG_SLOTS, hybrid: FIG_HYBRID };

  /* ---------- CSS ---------- */
  function injectCSS() {
    if (document.getElementById(CSS_ID)) return;
    var S = '[data-fig^="' + PREFIX + '"]';
    var mono = 'font-family:"IBM Plex Mono",ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:0;';
    var s = document.createElement('style');
    s.id = CSS_ID;
    s.textContent =
      S + ' svg{display:block}' +
      S + ' .pla-t{' + mono + 'font-size:13px}' +
      S + ' .pla-m{' + mono + 'font-size:16px}';
    (document.head || document.documentElement).appendChild(s);
  }

  /* ---------- motion control ---------- */
  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var search = window.location.search || '';
  var forceStill = /[?&]still=1(?:&|$)/.test(search);
  var fixedM = /[?&]figt=(\d+)/.exec(search);
  var FIXED_T = fixedM ? parseInt(fixedM[1], 10) : null;
  function stillMode() { return forceStill || !!(mq && mq.matches); }

  var instances = [];

  function Instance(host, spec) {
    this.host = host;
    this.spec = spec;
    this.fig = spec.build(host);
    this.inView = !('IntersectionObserver' in window);
    this.running = false;
    this.raf = 0;
    this.t0 = null;
    var self = this;
    this.frame = function (now) {
      if (!self.running) return;
      if (self.t0 === null) self.t0 = now;
      self.fig.render((now - self.t0) % spec.CYCLE);
      self.raf = window.requestAnimationFrame(self.frame);
    };
    if ('IntersectionObserver' in window) {
      this.io = new IntersectionObserver(function (entries) {
        for (var k = 0; k < entries.length; k++) {
          self.inView = entries[k].isIntersecting && entries[k].intersectionRatio >= 0.3;
        }
        self.update();
      }, { threshold: [0, 0.3, 0.6, 1] });
      this.io.observe(host);
    }
    this.update();
  }
  Instance.prototype.update = function () {
    if (FIXED_T !== null) { this.stop(); this.fig.render(FIXED_T % this.spec.CYCLE); return; }
    if (stillMode()) { this.stop(); this.fig.render(this.spec.STILL_T); return; }
    var go = this.inView && !document.hidden;
    if (go && !this.running) {
      this.running = true;
      this.t0 = null;                     // restart the cycle from the beginning
      this.fig.render(0);
      this.raf = window.requestAnimationFrame(this.frame);
    } else if (!go && this.running) {
      this.stop();
    } else if (!go && !this.running && this.t0 === null) {
      this.fig.render(0);
    }
  };
  Instance.prototype.stop = function () {
    this.running = false;
    if (this.raf) window.cancelAnimationFrame(this.raf);
    this.raf = 0;
  };

  function updateAll() { for (var k = 0; k < instances.length; k++) instances[k].update(); }

  function init() {
    var hosts = document.querySelectorAll('[data-fig^="' + PREFIX + '"]');
    if (!hosts.length) return;
    injectCSS();
    for (var k = 0; k < hosts.length; k++) {
      var h = hosts[k];
      var spec = FIGS[(h.getAttribute('data-fig') || '').slice(PREFIX.length)];
      if (!spec || h[FLAG]) continue;
      h[FLAG] = true;
      try { instances.push(new Instance(h, spec)); } catch (err) { /* never break the page */ }
    }
  }

  document.addEventListener('visibilitychange', updateAll);
  if (mq) {
    if (mq.addEventListener) mq.addEventListener('change', updateAll);
    else if (mq.addListener) mq.addListener(updateAll);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
