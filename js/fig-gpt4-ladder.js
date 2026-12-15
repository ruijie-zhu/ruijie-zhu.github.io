/* fig-gpt4-ladder.js
   Thumbnail for "Unveiling the training FLOPs and scaling ladder of GPT-4" (/gpt4-scaling-ladder/).
   Nine smaller OpenAI runs sit on one fitted law; the fit is extrapolated 14,160x
   further in compute, where GPT-4 lands. Data copied from the post (no invented values).
   Plain browser JS, no dependencies. Mounts on every [data-fig="gpt4-ladder"]. */
(function () {
  'use strict';
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  var NAME = 'gpt4-ladder';
  var SEL = '[data-fig="' + NAME + '"]';
  var NS = 'http://www.w3.org/2000/svg';

  var COL = {
    ink: '#161616',      // gray-100
    ink2: '#525252',     // gray-70
    g30: '#c6c6c6',
    g20: '#e0e0e0',
    surface: '#f4f4f4',
    blue: '#0f62fe',     // blue-60: smaller models + fit
    magenta: '#9f1853'   // magenta-70: GPT-4 only
  };
  var MONO = "'IBM Plex Mono', 'SFMono-Regular', Menlo, Consolas, monospace";
  var SANS = "'IBM Plex Sans', 'Helvetica Neue', Arial, sans-serif";

  /* ---- data (from gpt4-scaling-ladder/index.html) --------------------------
     x = training compute in PF-days, loss in bits/token -> nats (x ln 2). */
  var RUNGS = [
    [0.00001210926887936, 5.64100699],
    [0.00030092360553813334, 4.15965159],
    [0.00276503596941312, 3.44122669],
    [0.014565066410796374, 2.97080662],
    [0.054218452861610665, 2.66679817],
    [0.16006453247788033, 2.47090631],
    [0.8909554950135535, 2.20039883],
    [3.3869790657402454, 2.01694325],
    [10.096888899373363, 1.89800792]
  ].map(function (r) { return { l: Math.log(r[0]) / Math.LN10, L: r[1] * Math.LN2 }; });
  var GPT4 = { l: Math.log(142968.5562703175) / Math.LN10, L: 1.25795041 * Math.LN2 };
  var LAST = RUNGS[RUNGS.length - 1];
  var RATIO_LOG = GPT4.l - LAST.l;                  // log10(14,159.6)
  var RATIO = Math.round(Math.pow(10, RATIO_LOG));  // 14,160
  // OpenAI's plotted fit, C in PF-days, L in nats/token.
  function law(l) { return 0.802 * Math.pow(10, -0.122 * l) + 0.71; }
  // 1 PF-day = 1e15 FLOP/s * 86,400 s = 8.64e19 FLOP (ticks are labelled in FLOP).
  var PFDAY_LOG = Math.log(8.64e19) / Math.LN10;

  /* ---- layout (viewBox 480 x 300) ------------------------------------------ */
  var X0 = 46, X1 = 456, LMIN = -5.05, LMAX = 5.3;   // log10 PF-days
  var Y0 = 24, Y1 = 256, LTOP = 4.0, LBOT = 0.2;     // loss, nats
  function sx(l) { return X0 + (l - LMIN) / (LMAX - LMIN) * (X1 - X0); }
  function sy(L) { return Y0 + (LTOP - L) / (LTOP - LBOT) * (Y1 - Y0); }
  var XL = sx(LAST.l), YL = sy(LAST.L);
  var XG = sx(GPT4.l), YG = sy(GPT4.L);
  var BR_Y = 246;                       // bracket line
  var R_DOT = 5, R_GPT = 6, RING = 2;   // marker radii (>= 8 units), surface ring

  /* ---- timeline (ms) -------------------------------------------------------- */
  var T = {
    dot0: 450, dotGap: 150, dotDur: 260,
    solid: 2150, solidDur: 700,
    suffix: 2800, suffixDur: 240,
    dash: 3050, dashDur: 700,
    br: 3950, brDur: 650,
    gpt: 4700, gptDur: 320,
    gptLab: 4900, labDur: 260,
    fade: 7250, fadeDur: 350,      // ~2.1 s hold on the full picture
    cycle: 8000
  };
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
  function clamp(p) { return p < 0 ? 0 : p > 1 ? 1 : p; }
  function prog(t, start, dur) { return clamp((t - start) / dur); }

  /* ---- helpers --------------------------------------------------------------- */
  function el(name, attrs, parent, text) {
    var n = document.createElementNS(NS, name);
    for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) n.setAttribute(k, attrs[k]);
    if (text !== undefined) n.textContent = text;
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
  function commas(v) { return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function fitPath(a, b) {              // sampled fit from log10 a to log10 b
    if (!(b > a)) return 'M' + f1(sx(a)) + ' ' + f1(sy(law(a)));
    var d = '', step = 0.05, l = a, first = true;
    for (;;) {
      if (l > b) l = b;
      d += (first ? 'M' : 'L') + f1(sx(l)) + ' ' + f1(sy(law(l)));
      first = false;
      if (l >= b) break;
      l += step;
    }
    return d;
  }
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
  // "10" with a raised exponent built from tspans (Plex webfont subsets lack U+2070-2079)
  function pow10(t, lead, exp, tail) {
    el('tspan', {}, t, lead + '10');
    el('tspan', { dy: -5 }, t, exp);
    if (tail) el('tspan', { dy: 5 }, t, tail);
    return t;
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
      preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': 'true', focusable: 'false',
      style: 'display:block;overflow:hidden'
    });

    /* static frame: two loss gridlines, baseline, few ticks */
    var axes = el('g', {}, svg);
    [3, 1].forEach(function (L) {
      el('line', { x1: X0, x2: X1, y1: f1(sy(L)), y2: f1(sy(L)), stroke: COL.g20, 'stroke-width': 1 }, axes);
      text(axes, 40, sy(L) + 4.5, L.toFixed(1), { mono: true, fill: COL.ink2, anchor: 'end' });
    });
    el('line', { x1: X0, x2: X1, y1: Y1, y2: Y1, stroke: COL.g30, 'stroke-width': 1 }, axes);
    ['16', '20', '24'].forEach(function (tk) {            // FLOP ticks
      var x = sx(+tk - PFDAY_LOG);
      el('line', { x1: f1(x), x2: f1(x), y1: Y1, y2: Y1 + 4, stroke: COL.g30, 'stroke-width': 1 }, axes);
      pow10(text(axes, x, Y1 + 22, undefined, { mono: true, fill: COL.ink2, anchor: 'middle' }), '', tk);
    });

    /* animated layer */
    var dyn = el('g', {}, svg);

    // compute gap: drop lines + bracket + label
    var dropL = el('line', { x1: f1(XL), x2: f1(XL), y1: f1(YL + R_DOT + RING + 3), y2: BR_Y + 4, stroke: COL.g30, 'stroke-width': 1, opacity: 0 }, dyn);
    var dropR = el('line', { x1: f1(XG), x2: f1(XG), y1: f1(YG + R_GPT + RING + 3), y2: BR_Y + 4, stroke: COL.g30, 'stroke-width': 1, opacity: 0 }, dyn);
    var brLine = el('line', { x1: f1(XL), x2: f1(XL), y1: BR_Y, y2: BR_Y, stroke: COL.ink2, 'stroke-width': 1, opacity: 0 }, dyn);
    var brTickL = el('line', { x1: f1(XL), x2: f1(XL), y1: BR_Y - 4, y2: BR_Y + 4, stroke: COL.ink2, 'stroke-width': 1, opacity: 0 }, dyn);
    var brTickR = el('line', { x1: f1(XL), x2: f1(XL), y1: BR_Y - 4, y2: BR_Y + 4, stroke: COL.ink2, 'stroke-width': 1, opacity: 0 }, dyn);
    var cx = (XL + XG) / 2;
    var brNum = text(dyn, cx - 16, BR_Y - 10, '1\u00d7', { mono: true, anchor: 'end' });
    var brWords = text(dyn, cx - 12, BR_Y - 10, 'more compute', { fill: COL.ink2 });
    set(brNum, 'opacity', '0'); set(brWords, 'opacity', '0');

    // fitted law: solid through the nine runs, dashed beyond them to GPT-4's compute
    var solid = el('path', { d: '', fill: 'none', stroke: COL.blue, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, dyn);
    var dashed = el('path', { d: '', fill: 'none', stroke: COL.blue, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'butt', 'stroke-dasharray': '5 4' }, dyn);

    // the nine smaller models
    var dots = RUNGS.map(function (r) {
      var g = el('g', { transform: 'translate(' + f1(sx(r.l)) + ' ' + f1(sy(r.L)) + ') scale(0)' }, dyn);
      g.__x = f1(sx(r.l)); g.__y = f1(sy(r.L));
      el('circle', { r: R_DOT + RING, fill: COL.surface }, g);
      el('circle', { r: R_DOT, fill: COL.blue }, g);
      return g;
    });

    // GPT-4
    var gpt = el('g', { transform: 'translate(' + f1(XG) + ' ' + f1(YG) + ') scale(0)' }, dyn);
    el('circle', { r: R_GPT + RING, fill: COL.surface }, gpt);
    el('circle', { r: R_GPT, fill: COL.magenta }, gpt);

    // labels
    var cnt = el('text', { x: 100, y: 36, 'font-size': 13, opacity: 0 }, dyn);
    var cntNum = el('tspan', { 'font-family': MONO, fill: COL.blue }, cnt, '0/9');
    el('tspan', { 'font-family': SANS, fill: COL.ink }, cnt, ' smaller models');
    var suffix = text(dyn, 100, 54, 'fit one formula', { fill: COL.ink2 });
    set(suffix, 'opacity', '0');
    var gLab1 = text(dyn, X1, 164, 'GPT-4', { size: 14, weight: 600, anchor: 'end' });
    var gLab2 = pow10(text(dyn, X1, 186, undefined, { mono: true, anchor: 'end' }), '1.24\u00d7', '25', ' FLOP');
    set(gLab1, 'opacity', '0'); set(gLab2, 'opacity', '0');

    host.appendChild(svg);

    /* pure function of time: every element's state at t (ms into the cycle) */
    function render(t) {
      var i, e, n = 0;
      for (i = 0; i < dots.length; i++) {
        var s0 = T.dot0 + i * T.dotGap;
        if (t >= s0) n = i + 1;
        e = EXPR(prog(t, s0, T.dotDur));
        set(dots[i], 'transform', 'translate(' + dots[i].__x + ' ' + dots[i].__y + ') scale(' + e.toFixed(3) + ')');
      }
      if (cntNum.textContent !== n + '/9') cntNum.textContent = n + '/9';
      set(cnt, 'opacity', EXPR(prog(t, T.dot0, 220)).toFixed(3));
      set(suffix, 'opacity', EXPR(prog(t, T.suffix, T.suffixDur)).toFixed(3));

      e = PROD(prog(t, T.solid, T.solidDur));
      set(solid, 'd', e > 0 ? fitPath(LMIN, LMIN + (LAST.l - LMIN) * e) : '');
      e = PROD(prog(t, T.dash, T.dashDur));
      set(dashed, 'd', e > 0 ? fitPath(LAST.l, LAST.l + RATIO_LOG * e) : '');

      e = PROD(prog(t, T.br, T.brDur));
      var on = t >= T.br ? '1' : '0';
      var xf = f1(XL + (XG - XL) * e);
      set(brLine, 'opacity', on); set(brTickL, 'opacity', on); set(brTickR, 'opacity', on);
      set(brLine, 'x2', xf); set(brTickR, 'x1', xf); set(brTickR, 'x2', xf);
      // multiplier tracks the bracket tip on the log axis: 10^(revealed decades)
      var mult = e >= 1 ? RATIO : Math.max(1, Math.round(Math.pow(10, RATIO_LOG * e)));
      var label = commas(mult) + '\u00d7';
      if (brNum.textContent !== label) brNum.textContent = label;
      var lo = EXPR(prog(t, T.br, 220)).toFixed(3);
      set(brNum, 'opacity', lo); set(brWords, 'opacity', lo); set(dropL, 'opacity', lo);
      set(dropR, 'opacity', EXPR(prog(t, T.br + T.brDur - 120, 220)).toFixed(3));

      e = EXPR(prog(t, T.gpt, T.gptDur));
      set(gpt, 'transform', 'translate(' + f1(XG) + ' ' + f1(YG) + ') scale(' + e.toFixed(3) + ')');
      lo = EXPR(prog(t, T.gptLab, T.labDur)).toFixed(3);
      set(gLab1, 'opacity', lo); set(gLab2, 'opacity', lo);

      set(dyn, 'opacity', t >= T.fade ? (1 - PROD(prog(t, T.fade, T.fadeDur))).toFixed(3) : '1');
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
