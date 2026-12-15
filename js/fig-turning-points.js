/* fig-turning-points.js
   Thumbnail for "Can AI see a turning point coming?" (/turning-points/).
   "News breaks, the odds flip." Left: a quiet newspaper front page. Right: one big number,
   the crowd's price on the page's featured market (37% one hour before the turning point;
   the five models' average 29%). A BREAKING banner and an abstract black headline slam onto
   the page, the number counts through the real hourly price path to 100% and the market
   resolves YES; a recap row shows neither forecast saw it coming.
   The headline is bars only: no news text is invented. Data copied from
   turning-points/markets.json (no invented values).
   Plain browser JS, no dependencies. Mounts on every [data-fig="turning-points"]. */
(function () {
  'use strict';
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  var NAME = 'turning-points';
  var SEL = '[data-fig="' + NAME + '"]';
  var NS = 'http://www.w3.org/2000/svg';

  var COL = {
    ink: '#161616',      // gray-100: paper outline, headline bars, key numbers
    ink2: '#525252',     // gray-70: secondary text, masthead, calm bar fill
    g50: '#8d8d8d',      // gray-50: the quiet old headline
    g30: '#c6c6c6',      // gray-30: body text lines, rules
    g20: '#e0e0e0',      // gray-20: bar track, AI chip
    white: '#ffffff',    // paper, banner text
    blue: '#0f62fe'      // blue-60: BREAKING banner, the flipped number + bar
  };
  var MONO = "'IBM Plex Mono', 'SFMono-Regular', Menlo, Consolas, monospace";
  var SANS = "'IBM Plex Sans', 'Helvetica Neue', Arial, sans-serif";

  /* ---- data: turning-points/markets.json, market id "6935440" -----------------
     q   "Jensen Huang announced resignation or removal by December 31, 2027?"
     h   hourly crowd price [hour relative to onset 2026-11-11T22:00Z, price]; kept -1h..+18h
     cps the h = -1 checkpoint: hp = crowd, avg = mean of the five models
         (opus .27, fable .36, carbon .24, sol .26, astra .32).  out = 1 (resolved YES). */
  var PRICE = [
    [-1, 0.365],
    [0, 0.445], [1, 0.805], [2, 0.92], [3, 0.905], [4, 0.88], [5, 0.945],
    [6, 0.905], [7, 0.88], [8, 0.835], [9, 0.865], [10, 0.875], [11, 0.84],
    [12, 0.78], [13, 0.795], [14, 0.845], [15, 0.84], [16, 0.9995], [17, 0.9995],
    [18, 1.0]
  ];
  var CP = { h: -1, hp: 0.365, avg: 0.29 };
  var OUT = 1;
  var QUESTION = 'Jensen Huang exit by end-2027?';   // q: "... resignation or removal by December 31, 2027?"
  function pctN(p) { return String(Math.round(p * 100)); }   // same rounding as the page (0.365 -> 37)

  /* ---- layout (viewBox 480 x 300) ------------------------------------------ */
  // left: the front page
  var PX = 24, PY = 24, PW = 180, PH = 252;         // paper
  var CX0 = 38, CX1 = 190, CW = CX1 - CX0;          // type area inside the paper (152)
  var COLS = 3, CGAP = 7, COLW = (CW - (COLS - 1) * CGAP) / COLS;   // three 46-unit columns
  var LINE0 = 122, LSTEP = 8, LROWS = 18, LH = 3;   // body text lines
  var BAN_Y = 90, BAN_H = 20;                       // BREAKING banner
  var HL_Y = [118, 134], HL_H = 12;                 // the abstract black headline (2 lines of bars)
  var HL_W = [[60, 38, 46], [52, 66]];              // "word" widths, 4-unit gaps
  var OLD_W = [[58, 36, 50], [44, 62]];             // the quiet headline before the news
  var OLD_Y = [94, 105], OLD_H = 7;
  var PUSH = 62;                                    // BREAKING pushes the old page down this far
  var BCX = (CX0 + CX1) / 2, BCY = (BAN_Y + HL_Y[1] + HL_H) / 2;   // slam scale origin
  // right: the number
  var RX = 232, RX1 = 464, BW = RX1 - RX;
  var Q_Y = 56, CROWD_Y = 92, NUM_Y = 156, BAR_Y = 170, BAR_H = 6, RES_Y = 198;
  var RULE_Y = 226, ROW_Y = 252;
  var CHIP_X = 360, CHIP_Y = 122, CHIP_W = 64, CHIP_H = 22;

  /* ---- timeline (ms) -------------------------------------------------------- */
  var T = {
    page: 100, pageDur: 260,                         // stamp + quiet headline
    line0: 250, lineRow: 40, lineCol: 110, lineDur: 240,   // gray lines settle in
    num: 600, numDur: 320, barDur: 600,              // crowd 37%
    chip: 1300, chipDur: 280,                        // AI 29%
    slam: 2800, slamDur: 170, brkIn: 70, pushDur: 220,     // BREAKING
    shakeDur: 260, shakePer: 65, shakeAmp: 2.5,
    flip: 3200, chipOut: 200,                        // count-up (see KEY)
    res: 5350, resDur: 260,                          // resolved YES
    row: 5700, rowDur: 320,                          // 1h before: crowd 37% . AI 29%
    fade: 8550, fadeDur: 350,                        // ~2.5 s hold, quick reset
    cycle: 9000
  };
  // count-up: [ms, hour]. The jump (-1h..+2h) gets 200 ms/hour, the wobble ~80 ms/hour.
  var KEY = [[3200, -1], [3800, 2], [4900, 16], [5300, 18]];
  var FINAL = T.fade - 1;

  /* ---- easing: Carbon curves ------------------------------------------------ */
  function bezier(x1, y1, x2, y2) {
    function A(a, b) { return 1 - 3 * b + 3 * a; }
    function B(a, b) { return 3 * b - 6 * a; }
    function C(a) { return 3 * a; }
    function at(t, a, b) { return ((A(a, b) * t + B(a, b)) * t + C(a)) * t; }
    function slope(t, a, b) { return 3 * A(a, b) * t * t + 2 * B(a, b) * t + C(a); }
    return function (x) {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      var t = x, i;
      for (i = 0; i < 8; i++) {
        var s = slope(t, x1, x2);
        if (Math.abs(s) < 1e-6) break;
        t -= (at(t, x1, x2) - x) / s;
      }
      if (!(t >= 0 && t <= 1) || Math.abs(at(t, x1, x2) - x) > 1e-4) {
        var lo = 0, hi = 1;
        t = x;
        for (i = 0; i < 40; i++) {
          var v = at(t, x1, x2);
          if (Math.abs(v - x) < 1e-6) break;
          if (v < x) lo = t; else hi = t;
          t = (lo + hi) / 2;
        }
      }
      return at(t, y1, y2);
    };
  }
  var PROD = bezier(0.2, 0, 0.38, 0.9);   // productive
  var EXPR = bezier(0, 0, 0.3, 1);        // expressive entrance
  var SLAM = bezier(0.4, 0.14, 1, 1);     // expressive exit (accelerates into the page)
  function clamp(p) { return p < 0 ? 0 : p > 1 ? 1 : p; }
  function prog(t, start, dur) { return clamp((t - start) / dur); }

  /* ---- helpers --------------------------------------------------------------- */
  function el(name, attrs, parent, txt) {
    var n = document.createElementNS(NS, name);
    for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) n.setAttribute(k, attrs[k]);
    if (txt !== undefined) n.textContent = txt;
    if (parent) parent.appendChild(n);
    return n;
  }
  function set(n, k, v) {               // cached setAttribute
    var c = n.__figc || (n.__figc = {});
    if (c[k] === v) return;
    c[k] = v;
    n.setAttribute(k, v);
  }
  function f1(v) { return (Math.round(v * 10) / 10).toString(); }
  function text(parent, x, y, str, o) {
    o = o || {};
    return el('text', {
      x: f1(x), y: f1(y),
      'font-family': o.mono ? MONO : SANS,
      'font-size': o.size || 13,
      'font-weight': o.weight || 400,
      fill: o.fill || COL.ink,
      'text-anchor': o.anchor || 'start'
    }, parent, str);
  }
  function span(t, str, o) {
    return el('tspan', {
      'font-family': o.mono ? MONO : SANS,
      'font-weight': o.weight || 400,
      fill: o.fill || COL.ink
    }, t, str);
  }
  function priceAt(h) {                 // linear between hourly prints
    if (h <= PRICE[0][0]) return PRICE[0][1];
    for (var i = 1; i < PRICE.length; i++) {
      if (h <= PRICE[i][0]) {
        var a = PRICE[i - 1], b = PRICE[i];
        return a[1] + (b[1] - a[1]) * (h - a[0]) / (b[0] - a[0]);
      }
    }
    return PRICE[PRICE.length - 1][1];
  }
  function hourAt(t) {                  // hour of the count-up at cycle time t (KEY, linear)
    if (t <= KEY[0][0]) return KEY[0][1];
    for (var i = 1; i < KEY.length; i++) {
      if (t <= KEY[i][0]) {
        var a = KEY[i - 1], b = KEY[i];
        return a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]);
      }
    }
    return KEY[KEY.length - 1][1];
  }
  function rect(parent, x, y, w, h, fill) {
    return el('rect', { x: f1(x), y: f1(y), width: f1(w), height: f1(h), fill: fill }, parent);
  }
  function bars(parent, y, widths, h, fill) {   // a row of "words": square bars, 4-unit gaps
    var x = CX0;
    widths.forEach(function (w) { rect(parent, x, y, w, h, fill); x += w + 4; });
  }
  var uid = 0;

  function injectCss() {
    if (document.getElementById('fig-' + NAME + '-css')) return;
    var st = document.createElement('style');
    st.id = 'fig-' + NAME + '-css';
    st.textContent = SEL + ' > svg{display:block;overflow:hidden}';
    (document.head || document.documentElement).appendChild(st);
  }

  /* ---- motion preferences ---------------------------------------------------- */
  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  function reduced() { return !!(mq && mq.matches); }
  var qs = (window.location && window.location.search) || '';
  var STILL = /[?&]still=1(&|$)/.test(qs);
  var FREEZE = (function () { var m = qs.match(/[?&]figt=(\d+)/); return m ? +m[1] : -1; })();

  /* ---- mount ------------------------------------------------------------------ */
  function mount(host) {
    if (!host || host.getAttribute('data-fig-mounted') === NAME) return;
    host.setAttribute('data-fig-mounted', NAME);

    var svg = el('svg', {
      viewBox: '0 0 480 300', width: '100%', height: '100%',
      preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': 'true', focusable: 'false'
    });

    /* ---- left: the front page. Outline, masthead and rules are static. ---- */
    var clipId = 'fig-tp-clip-' + (++uid) + '-' + Math.random().toString(36).slice(2, 7);
    var defs = el('defs', {}, svg);
    var cp = el('clipPath', { id: clipId }, defs);
    rect(cp, PX, BAN_Y - 6, PW, PY + PH - 8 - (BAN_Y - 6), COL.ink);   // pushed lines vanish at the page foot

    var paper = el('g', {}, svg);                 // shakes on impact
    el('rect', { x: PX, y: PY, width: PW, height: PH, fill: COL.white, stroke: COL.ink, 'stroke-width': 1 }, paper);
    rect(paper, BCX - 54, 34, 108, 12, COL.ink2);                    // masthead
    [54, 57].forEach(function (y) {                                   // double rule
      el('line', { x1: CX0, x2: CX1, y1: y, y2: y, stroke: COL.ink, 'stroke-width': 1 }, paper);
    });
    rect(paper, CX0, 66, 54, 3, COL.g30);                             // dateline
    var stamp = text(paper, CX1, 71.5, 'T−1h', { mono: true, anchor: 'end' });
    el('line', { x1: CX0, x2: CX1, y1: 79, y2: 79, stroke: COL.g30, 'stroke-width': 1 }, paper);

    // the quiet page: a modest gray headline and three columns of text lines
    var body = el('g', {}, el('g', { 'clip-path': 'url(#' + clipId + ')' }, paper));
    var oldHl = el('g', {}, body);
    bars(oldHl, OLD_Y[0], OLD_W[0], OLD_H, COL.g50);
    bars(oldHl, OLD_Y[1], OLD_W[1], OLD_H, COL.g50);
    var lines = [];
    for (var c = 0; c < COLS; c++) {
      for (var r = 0; r < LROWS; r++) {
        var w = (r + 2 * c) % 6 === 5 && r < LROWS - 1 ? COLW * (0.45 + 0.1 * c) : COLW;   // paragraph ends
        var ln = rect(body, CX0 + c * (COLW + CGAP), LINE0 + r * LSTEP, w, LH, COL.g30);
        ln.__y = LINE0 + r * LSTEP;
        ln.__t0 = T.line0 + r * T.lineRow + c * T.lineCol;
        lines.push(ln);
      }
    }

    // BREAKING: blue banner + abstract black headline (bars only, no words about anyone)
    var brk = el('g', { opacity: 0 }, paper);
    rect(brk, CX0, BAN_Y, CW, BAN_H, COL.blue);
    var bt = text(brk, CX0 + 8, BAN_Y + 14.5, 'BREAKING', { weight: 600, fill: COL.white });
    bt.setAttribute('letter-spacing', '1');
    bars(brk, HL_Y[0], HL_W[0], HL_H, COL.ink);
    bars(brk, HL_Y[1], HL_W[1], HL_H, COL.ink);

    /* ---- right: the market and one big number ---- */
    text(svg, RX, Q_Y, QUESTION);                                     // static
    rect(svg, RX, BAR_Y, BW, BAR_H, COL.g20);                         // static 0-100% track
    var rdyn = el('g', {}, svg);
    var numG = el('g', { opacity: 0 }, rdyn);
    text(numG, RX, CROWD_Y, 'crowd', { fill: COL.ink2 });
    var num = el('text', {
      x: RX, y: NUM_Y, 'font-family': SANS, 'font-weight': 300, 'font-size': 64, fill: COL.ink
    }, numG);
    var numN = el('tspan', {}, num, pctN(CP.hp));
    el('tspan', { 'font-size': 36 }, num, '%');
    var barFill = rect(rdyn, RX, BAR_Y, 0, BAR_H, COL.ink2);

    var chip = el('g', { opacity: 0 }, rdyn);                         // AI 29%
    rect(chip, CHIP_X, CHIP_Y, CHIP_W, CHIP_H, COL.g20);
    var ct = text(chip, CHIP_X + CHIP_W / 2, CHIP_Y + 15.5, undefined, { anchor: 'middle' });
    span(ct, 'AI ', { fill: COL.ink2 });
    span(ct, pctN(CP.avg) + '%', { mono: true, fill: COL.ink });

    var res = text(rdyn, RX1, RES_Y, undefined, { anchor: 'end' });
    span(res, 'resolved ', { fill: COL.ink2 });
    span(res, OUT ? 'YES' : 'NO', { weight: 600, fill: COL.ink });
    set(res, 'opacity', '0');

    var row = el('g', { opacity: 0 }, rdyn);                          // who saw it coming
    el('line', { x1: RX, x2: RX1, y1: RULE_Y, y2: RULE_Y, stroke: COL.g30, 'stroke-width': 1 }, row);
    var rt = text(row, RX, ROW_Y);
    span(rt, '1h before: crowd ', { fill: COL.ink2 });
    span(rt, pctN(CP.hp) + '%', { mono: true, fill: COL.ink });
    span(rt, ' · AI ', { fill: COL.ink2 });
    span(rt, pctN(CP.avg) + '%', { mono: true, fill: COL.ink });

    injectCss();
    host.appendChild(svg);

    /* pure function of time: every element's state at t (ms into the cycle) */
    function render(t) {
      var e, i, n;
      var k = t >= T.fade ? 1 - PROD(prog(t, T.fade, T.fadeDur)) : 1;   // quick reset

      // 1. calm: stamp + quiet headline, then the gray lines settle into the page
      e = EXPR(prog(t, T.page, T.pageDur));
      set(stamp, 'opacity', (e * k).toFixed(3));
      set(oldHl, 'opacity', e.toFixed(3));
      for (i = 0; i < lines.length; i++) {
        n = lines[i];
        e = EXPR(prog(t, n.__t0, T.lineDur));
        set(n, 'opacity', e.toFixed(3));
        set(n, 'y', f1(n.__y - 5 * (1 - e)));
      }

      // 2. BREAKING slams in (scale 1.15 -> 1), pushes the old page down, the paper shakes
      var s = 1.15 - 0.15 * SLAM(prog(t, T.slam, T.slamDur));
      set(brk, 'opacity', (PROD(prog(t, T.slam, T.brkIn)) * k).toFixed(3));
      set(brk, 'transform', 'translate(' + f1(BCX) + ' ' + f1(BCY) + ') scale(' + s.toFixed(4) +
        ') translate(' + f1(-BCX) + ' ' + f1(-BCY) + ')');
      set(body, 'transform', 'translate(0 ' + f1(PUSH * PROD(prog(t, T.slam, T.pushDur))) + ')');
      set(body, 'opacity', k.toFixed(3));
      var tau = t - T.slam - T.slamDur, dx = 0;
      if (tau > 0 && tau < T.shakeDur) {
        dx = T.shakeAmp * Math.sin(2 * Math.PI * tau / T.shakePer) * (1 - tau / T.shakeDur);
      }
      set(paper, 'transform', 'translate(' + f1(dx) + ' 0)');

      // 3. the odds flip: count through the real hourly path; the stamp follows the hour
      var h = hourAt(t), p = t < T.flip ? CP.hp : priceAt(h);
      var st = t < T.slam ? 'T−1h' : 'T+' + Math.max(0, Math.floor(h + 1e-6)) + 'h';
      if (stamp.textContent !== st) stamp.textContent = st;
      var v = pctN(p);
      if (numN.textContent !== v) numN.textContent = v;
      var hot = t >= T.flip && p >= 0.5;
      set(num, 'fill', hot ? COL.blue : COL.ink);
      e = EXPR(prog(t, T.num, T.numDur));
      set(numG, 'opacity', e.toFixed(3));
      set(numG, 'transform', 'translate(0 ' + f1(8 * (1 - e)) + ')');
      var fill = t < T.flip ? CP.hp * EXPR(prog(t, T.num, T.barDur)) : p;
      set(barFill, 'width', f1(BW * fill));
      set(barFill, 'fill', hot ? COL.blue : COL.ink2);
      e = EXPR(prog(t, T.chip, T.chipDur));
      set(chip, 'opacity', (e * (1 - PROD(prog(t, T.flip, T.chipOut)))).toFixed(3));
      set(chip, 'transform', 'translate(' + f1(-8 * (1 - e)) + ' 0)');
      set(res, 'opacity', EXPR(prog(t, T.res, T.resDur)).toFixed(3));

      // 4. who saw it coming
      e = EXPR(prog(t, T.row, T.rowDur));
      set(row, 'opacity', e.toFixed(3));
      set(row, 'transform', 'translate(0 ' + f1(6 * (1 - e)) + ')');

      set(rdyn, 'opacity', k.toFixed(3));
    }

    /* lifecycle: loop only while >= 30% visible and the tab is visible */
    var raf = 0, t0 = -1, running = false, inView = false;
    function frame(now) {
      if (!running) return;
      if (t0 < 0) t0 = now;
      render((now - t0) % T.cycle);
      raf = window.requestAnimationFrame(frame);
    }
    function start() {
      if (running) return;
      running = true; t0 = -1;
      render(0);
      raf = window.requestAnimationFrame(frame);
    }
    function stop() {
      running = false;
      if (raf) window.cancelAnimationFrame(raf);
      raf = 0;
      render(FREEZE >= 0 ? FREEZE % T.cycle : FINAL);
    }
    function update() {
      var animate = inView && !document.hidden && !STILL && FREEZE < 0 && !reduced() &&
        typeof window.requestAnimationFrame === 'function';
      if (animate) start(); else stop();
    }

    render(FREEZE >= 0 ? FREEZE % T.cycle : FINAL);   // meaningful final frame until it animates
    if ('IntersectionObserver' in window) {
      var io = new window.IntersectionObserver(function (entries) {
        for (var k = 0; k < entries.length; k++) {
          inView = entries[k].isIntersecting && entries[k].intersectionRatio >= 0.299;
        }
        update();
      }, { threshold: [0, 0.3, 0.6, 1] });
      io.observe(host);
    } else {
      inView = true;
    }
    document.addEventListener('visibilitychange', update);
    if (mq) {
      if (mq.addEventListener) mq.addEventListener('change', update);
      else if (mq.addListener) mq.addListener(update);
    }
    update();
  }

  function init() {
    var nodes = document.querySelectorAll(SEL);
    for (var i = 0; i < nodes.length; i++) {
      try { mount(nodes[i]); } catch (err) { if (window.console) window.console.error('[fig-' + NAME + ']', err); }
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
