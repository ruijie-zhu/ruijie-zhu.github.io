/* fig-linear-attention.js
 * Softmax attention keeps a KV cache that grows with every token;
 * linear attention folds each token into a fixed-size state matrix.
 * Plain browser JS, no dependencies. Mounts on every [data-fig="linear-attention"].
 */
(function () {
  'use strict';
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  var NAME = 'linear-attention';
  var SEL = '[data-fig="' + NAME + '"]';
  var NS = 'http://www.w3.org/2000/svg';
  var FLAG = '__figLinearAttention';

  var C = {
    g100: '#161616', g70: '#525252', g30: '#c6c6c6', white: '#ffffff',
    b60: '#0f62fe', b40: '#78a9ff', b20: '#d0e2ff', b10: '#edf5ff'
  };

  /* ---------- layout (viewBox 480 x 300) ---------- */
  var X0 = 16, CELL = 16, PITCH = 18, N = 24, GN = 4;
  var KV_Y = 40;                          // K row 40..56, V row 58..74
  var KV_H = CELL * 2 + 2;                // 34
  var MID = 132;                          // token stream centre line
  var TOK_Y = MID - CELL / 2;             // 124
  var GRID_Y = 190;                       // 4x4 state 190..260
  var GRID_SPAN = GN * PITCH - 2;         // 70
  var GRID_CX = X0 + GRID_SPAN / 2;       // 51
  var GRID_CY = GRID_Y + GRID_SPAN / 2;   // 225

  /* ---------- timeline (ms) ---------- */
  var LEAD = 300, STEP = 250, ENTER = 120, FLY = 260, SETTLE = 380, HOLD = 1750, FADE = 350;
  var RUN = 0.68;                         // fraction of flight spent travelling under the cache
  var UNDER = KV_Y + KV_H + 6;            // y of that travel lane (80)
  var KV_LAND = 0.8;                      // fraction of flight when the cache column appears
  var BUILD_END = LEAD + (N - 1) * STEP + ENTER + FLY + SETTLE;
  var CYCLE = BUILD_END + HOLD + FADE;    // ~8.9 s
  var STILL_T = BUILD_END + HOLD / 2;

  function arrive(i) { return LEAD + (i - 1) * STEP; }       // token i reaches the entry
  function landGrid(i) { return arrive(i) + ENTER + FLY; }   // token i absorbed by the state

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

  /* ---------- colour helpers ---------- */
  function rgb(hex) {
    var n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function mix(a, b, t) {
    return 'rgb(' + Math.round(a[0] + (b[0] - a[0]) * t) + ',' +
      Math.round(a[1] + (b[1] - a[1]) * t) + ',' + Math.round(a[2] + (b[2] - a[2]) * t) + ')';
  }
  function lerp3(a, b, t) {
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  }
  var WHITE = rgb(C.white), B20 = rgb(C.b20), B40 = rgb(C.b40);
  var RAMP = [rgb(C.b10), B20, B40, rgb(C.b60)];

  /* ---------- deterministic state S_t = g*S_{t-1} + k_t v_t^T ---------- */
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  var STATES = (function () {
    var rnd = mulberry32(11), G = 0.72, S = [], out = [], i, t, pr = -1, pc = -1;
    for (i = 0; i < GN * GN; i++) S.push(0);
    out.push(S.map(function () { return WHITE; }));
    for (t = 1; t <= N; t++) {
      var kr, vc, k = [], v = [], mx = 0;
      do { kr = Math.floor(rnd() * GN); vc = Math.floor(rnd() * GN); } while (kr === pr && vc === pc);
      pr = kr; pc = vc;
      for (i = 0; i < GN; i++) {
        k.push(i === kr ? 0.75 + 0.25 * rnd() : 0.3 * rnd());
        v.push(i === vc ? 0.75 + 0.25 * rnd() : 0.3 * rnd());
      }
      for (i = 0; i < GN * GN; i++) {
        S[i] = G * S[i] + k[(i / GN) | 0] * v[i % GN];
        if (S[i] > mx) mx = S[i];
      }
      out.push(S.map(function (s) {
        var n = s / mx;
        return RAMP[n > 0.72 ? 3 : n > 0.45 ? 2 : n > 0.2 ? 1 : 0];
      }));
    }
    return out;
  })();

  /* ---------- DOM helpers ---------- */
  function mk(name, attrs, parent) {
    var e = document.createElementNS(NS, name);
    for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function set(e, attr, val) {            // skip redundant DOM writes
    var c = e.__c || (e.__c = {});
    if (c[attr] !== val) { c[attr] = val; e.setAttribute(attr, val); }
  }
  function r2(v) { return Math.round(v * 100) / 100; }

  function injectCSS() {
    if (document.getElementById('fig-' + NAME + '-css')) return;
    var s = document.createElement('style');
    s.id = 'fig-' + NAME + '-css';
    s.textContent =
      SEL + ' svg{display:block}' +
      SEL + ' .fla-t{font-family:"IBM Plex Mono",ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:13px;letter-spacing:0}';
    (document.head || document.documentElement).appendChild(s);
  }

  /* ---------- one figure instance ---------- */
  function build(host) {
    var svg = mk('svg', {
      viewBox: '0 0 480 300', width: '100%', height: '100%',
      preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': 'true', focusable: 'false'
    });
    var i, r, c;

    // fork guide: one stream feeds both memories
    mk('line', { x1: X0 + CELL / 2, y1: KV_Y + KV_H + 6, x2: X0 + CELL / 2, y2: GRID_Y - 6,
      stroke: C.g30, 'stroke-width': 1 }, svg);

    // KV cache (K row + V row), one column per token
    var kv = [];
    for (i = 0; i < N; i++) {
      var x = X0 + i * PITCH;
      kv.push([
        mk('rect', { x: x, y: KV_Y, width: CELL, height: CELL, fill: C.b20, stroke: C.g30, 'stroke-width': 1, opacity: 0 }, svg),
        mk('rect', { x: x, y: KV_Y + PITCH, width: CELL, height: CELL, fill: C.b20, stroke: C.g30, 'stroke-width': 1, opacity: 0 }, svg)
      ]);
    }

    // fixed 4x4 state
    var grid = [];
    for (r = 0; r < GN; r++) for (c = 0; c < GN; c++) {
      grid.push(mk('rect', { x: X0 + c * PITCH, y: GRID_Y + r * PITCH, width: CELL, height: CELL,
        fill: C.white, stroke: C.g30, 'stroke-width': 1 }, svg));
    }

    // current token at the stream entry + two in-flight copies per pool slot
    var marker = mk('rect', { x: X0, y: TOK_Y, width: CELL, height: CELL, fill: C.b60, opacity: 0 }, svg);
    var pool = [0, 1].map(function () {
      return {
        a: mk('rect', { x: X0, y: TOK_Y, width: CELL, height: CELL, fill: C.b60, opacity: 0 }, svg),
        b: mk('rect', { x: X0, y: TOK_Y, width: CELL, height: CELL, fill: C.b60, opacity: 0 }, svg)
      };
    });

    // labels (5)
    function text(x, y, str, fill, anchor) {
      var t = mk('text', { x: x, y: y, fill: fill, 'class': 'fla-t' }, svg);
      if (anchor) t.setAttribute('text-anchor', anchor);
      t.textContent = str;
      return t;
    }
    text(X0, 32, 'softmax attention', C.g70);
    text(464, 32, 'KV cache: grows', C.g100, 'end');
    text(X0, 278, 'linear attention', C.g70);
    text(464, 278, 'no KV cache', C.g100, 'end');
    var counter = text(X0 + CELL + 12, MID + 5, 't = 0', C.b60);
    set(counter, 'opacity', '0');

    host.appendChild(svg);

    var lastT = -1;
    function render(ms) {
      var fadeP = ms > BUILD_END + HOLD ? PROD(clamp01((ms - BUILD_END - HOLD) / FADE)) : 0;
      var vis = 1 - fadeP;
      var t = ms < LEAD ? 0 : Math.min(N, Math.floor((ms - LEAD) / STEP) + 1);
      var i, s, e, m, slot;

      // counter
      if (t !== lastT) { counter.textContent = 't = ' + t; lastT = t; }
      set(counter, 'opacity', String(t ? r2(vis) : 0));

      // current token slides in from the left edge
      if (t) {
        e = EXPR(clamp01((ms - arrive(t)) / ENTER));
        set(marker, 'x', String(r2(X0 - 8 * (1 - e))));
        set(marker, 'opacity', String(r2(e * vis)));
      } else {
        set(marker, 'opacity', '0');
      }

      // in-flight copies: one to the end of the KV cache, one into the state
      var used = [false, false];
      for (i = 1; i <= t; i++) {
        s = (ms - arrive(i) - ENTER) / FLY;
        if (s < 0 || s >= 1) continue;
        slot = pool[i % 2]; used[i % 2] = true;
        e = PROD(s);
        // copy A: arc up, run right just under the cache, then rise into the new
        // slot and stretch into a K/V column
        var colX = X0 + (i - 1) * PITCH;
        var u = PROD(clamp01(s / RUN));
        var ax = X0 + (colX - X0) * u * u;
        var ay = UNDER + (TOK_Y - UNDER) * (1 - u) * (1 - u);
        m = EXPR(clamp01((s - RUN) / (1 - RUN)));
        set(slot.a, 'x', String(r2(ax)));
        set(slot.a, 'y', String(r2(ay + (KV_Y - UNDER) * m)));
        set(slot.a, 'height', String(r2(CELL + (KV_H - CELL) * m)));
        set(slot.a, 'opacity', String(r2(1 - clamp01((s - 0.82) / 0.18))));
        // copy B: drops into the state grid and is absorbed
        var cx = X0 + CELL / 2 + (GRID_CX - X0 - CELL / 2) * e;
        var cy = MID + (GRID_CY - MID) * e;
        m = clamp01((s - 0.55) / 0.45);
        var sz = CELL - 10 * m;
        set(slot.b, 'x', String(r2(cx - sz / 2)));
        set(slot.b, 'y', String(r2(cy - sz / 2)));
        set(slot.b, 'width', String(r2(sz)));
        set(slot.b, 'height', String(r2(sz)));
        set(slot.b, 'opacity', String(r2(1 - 0.85 * m)));
      }
      for (i = 0; i < 2; i++) if (!used[i]) {
        set(pool[i].a, 'opacity', '0');
        set(pool[i].b, 'opacity', '0');
      }

      // KV cache: a new column per token (flash blue-40, settle to blue-20)
      for (i = 1; i <= N; i++) {
        var L = arrive(i) + ENTER + FLY * KV_LAND;
        var cells = kv[i - 1];
        if (ms < L) {
          set(cells[0], 'opacity', '0'); set(cells[1], 'opacity', '0');
          continue;
        }
        var o = String(r2(EXPR(clamp01((ms - L) / 160)) * vis));
        var f = mix(B40, B20, PROD(clamp01((ms - L - 120) / 300)));
        set(cells[0], 'opacity', o); set(cells[1], 'opacity', o);
        set(cells[0], 'fill', f); set(cells[1], 'fill', f);
      }

      // state grid: same 16 cells, re-shaded as each token is folded in
      var j = 0;
      while (j < N && landGrid(j + 1) <= ms) j++;
      var prev = STATES[j > 0 ? j - 1 : 0], cur = STATES[j];
      var p = j > 0 ? PROD(clamp01((ms - landGrid(j)) / 200)) : 1;
      for (i = 0; i < grid.length; i++) {
        var col = lerp3(prev[i], cur[i], p);
        set(grid[i], 'fill', mix(col, WHITE, fadeP));
      }
    }

    return { render: render };
  }

  /* ---------- motion control ---------- */
  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var forceStill = /[?&]still=1(?:&|$)/.test(window.location.search || '');
  function stillMode() { return forceStill || !!(mq && mq.matches); }

  var instances = [];

  function Instance(host) {
    this.host = host;
    this.fig = build(host);
    this.inView = !('IntersectionObserver' in window);
    this.running = false;
    this.raf = 0;
    this.t0 = null;
    var self = this;
    this.frame = function (now) {
      if (!self.running) return;
      if (self.t0 === null) self.t0 = now;
      self.fig.render((now - self.t0) % CYCLE);
      self.raf = window.requestAnimationFrame(self.frame);
    };
    if ('IntersectionObserver' in window) {
      this.io = new IntersectionObserver(function (entries) {
        for (var k = 0; k < entries.length; k++) {
          var en = entries[k];
          self.inView = en.isIntersecting && en.intersectionRatio >= 0.3;
        }
        self.update();
      }, { threshold: [0, 0.3, 0.6, 1] });
      this.io.observe(host);
    }
    this.update();
  }
  Instance.prototype.update = function () {
    if (stillMode()) {
      this.stop();
      this.fig.render(STILL_T);
      return;
    }
    var go = this.inView && !document.hidden;
    if (go && !this.running) {
      this.running = true;
      this.t0 = null;                     // restart the cycle from the beginning
      this.fig.render(0);
      this.raf = window.requestAnimationFrame(this.frame);
    } else if (!go && this.running) {
      this.stop();
    } else if (!go && !this.running && !this.t0) {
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
    var hosts = document.querySelectorAll(SEL);
    if (!hosts.length) return;
    injectCSS();
    for (var k = 0; k < hosts.length; k++) {
      var h = hosts[k];
      if (h[FLAG]) continue;
      h[FLAG] = true;
      try { instances.push(new Instance(h)); } catch (err) { /* never break the page */ }
    }
  }

  // listeners only touch this closure's instances, so a second copy of the script is harmless
  document.addEventListener('visibilitychange', updateAll);
  if (mq) {
    if (mq.addEventListener) mq.addEventListener('change', updateAll);
    else if (mq.addListener) mq.addListener(updateAll);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
