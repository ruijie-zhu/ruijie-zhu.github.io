/* fig-data.js — "pre-training data by reformulation" (MGA).
 * One raw document is read by a SMALL LM, which writes 4 genre·audience variants
 * (faster each time); the variants then flow into a LARGER LM, which fills blue.
 * Contract: artifacts/figtest/CONTRACT.md (IBM Carbon, viewBox 480x300, own IO, reduced-motion = final frame).
 */
(function () {
  'use strict';
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  var NAME = 'data';
  var SEL = '[data-fig="' + NAME + '"]';
  var NS = 'http://www.w3.org/2000/svg';
  var MOUNTED = 'figDataMounted';

  var COL = {
    g100: '#161616', g70: '#525252', g50: '#8d8d8d', g30: '#c6c6c6',
    white: '#ffffff', b60: '#0f62fe', b20: '#d0e2ff'
  };

  /* ---------- easing (Carbon) ---------- */
  function cubicBezier(p1x, p1y, p2x, p2y) {
    var cx = 3 * p1x, bx = 3 * (p2x - p1x) - cx, ax = 1 - cx - bx;
    var cy = 3 * p1y, by = 3 * (p2y - p1y) - cy, ay = 1 - cy - by;
    function sx(t) { return ((ax * t + bx) * t + cx) * t; }
    function sy(t) { return ((ay * t + by) * t + cy) * t; }
    function dx(t) { return (3 * ax * t + 2 * bx) * t + cx; }
    return function (x) {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      var t = x, i, e, d;
      for (i = 0; i < 8; i++) {
        e = sx(t) - x;
        if (Math.abs(e) < 1e-5) return sy(t);
        d = dx(t);
        if (Math.abs(d) < 1e-6) break;
        t -= e / d;
      }
      var lo = 0, hi = 1;
      t = x;
      for (i = 0; i < 30; i++) {
        e = sx(t);
        if (Math.abs(e - x) < 1e-5) break;
        if (e < x) lo = t; else hi = t;
        t = (lo + hi) / 2;
      }
      return sy(t);
    };
  }
  var easeP = cubicBezier(0.2, 0, 0.38, 0.9); // productive
  var easeE = cubicBezier(0, 0, 0.3, 1);      // expressive entrance

  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function prog(t, start, dur) { return dur <= 0 ? (t >= start ? 1 : 0) : clamp01((t - start) / dur); }
  // smooth on/off bump over [start, start+dur]
  function bump(t, start, dur) {
    var u = (t - start) / dur;
    if (u <= 0 || u >= 1) return 0;
    if (u < 0.3) return easeP(u / 0.3);
    if (u > 0.65) return 1 - easeP((u - 0.65) / 0.35);
    return 1;
  }
  function rgb(h) { return [parseInt(h.substr(1, 2), 16), parseInt(h.substr(3, 2), 16), parseInt(h.substr(5, 2), 16)]; }
  var RGB_G30 = rgb(COL.g30), RGB_B60 = rgb(COL.b60);
  function mix(a, b, t) {
    return 'rgb(' + Math.round(a[0] + (b[0] - a[0]) * t) + ',' +
      Math.round(a[1] + (b[1] - a[1]) * t) + ',' + Math.round(a[2] + (b[2] - a[2]) * t) + ')';
  }
  function r1(v) { return Math.round(v * 10) / 10; }

  /* ---------- geometry (viewBox 480 x 300) ---------- */
  var MIDY = 150;
  var DOC = { x: 16, y: 100, w: 64, h: 100 };
  var DOC_LINES = [48, 42, 46, 30, 40];
  var DOC_LY0 = 113, DOC_LDY = 16, DOC_LH = 4;
  var CHIP = { x: 104, y: 130, w: 56, h: 40 };
  var FAN_X = 184;                       // fan-out trunk
  var CARD_X = 208, CARD_W = 156, CARD_H = 54, CARD_Y0 = 30, CARD_STEP = 62;
  var CARD_LY = [28, 35.5, 43], CARD_LH = 3;
  var JOIN_X = 376;                      // fan-in trunk
  var BOX = { x: 392, y: 90, w: 72, h: 120 };
  var VARIANTS = [
    { genre: 'textbook', aud: 'teens', lines: [136, 122, 78] },
    { genre: 'Q&A', aud: 'novices', lines: [130, 136, 58] },
    { genre: 'dialogue', aud: 'kids', lines: [136, 108, 94] },
    { genre: 'blog', aud: 'experts', lines: [120, 136, 70] }
  ];
  function cardY(i) { return CARD_Y0 + i * CARD_STEP; }
  function cardCY(i) { return cardY(i) + CARD_H / 2; }

  // orthogonal polylines
  function polyLen(p) {
    var L = 0;
    for (var i = 1; i < p.length; i++) L += Math.abs(p[i][0] - p[i - 1][0]) + Math.abs(p[i][1] - p[i - 1][1]);
    return L;
  }
  function pointAt(p, d) {
    for (var i = 1; i < p.length; i++) {
      var sl = Math.abs(p[i][0] - p[i - 1][0]) + Math.abs(p[i][1] - p[i - 1][1]);
      if (d <= sl || i === p.length - 1) {
        var k = sl ? clamp01(d / sl) : 0;
        return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * k, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * k];
      }
      d -= sl;
    }
    return p[p.length - 1];
  }
  function polyD(p) {
    var s = 'M' + p[0][0] + ' ' + p[0][1];
    for (var i = 1; i < p.length; i++) s += ' L' + p[i][0] + ' ' + p[i][1];
    return s;
  }

  /* ---------- timeline (ms) ---------- */
  var NP = 3; // particles per variant
  var TL = (function () {
    var V = 0.24, ST = 110, HL = 300, PGAP = 90;
    var SPEED = [1, 0.78, 0.6, 0.48];   // each rewrite is faster
    var cards = [], rs = 350, i;
    for (i = 0; i < 4; i++) {
      var s = SPEED[i], cy = cardCY(i);
      var pts = [[DOC.x + DOC.w, MIDY], [FAN_X, MIDY], [FAN_X, cy], [CARD_X, cy]];
      var L = polyLen(pts);
      var emit = rs + 4 * ST * s;
      var D = L * s / V;
      var arrive = emit + D;
      cards.push({ s: s, rs: rs, st: ST * s, hl: HL * s, emit: emit, gap: PGAP * s, D: D,
        pts: pts, L: L, arrive: arrive, typeEnd: arrive + 670 * s });
      rs = arrive + 200 * s;
    }
    var fin = [];
    for (i = 0; i < 4; i++) {
      var fp = [[CARD_X + CARD_W, cardCY(i)], [JOIN_X, cardCY(i)], [JOIN_X, MIDY], [BOX.x, MIDY]];
      fin.push({ pts: fp, L: polyLen(fp) });
    }
    var finStart = cards[3].typeEnd + 120;
    var o = {
      cards: cards, fin: fin,
      finStart: finStart, finDraw: 500,
      finPart: finStart + 100, finPartDur: 600,
      fillStart: finStart + 600, fillDur: 600
    };
    o.holdStart = o.fillStart + o.fillDur;      // final state fully built
    o.resetStart = o.holdStart + 1900;          // hold ~1.9 s
    o.resetDur = 350;
    o.cycle = o.resetStart + o.resetDur;        // ~8.3 s
    return o;
  })();

  /* ---------- DOM helpers ---------- */
  function mk(tag, attrs, parent, text) {
    var n = document.createElementNS(NS, tag);
    for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) n.setAttribute(k, attrs[k]);
    if (text != null) n.textContent = text;
    if (parent) parent.appendChild(n);
    return n;
  }
  function set(n, a, v) {
    var c = n.__c || (n.__c = {});
    if (c[a] !== v) { c[a] = v; n.setAttribute(a, v); }
  }

  function injectCSS() {
    if (document.getElementById('fig-' + NAME + '-css')) return;
    var st = document.createElement('style');
    st.id = 'fig-' + NAME + '-css';
    st.textContent =
      SEL + ' > svg{display:block}' +
      SEL + ' .fd-mono{font-family:"IBM Plex Mono",ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:13px;font-weight:400}';
    (document.head || document.documentElement).appendChild(st);
  }

  var uid = 0;

  /* ---------- build one instance ---------- */
  function build(host) {
    var id = ++uid;
    var svg = mk('svg', { viewBox: '0 0 480 300', width: '100%', height: '100%',
      preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': 'true', focusable: 'false' });
    var E = { svg: svg };
    var i, j, k;

    // connectors (static, gray-50)
    var conn = mk('g', { fill: 'none', stroke: COL.g50, 'stroke-width': 1 }, svg);
    mk('path', { d: 'M' + (DOC.x + DOC.w) + ' ' + MIDY + ' H' + CHIP.x }, conn);
    for (i = 0; i < 4; i++) {
      mk('path', { d: polyD([[CHIP.x + CHIP.w, MIDY], [FAN_X, MIDY], [FAN_X, cardCY(i)], [CARD_X, cardCY(i)]]) }, conn);
      mk('path', { d: polyD(TL.fin[i].pts) }, conn);
    }
    mk('path', { d: 'M' + (BOX.x - 6) + ' ' + (MIDY - 4) + ' L' + BOX.x + ' ' + MIDY + ' L' + (BOX.x - 6) + ' ' + (MIDY + 4) + ' Z',
      fill: COL.g50, stroke: 'none' }, svg);

    // dynamic layer A (under chip / cards)
    var dynA = mk('g', {}, svg);
    E.dynA = dynA;
    // fan-in lit overlay
    E.lit = [];
    var litG = mk('g', { fill: 'none', stroke: COL.b60, 'stroke-width': 1.5 }, dynA);
    for (i = 0; i < 4; i++) {
      var L = TL.fin[i].L;
      E.lit.push(mk('path', { d: polyD(TL.fin[i].pts), 'stroke-dasharray': L + ' ' + L, 'stroke-dashoffset': L }, litG));
    }
    E.litHead = mk('path', { d: 'M' + (BOX.x - 7) + ' ' + (MIDY - 5) + ' L' + BOX.x + ' ' + MIDY + ' L' + (BOX.x - 7) + ' ' + (MIDY + 5) + ' Z',
      fill: COL.b60, opacity: 0 }, dynA);
    E.finDots = [];
    for (i = 0; i < 4; i++) E.finDots.push(mk('circle', { r: 3, cx: 0, cy: 0, fill: COL.b60, opacity: 0 }, dynA));

    // source document
    mk('rect', { x: DOC.x, y: DOC.y, width: DOC.w, height: DOC.h, fill: COL.white, stroke: COL.g30, 'stroke-width': 1 }, svg);
    E.bands = [];
    E.docLines = [];
    var bandG = mk('g', {}, svg); // above the doc rect, below its lines
    for (k = 0; k < 5; k++) {
      var ly = DOC_LY0 + k * DOC_LDY;
      E.bands.push(mk('rect', { x: DOC.x + 5, y: ly - 4, width: DOC_LINES[k] + 6, height: DOC_LH + 8, fill: COL.b20, opacity: 0 }, bandG));
    }
    for (k = 0; k < 5; k++) {
      E.docLines.push(mk('rect', { x: DOC.x + 8, y: DOC_LY0 + k * DOC_LDY, width: DOC_LINES[k], height: DOC_LH, fill: COL.g30 }, svg));
    }
    E.bandG = bandG;
    mk('text', { 'class': 'fd-mono', x: DOC.x + DOC.w / 2, y: DOC.y + DOC.h + 20, 'text-anchor': 'middle', fill: COL.g70 }, svg, 'raw doc');

    // fan-out particles (under the chip so they pass "through" it)
    E.dots = [];
    var dotG = mk('g', { fill: COL.b60 }, svg);
    E.dotG = dotG;
    for (i = 0; i < 4; i++) for (j = 0; j < NP; j++) E.dots.push(mk('circle', { r: 3, cx: 0, cy: 0, opacity: 0 }, dotG));

    // small LM chip
    mk('rect', { x: CHIP.x, y: CHIP.y, width: CHIP.w, height: CHIP.h, fill: COL.g100 }, svg);
    var chipT = mk('text', { 'class': 'fd-mono', x: CHIP.x + CHIP.w / 2, 'text-anchor': 'middle', fill: COL.white }, svg);
    mk('tspan', { x: CHIP.x + CHIP.w / 2, y: MIDY - 3 }, chipT, 'small');
    mk('tspan', { x: CHIP.x + CHIP.w / 2, y: MIDY + 12 }, chipT, 'LM');
    E.chipBar = mk('rect', { x: CHIP.x, y: CHIP.y + CHIP.h - 3, width: CHIP.w, height: 3, fill: COL.b60, opacity: 0 }, svg);

    // output cards
    E.cards = [];
    var cardsG = mk('g', {}, svg);
    for (i = 0; i < 4; i++) {
      var y = cardY(i), v = VARIANTS[i];
      mk('rect', { x: CARD_X, y: y, width: CARD_W, height: CARD_H, fill: 'none', stroke: COL.g30,
        'stroke-width': 1, 'stroke-dasharray': '4 3' }, cardsG);
      var c = { lines: [] };
      c.g = mk('g', {}, cardsG);
      c.solid = mk('rect', { x: CARD_X, y: y, width: CARD_W, height: CARD_H, fill: COL.white, stroke: COL.g30, 'stroke-width': 1, opacity: 0 }, c.g);
      c.focus = mk('rect', { x: CARD_X + 0.75, y: y + 0.75, width: CARD_W - 1.5, height: CARD_H - 1.5, fill: 'none', stroke: COL.b60, 'stroke-width': 1.5, opacity: 0 }, c.g);
      c.tag = mk('text', { 'class': 'fd-mono', x: CARD_X + 10, y: y + 19, fill: COL.g100, opacity: 0 }, c.g);
      mk('tspan', {}, c.tag, v.genre);
      mk('tspan', { fill: COL.g70 }, c.tag, ' · ' + v.aud);
      for (k = 0; k < 3; k++) {
        c.lines.push(mk('rect', { x: CARD_X + 10, y: y + CARD_LY[k], width: 0, height: CARD_LH, fill: COL.g30 }, c.g));
      }
      E.cards.push(c);
    }

    // larger LM box
    var bx = BOX.x + BOX.w / 2;
    mk('rect', { x: BOX.x, y: BOX.y, width: BOX.w, height: BOX.h, fill: COL.white, stroke: COL.g100, 'stroke-width': 1 }, svg);
    var boxT = mk('text', { 'class': 'fd-mono', x: bx, 'text-anchor': 'middle', fill: COL.g100 }, svg);
    mk('tspan', { x: bx, y: MIDY - 3 }, boxT, 'larger');
    mk('tspan', { x: bx, y: MIDY + 12 }, boxT, 'LM');
    var clipId = 'fig-' + NAME + '-clip-' + id;
    var defs = mk('defs', {}, svg);
    var cp = mk('clipPath', { id: clipId }, defs);
    E.clipRect = mk('rect', { x: BOX.x, y: BOX.y + BOX.h, width: BOX.w, height: 0 }, cp);
    var dynB = mk('g', {}, svg);
    E.dynB = dynB;
    E.fill = mk('rect', { x: BOX.x, y: BOX.y + BOX.h, width: BOX.w, height: 0, fill: COL.b60 }, dynB);
    var boxW = mk('text', { 'class': 'fd-mono', x: bx, 'text-anchor': 'middle', fill: COL.white, 'clip-path': 'url(#' + clipId + ')' }, dynB);
    mk('tspan', { x: bx, y: MIDY - 3 }, boxW, 'larger');
    mk('tspan', { x: bx, y: MIDY + 12 }, boxW, 'LM');

    host.appendChild(svg);
    return E;
  }

  /* ---------- render state at time t ---------- */
  function render(E, t) {
    var g = 1;
    if (t >= TL.resetStart) {
      g = 1 - easeP(prog(t, TL.resetStart, TL.resetDur));
      t = TL.holdStart; // fade out the final state
    }
    var gs = String(r1(g * 100) / 100);
    set(E.dynA, 'opacity', gs);
    set(E.dynB, 'opacity', gs);
    set(E.bandG, 'opacity', gs);
    set(E.dotG, 'opacity', gs);

    var i, j, k, c, s;
    // 1) source lines highlight (reading)
    for (k = 0; k < 5; k++) {
      var h = 0;
      for (i = 0; i < 4; i++) {
        c = TL.cards[i];
        var b = bump(t, c.rs + k * c.st, c.hl);
        if (b > h) h = b;
      }
      set(E.bands[k], 'opacity', String(r1(h * 100) / 100));
      set(E.docLines[k], 'fill', h > 0.001 ? mix(RGB_G30, RGB_B60, h) : COL.g30);
    }

    // 2) particles doc -> chip -> card i ; chip active bar
    var bar = 0;
    for (i = 0; i < 4; i++) {
      c = TL.cards[i];
      for (j = 0; j < NP; j++) {
        var dot = E.dots[i * NP + j];
        var u = (t - (c.emit + j * c.gap)) / c.D;
        if (u <= 0 || u >= 1) { set(dot, 'opacity', '0'); continue; }
        var d = easeP(u) * c.L;
        var p = pointAt(c.pts, d);
        var op = Math.min(1, d / 6, (c.L - d) / 6);
        set(dot, 'cx', String(r1(p[0])));
        set(dot, 'cy', String(r1(p[1])));
        set(dot, 'opacity', String(r1(op * 100) / 100));
        // chip occupies d in [24, 80] along the path
        var a = clamp01(Math.min(d - 16, 88 - d) / 8);
        if (a > bar) bar = a;
      }
    }
    set(E.chipBar, 'opacity', String(r1(bar * 100) / 100));

    // 3) cards: appear, focus, tag, type out lines
    for (i = 0; i < 4; i++) {
      c = TL.cards[i];
      s = c.s;
      var C = E.cards[i];
      set(C.g, 'opacity', gs);
      var app = easeE(prog(t, c.arrive, 180 * s));
      var foc = app * (1 - easeP(prog(t, c.typeEnd, 250)));
      var tg = easeE(prog(t, c.arrive + 60 * s, 240 * s));
      set(C.solid, 'opacity', String(r1(app * 100) / 100));
      set(C.focus, 'opacity', String(r1(foc * 100) / 100));
      set(C.tag, 'opacity', String(r1(tg * 100) / 100));
      set(C.tag, 'x', String(r1(CARD_X + 10 - 4 * (1 - tg))));
      for (k = 0; k < 3; k++) {
        var w = VARIANTS[i].lines[k] * easeP(prog(t, c.arrive + (90 + k * 140) * s, 300 * s));
        set(C.lines[k], 'width', String(r1(w)));
      }
    }

    // 4) fan-in: lit connectors + dots into the larger LM, then it fills
    var dr = easeP(prog(t, TL.finStart, TL.finDraw));
    for (i = 0; i < 4; i++) {
      var Lf = TL.fin[i].L;
      set(E.lit[i], 'stroke-dashoffset', String(r1(Lf * (1 - dr))));
      var fd = E.finDots[i];
      var uf = (t - TL.finPart) / TL.finPartDur;
      if (uf <= 0 || uf >= 1) { set(fd, 'opacity', '0'); continue; }
      var df = easeP(uf) * Lf;
      var pf = pointAt(TL.fin[i].pts, df);
      set(fd, 'cx', String(r1(pf[0])));
      set(fd, 'cy', String(r1(pf[1])));
      set(fd, 'opacity', String(r1(Math.min(1, df / 5, (Lf - df) / 5) * 100) / 100));
    }
    set(E.litHead, 'opacity', String(r1(prog(t, TL.finStart + TL.finDraw - 120, 120) * 100) / 100));
    var f = easeE(prog(t, TL.fillStart, TL.fillDur));
    var fh = r1(BOX.h * f), fy = String(r1(BOX.y + BOX.h - BOX.h * f));
    set(E.fill, 'y', fy);
    set(E.fill, 'height', String(fh));
    set(E.clipRect, 'y', fy);
    set(E.clipRect, 'height', String(fh));
  }

  /* ---------- lifecycle ---------- */
  var instances = [];
  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var qs = (window.location && window.location.search) || '';
  var forceStill = /[?&]still=1(?:&|$)/.test(qs);
  var mT = /[?&]figt=(\d+)/.exec(qs);            // debug: freeze the cycle at t ms
  var freezeT = mT ? Math.min(+mT[1], TL.cycle - 1) : -1;
  function isStill() { return forceStill || freezeT >= 0 || !!(mq && mq.matches); }
  function stillT() { return (freezeT >= 0 && !forceStill) ? freezeT : TL.holdStart; }
  var now = (window.performance && performance.now) ? function () { return performance.now(); } : function () { return Date.now(); };
  var raf = window.requestAnimationFrame ? window.requestAnimationFrame.bind(window) : function (cb) { return setTimeout(function () { cb(now()); }, 16); };
  var caf = window.cancelAnimationFrame ? window.cancelAnimationFrame.bind(window) : clearTimeout;

  function Inst(host) {
    this.E = build(host);
    this.visible = false;
    this.raf = 0;
    this.t0 = 0;
    var self = this;
    this.tick = function () {
      self.raf = 0;
      var t = (now() - self.t0) % TL.cycle;
      try { render(self.E, t); } catch (e) { return; }
      self.raf = raf(self.tick);
    };
  }
  Inst.prototype.start = function () {
    if (this.raf) return;
    if (isStill()) { render(this.E, stillT()); return; }
    this.t0 = now();
    render(this.E, 0);
    this.raf = raf(this.tick);
  };
  Inst.prototype.stop = function () {
    if (this.raf) { caf(this.raf); this.raf = 0; }
    render(this.E, isStill() ? stillT() : 0);
  };
  Inst.prototype.sync = function () {
    if (this.visible && !document.hidden && !isStill()) this.start();
    else this.stop();
  };

  function mount(host) {
    if (!host || host[MOUNTED] || (host.getAttribute && host.getAttribute('data-fig-mounted') === '1')) return;
    host[MOUNTED] = true;
    host.setAttribute('data-fig-mounted', '1');
    var inst = new Inst(host);
    instances.push(inst);
    inst.stop(); // initial static frame (t=0, or final frame if reduced motion)
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        for (var n = 0; n < entries.length; n++) {
          var en = entries[n];
          inst.visible = en.isIntersecting && en.intersectionRatio >= 0.3;
        }
        inst.sync();
      }, { threshold: [0, 0.3, 0.6, 1] });
      io.observe(host);
      inst.io = io;
    } else {
      inst.visible = true;
      inst.sync();
    }
  }

  function init() {
    injectCSS();
    var els = document.querySelectorAll(SEL);
    for (var n = 0; n < els.length; n++) mount(els[n]);
  }

  if (!window.__figDataGlobal) {
    window.__figDataGlobal = true;
    document.addEventListener('visibilitychange', function () {
      for (var n = 0; n < instances.length; n++) instances[n].sync();
    });
    if (mq) {
      var onMq = function () { for (var n = 0; n < instances.length; n++) instances[n].sync(); };
      if (mq.addEventListener) mq.addEventListener('change', onMq);
      else if (mq.addListener) mq.addListener(onMq);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
