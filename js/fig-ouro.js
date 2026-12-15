/*
 * fig-ouro.js — "Ouro" looped language model figure (IBM Carbon style).
 * One shared 2.6B block is applied 4 times: a token enters at x, passes up
 * through the same 4 layer bars, loops around the track back into the SAME
 * block, and after the 4th pass exits to y ("≈ 8B-scale quality").
 * Plain browser JS, no dependencies. Mounts on every [data-fig="ouro"].
 */
(function () {
  'use strict';
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  var NAME = 'ouro';
  var NS = 'http://www.w3.org/2000/svg';

  /* ---- Carbon palette ---- */
  var G100 = '#161616', G70 = '#525252', G50 = '#8d8d8d', G30 = '#c6c6c6',
      G20 = '#e0e0e0', G10 = '#f4f4f4', WHITE = '#ffffff';
  var B70 = '#0043ce', B60 = '#0f62fe', B40 = '#78a9ff', B20 = '#d0e2ff';
  var TOKEN_COLORS = [B20, B40, B60, B70]; // fill during pass 1..4

  /* ---- geometry (viewBox 480 x 300) ---- */
  var SX = 168;                                   // spine x (through block)
  var BLK = { x: 120, y: 106, w: 96, h: 88 };     // shared block tile
  var BLK_BOT = BLK.y + BLK.h;                    // 194
  var BAR = { x: 128, w: 80, h: 12, y0: 114, step: 20, n: 4 };
  var RX = 316, TOP = 72, BOT = 228, R = 12;      // loop track
  var IN_Y = 256, OUT_Y = 44, TOK = 12;           // x / y slot centres
  var STACK = { x: 352, y: 49, w: 96, h: 202, n: 12, bh: 10, gap: 6, pad: 8 };

  var D_IN = 'M' + SX + ',' + IN_Y + 'V' + BLK_BOT;
  var D_OUT = 'M' + SX + ',' + BLK.y + 'V' + OUT_Y;
  var D_LOOP =
    'M' + SX + ',' + BLK.y +
    'V' + (TOP + R) +
    'A' + R + ',' + R + ' 0 0 1 ' + (SX + R) + ',' + TOP +
    'H' + (RX - R) +
    'A' + R + ',' + R + ' 0 0 1 ' + RX + ',' + (TOP + R) +
    'V' + (BOT - R) +
    'A' + R + ',' + R + ' 0 0 1 ' + (RX - R) + ',' + BOT +
    'H' + (SX + R) +
    'A' + R + ',' + R + ' 0 0 1 ' + SX + ',' + (BOT - R) +
    'V' + BLK_BOT;

  var ARC = Math.PI * R / 2;
  var L_IN_FB = IN_Y - BLK_BOT;
  var L_OUT_FB = BLK.y - OUT_Y;
  var L_LOOP_FB = (BLK.y - TOP - R) + (RX - SX - 2 * R) * 2 + (BOT - TOP - 2 * R) +
                  (BOT - R - BLK_BOT) + 4 * ARC;
  var ARROW_Y = 118;                               // arrowhead on right side
  var ARROW_AT = ((BLK.y - TOP - R) + ARC + (RX - SX - 2 * R) + ARC + (ARROW_Y - TOP - R)) / L_LOOP_FB;

  /* ---- timeline (ms) ---- */
  var T_TOKIN = 280;
  var T_IN0 = 300, D_INMOVE = 450;
  var D_PASS = 520, D_LOOPMOVE = 800;
  function tPass(k) { return T_IN0 + D_INMOVE + (k - 1) * (D_PASS + D_LOOPMOVE); } // k = 1..4
  var T_OUT0 = tPass(4) + D_PASS, D_OUTMOVE = 380;
  var T_REV0 = T_OUT0 + D_OUTMOVE + 80, D_REV = 500;
  var T_HOLD_END = T_REV0 + D_REV + 1800;
  var D_FADE = 350;
  var CYCLE = T_HOLD_END + D_FADE;                 // ~8.3 s
  var T_FINAL = T_REV0 + D_REV + 20;               // static / reduced-motion frame

  /* ---- easing ---- */
  function bezier(p1x, p1y, p2x, p2y) {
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
        if (x > e) lo = t; else hi = t;
        t = (lo + hi) / 2;
      }
      return sy(t);
    };
  }
  var productive = bezier(0.2, 0, 0.38, 0.9);
  var expressive = bezier(0, 0, 0.3, 1);
  function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }
  function prog(t, t0, d) { return clamp01((t - t0) / d); }

  /* ---- colour mixing ---- */
  function rgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  var RGB = {};
  function mix(a, b, t) {
    if (t <= 0) return a;
    if (t >= 1) return b;
    var A = RGB[a] || (RGB[a] = rgb(a)), B = RGB[b] || (RGB[b] = rgb(b));
    return 'rgb(' + Math.round(A[0] + (B[0] - A[0]) * t) + ',' +
      Math.round(A[1] + (B[1] - A[1]) * t) + ',' +
      Math.round(A[2] + (B[2] - A[2]) * t) + ')';
  }

  /* ---- DOM helpers ---- */
  function mk(tag, attrs, parent) {
    var n = document.createElementNS(NS, tag);
    if (attrs) for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function txt(parent, x, y, s, cls, anchor, fill) {
    var n = mk('text', { x: x, y: y, 'class': cls, 'text-anchor': anchor || 'start', fill: fill || G70 }, parent);
    n.textContent = s;
    return n;
  }

  function injectCSS() {
    if (document.getElementById('fig-' + NAME + '-css')) return;
    var s = document.createElement('style');
    s.id = 'fig-' + NAME + '-css';
    var sc = '[data-fig="' + NAME + '"]';
    s.textContent =
      sc + ' > svg.fig-ouro-svg{display:block;width:100%;height:100%}' +
      sc + ' .fo-mono{font-family:"IBM Plex Mono",ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:13px;font-weight:400}' +
      sc + ' .fo-sans{font-family:"IBM Plex Sans","Helvetica Neue",Arial,sans-serif;font-size:13px;font-weight:400}';
    (document.head || document.documentElement).appendChild(s);
  }

  /* ---- reduced motion ---- */
  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var forceStill = /[?&]still=1(?:&|$)/.test(window.location.search || '');
  function isStill() { return forceStill || !!(mq && mq.matches); }

  var instances = [];

  function mount(host) {
    if (host.__figOuro || host.querySelector('svg.fig-ouro-svg')) return null;

    var svg = mk('svg', {
      'class': 'fig-ouro-svg', viewBox: '0 0 480 300', width: '100%', height: '100%',
      preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': 'true', focusable: 'false'
    });

    /* comparison: a much taller 8B stack (faint, dashed) */
    var stackG = mk('g', null, svg);
    var stackFrame = mk('rect', {
      x: STACK.x, y: STACK.y, width: STACK.w, height: STACK.h, fill: 'none',
      stroke: G30, 'stroke-width': 1, 'stroke-dasharray': '3 3'
    }, stackG);
    var stackBars = [];
    for (var s = 0; s < STACK.n; s++) {
      stackBars.push(mk('rect', {
        x: STACK.x + STACK.pad, y: STACK.y + STACK.pad + s * (STACK.bh + STACK.gap),
        width: STACK.w - 2 * STACK.pad, height: STACK.bh, fill: G20,
        stroke: 'none'
      }, stackG));
    }
    txt(svg, STACK.x + STACK.w / 2, STACK.y + STACK.h + 20, '8B', 'fo-mono', 'middle', G70);

    /* base track (gray-30) */
    var base = { fill: 'none', stroke: G30, 'stroke-width': 1.5, 'stroke-linejoin': 'miter' };
    var pIn = mk('path', Object.assign({ d: D_IN }, base), svg);
    var pLoop = mk('path', Object.assign({ d: D_LOOP }, base), svg);
    var pOut = mk('path', Object.assign({ d: D_OUT }, base), svg);
    mk('polygon', {
      points: (RX - 4.5) + ',' + (ARROW_Y - 3) + ' ' + (RX + 4.5) + ',' + (ARROW_Y - 3) + ' ' + RX + ',' + (ARROW_Y + 4),
      fill: G50
    }, svg);

    /* growing blue trail */
    var dynBelow = mk('g', null, svg);
    var trail = { fill: 'none', stroke: B60, 'stroke-width': 1.5 };
    var tIn = mk('path', Object.assign({ d: D_IN }, trail), dynBelow);
    var tLoop = mk('path', Object.assign({ d: D_LOOP }, trail), dynBelow);
    var tOut = mk('path', Object.assign({ d: D_OUT }, trail), dynBelow);
    var arrowBlue = mk('polygon', {
      points: (RX - 4.5) + ',' + (ARROW_Y - 3) + ' ' + (RX + 4.5) + ',' + (ARROW_Y - 3) + ' ' + RX + ',' + (ARROW_Y + 4),
      fill: B60, opacity: 0
    }, dynBelow);

    /* x / y slots */
    var slot = { width: TOK, height: TOK, fill: G10, stroke: G50, 'stroke-width': 1 };
    mk('rect', Object.assign({ x: SX - TOK / 2, y: IN_Y - TOK / 2 }, slot), svg);
    mk('rect', Object.assign({ x: SX - TOK / 2, y: OUT_Y - TOK / 2 }, slot), svg);
    txt(svg, SX - 14, IN_Y + 4.5, 'x', 'fo-mono', 'end', G70);
    txt(svg, SX - 14, OUT_Y + 4.5, 'y', 'fo-mono', 'end', G70);

    /* the shared block */
    mk('rect', { x: BLK.x, y: BLK.y, width: BLK.w, height: BLK.h, fill: WHITE, stroke: G30, 'stroke-width': 1 }, svg);
    var bars = [];
    for (var b = 0; b < BAR.n; b++) {
      bars.push(mk('rect', {
        x: BAR.x, y: BAR.y0 + b * BAR.step, width: BAR.w, height: BAR.h,
        fill: G20, stroke: G30, 'stroke-width': 1
      }, svg));
    }
    txt(svg, BLK.x - 12, 146, 'shared block', 'fo-sans', 'end', G70);
    txt(svg, BLK.x - 12, 164, '2.6B × 4', 'fo-mono', 'end', G100);

    /* counter, result label, token */
    var dynAbove = mk('g', null, svg);
    var counter = txt(dynAbove, (BLK.x + BLK.w + RX) / 2, 154.5, 'loop 1 / 4', 'fo-mono', 'middle', B60);
    var result = txt(dynAbove, SX + TOK / 2 + 10, OUT_Y + 4.5, '≈ 8B-scale quality', 'fo-sans', 'start', G100);
    var token = mk('rect', {
      x: SX - TOK / 2, y: IN_Y - TOK / 2, width: TOK, height: TOK,
      fill: B20, stroke: G100, 'stroke-width': 1
    }, dynAbove);

    host.appendChild(svg);

    /* lengths (lazy; fall back to analytic values if the DOM API is unavailable) */
    var L = null;
    function len(p, fb) {
      try { var v = p.getTotalLength(); return v > 0 ? v : fb; } catch (e) { return fb; }
    }
    function lengths() {
      if (!L) L = { inn: len(tIn, L_IN_FB), loop: len(tLoop, L_LOOP_FB), out: len(tOut, L_OUT_FB) };
      return L;
    }
    function setTrail(p, total, f) {
      p.setAttribute('stroke-dasharray', total + ' ' + (total + 4));
      p.setAttribute('stroke-dashoffset', String(total * (1 - f)));
    }
    function at(p, total, f, fbX, fbY0, fbY1) {
      try {
        var q = p.getPointAtLength(total * f);
        return { x: q.x, y: q.y };
      } catch (e) {
        return { x: fbX, y: fbY0 + (fbY1 - fbY0) * f };
      }
    }

    var lastCounter = '';
    function flash(dt) {
      if (dt < -60) return 0;
      if (dt < 0) return 1 + dt / 60;
      if (dt < 300) return Math.pow(1 - dt / 300, 1.5);
      return 0;
    }

    function render(t) {
      var Ls = lengths();
      var k, i;

      /* --- token position & colour --- */
      var pos, col = TOKEN_COLORS[0], pass = 1;
      if (t < T_IN0 + D_INMOVE) {
        pos = at(tIn, Ls.inn, productive(prog(t, T_IN0, D_INMOVE)), SX, IN_Y, BLK_BOT);
      } else if (t >= T_OUT0) {
        pos = at(tOut, Ls.out, productive(prog(t, T_OUT0, D_OUTMOVE)), SX, BLK.y, OUT_Y);
        col = TOKEN_COLORS[3];
        pass = 4;
      } else {
        for (k = 1; k <= 4; k++) {
          var tp = tPass(k);
          if (t < tp + D_PASS) {               // inside the block, pass k (linear, layer by layer)
            var f = prog(t, tp, D_PASS);
            pos = { x: SX, y: BLK_BOT - (BLK_BOT - BLK.y) * f };
            col = k === 1 ? TOKEN_COLORS[0] : mix(TOKEN_COLORS[k - 2], TOKEN_COLORS[k - 1], f);
            pass = k;
            break;
          }
          if (k < 4 && t < tp + D_PASS + D_LOOPMOVE) { // looping back to the same block
            pos = at(tLoop, Ls.loop, productive(prog(t, tp + D_PASS, D_LOOPMOVE)), SX, BLK.y, BLK_BOT);
            col = TOKEN_COLORS[k - 1];
            pass = k;
            break;
          }
        }
      }
      if (pos) {
        token.setAttribute('x', (pos.x - TOK / 2).toFixed(2));
        token.setAttribute('y', (pos.y - TOK / 2).toFixed(2));
      }
      token.setAttribute('fill', col);
      var tokIn = expressive(prog(t, 0, T_TOKIN));
      token.setAttribute('opacity', tokIn.toFixed(3));

      /* --- trail --- */
      setTrail(tIn, Ls.inn, productive(prog(t, T_IN0, D_INMOVE)));
      var loopF = productive(prog(t, tPass(1) + D_PASS, D_LOOPMOVE));
      setTrail(tLoop, Ls.loop, loopF);
      setTrail(tOut, Ls.out, productive(prog(t, T_OUT0, D_OUTMOVE)));
      arrowBlue.setAttribute('opacity', loopF >= ARROW_AT ? 1 : 0);

      /* --- layer bars flash as the token passes them --- */
      for (i = 0; i < BAR.n; i++) {
        var cy = BAR.y0 + i * BAR.step + BAR.h / 2;
        var frac = (BLK_BOT - cy) / (BLK_BOT - BLK.y);
        var g = 0;
        for (k = 1; k <= 4; k++) {
          var v = flash(t - (tPass(k) + frac * D_PASS));
          if (v > g) g = v;
        }
        bars[i].setAttribute('fill', mix(G20, B60, g));
        bars[i].setAttribute('stroke', mix(G30, B60, g));
      }

      /* --- counter --- */
      var label = 'loop ' + pass + ' / 4';
      if (label !== lastCounter) { counter.textContent = label; lastCounter = label; }
      counter.setAttribute('opacity', tokIn.toFixed(3));

      /* --- result reveal --- */
      var rv = expressive(prog(t, T_REV0, D_REV));
      var fade = productive(prog(t, T_HOLD_END, D_FADE));
      result.setAttribute('opacity', rv.toFixed(3));
      result.setAttribute('transform', 'translate(' + (-6 * (1 - rv)).toFixed(2) + ',0)');
      var emph = rv * (1 - fade);
      stackFrame.setAttribute('stroke', mix(G30, G50, emph));

      /* --- end-of-cycle fade / reset --- */
      var o = (1 - fade).toFixed(3);
      dynBelow.setAttribute('opacity', o);
      dynAbove.setAttribute('opacity', o);
    }

    var inst = {
      host: host, visible: false, running: false, raf: 0, start: null,
      render: render
    };

    function frame(now) {
      inst.raf = 0;
      if (!inst.running) return;
      if (inst.start === null) inst.start = now;
      try { render((now - inst.start) % CYCLE); } catch (e) { inst.running = false; return; }
      inst.raf = window.requestAnimationFrame(frame);
    }
    function play() {
      if (inst.running) return;
      inst.running = true;
      inst.start = null;                     // always restart from the beginning
      inst.raf = window.requestAnimationFrame(frame);
    }
    function stop() {
      inst.running = false;
      if (inst.raf) window.cancelAnimationFrame(inst.raf);
      inst.raf = 0;
    }
    inst.update = function () {
      if (isStill()) { stop(); render(T_FINAL); return; }
      if (inst.visible && !document.hidden) play();
      else { if (inst.running) render(0); stop(); }
    };

    host.__figOuro = inst;
    render(isStill() ? T_FINAL : 0);

    if ('IntersectionObserver' in window) {
      inst.io = new IntersectionObserver(function (entries) {
        for (var j = 0; j < entries.length; j++) {
          var e = entries[j];
          inst.visible = e.isIntersecting && e.intersectionRatio >= 0.299;
        }
        inst.update();
      }, { threshold: [0, 0.3] });
      inst.io.observe(host);
    } else {
      inst.visible = true;
      inst.update();
    }
    return inst;
  }

  function updateAll() { for (var i = 0; i < instances.length; i++) instances[i].update(); }

  function init() {
    injectCSS();
    var hosts = document.querySelectorAll('[data-fig="' + NAME + '"]');
    for (var i = 0; i < hosts.length; i++) {
      try {
        var inst = mount(hosts[i]);
        if (inst) instances.push(inst);
      } catch (e) { /* never break the page */ }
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
