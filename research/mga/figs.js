/* research/mga/figs.js — three figures for the MGA post.
 *   mga-repeat : the same document read four times; each extra pass adds a shorter bar (schematic, no numbers).
 *   mga-grid   : one source document rewritten once per genre x audience pair; the grid fills cell by cell.
 *   mga-scale  : a small LM writes a 770B-token corpus, which then trains a model of up to 13B parameters.
 * Contract: artifacts/figtest/CONTRACT.md (IBM Carbon, viewBox 480x300, own IO per element,
 * reduced motion / ?still=1 -> final frame, ?figt=<ms> -> frozen at that time).
 */
(function () {
  'use strict';
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  var NS = 'http://www.w3.org/2000/svg';
  var CSS_ID = 'post-mga-figs-css';
  var MOUNTED = 'figMgaMounted';

  var COL = {
    g100: '#161616', g70: '#525252', g50: '#8d8d8d', g30: '#c6c6c6', g20: '#e0e0e0',
    white: '#ffffff', b60: '#0f62fe', b40: '#78a9ff', b20: '#d0e2ff', b10: '#edf5ff'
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

  /* ---------- small helpers ---------- */
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function prog(t, start, dur) { return dur <= 0 ? (t >= start ? 1 : 0) : clamp01((t - start) / dur); }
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
  function o2(v) { return String(Math.round(clamp01(v) * 100) / 100); }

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
  function setText(n, s) {
    if (n.__t !== s) { n.__t = s; n.textContent = s; }
  }
  function svgRoot() {
    return mk('svg', {
      viewBox: '0 0 480 300', width: '100%', height: '100%',
      preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': 'true', focusable: 'false'
    });
  }
  function fadeIn(E, g) {
    var gs = o2(g);
    for (var i = 0; i < E.dyn.length; i++) set(E.dyn[i], 'opacity', gs);
  }

  function injectCSS() {
    if (document.getElementById(CSS_ID)) return;
    var st = document.createElement('style');
    st.id = CSS_ID;
    st.textContent =
      '[data-fig^="mga-"] > svg{display:block}' +
      '[data-fig^="mga-"] .mg-mono{font-family:"IBM Plex Mono",ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:13px;font-weight:400}' +
      '[data-fig^="mga-"] .mg-num{font-family:"IBM Plex Mono",ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:16px;font-weight:400}';
    (document.head || document.documentElement).appendChild(st);
  }

  var uid = 0;

  /* =========================================================================
   * 1) mga-repeat — one document, four passes, shrinking gain (schematic)
   * ========================================================================= */
  var RP = (function () {
    var DOC = { x: 18, y: 96, w: 60, h: 96 };
    var LINES = [44, 38, 42, 30, 40, 26];
    var LY0 = 112, LDY = 14, LH = 3.5;
    var AX = 176, BAR_W = [252, 132, 68, 34], BAR_Y = [60, 110, 160, 210], BAR_H = 20;
    var PASS = 1000, SWEEP = 620, GROW = 300;
    var o = {
      DOC: DOC, LINES: LINES, LY0: LY0, LDY: LDY, LH: LH,
      AX: AX, BAR_W: BAR_W, BAR_Y: BAR_Y, BAR_H: BAR_H, PASS: PASS, SWEEP: SWEEP, GROW: GROW,
      BAND_H: 18
    };
    o.holdStart = 3 * PASS + 560 + GROW;   // 3860
    o.resetStart = o.holdStart + 1900;
    o.resetDur = 350;
    o.cycle = o.resetStart + o.resetDur;   // ~6.1 s
    return o;
  })();

  function buildRepeat(host) {
    var svg = svgRoot(), E = { svg: svg, dyn: [] }, k, i;

    // static: the document
    mk('rect', { x: RP.DOC.x, y: RP.DOC.y, width: RP.DOC.w, height: RP.DOC.h, fill: COL.white, stroke: COL.g30, 'stroke-width': 1 }, svg);
    var bandG = mk('g', {}, svg);
    E.band = mk('rect', { x: RP.DOC.x + 1, y: RP.DOC.y, width: RP.DOC.w - 2, height: RP.BAND_H, fill: COL.b20, opacity: 0 }, bandG);
    E.lines = [];
    for (k = 0; k < RP.LINES.length; k++) {
      E.lines.push(mk('rect', {
        x: RP.DOC.x + 8, y: RP.LY0 + k * RP.LDY, width: RP.LINES[k], height: RP.LH, fill: COL.g30
      }, svg));
    }
    mk('text', { 'class': 'mg-mono', x: RP.DOC.x + RP.DOC.w / 2, y: RP.DOC.y + RP.DOC.h + 20, 'text-anchor': 'middle', fill: COL.g70 }, svg, 'same doc');

    // static: axis + its label (no ticks, no numbers — schematic)
    mk('path', { d: 'M' + RP.AX + ' 54 V252', stroke: COL.g30, 'stroke-width': 1, fill: 'none' }, svg);
    mk('text', { 'class': 'mg-mono', x: RP.AX, y: 272, fill: COL.g70 }, svg, 'gain from one more pass');

    // dynamic: counter + bars
    var dyn = mk('g', {}, svg);
    E.counter = mk('text', { 'class': 'mg-num', x: RP.DOC.x + RP.DOC.w / 2, y: 84, 'text-anchor': 'middle', fill: COL.b60, opacity: 0 }, dyn);
    E.bars = [];
    E.nums = [];
    for (i = 0; i < 4; i++) {
      E.bars.push(mk('rect', { x: RP.AX, y: RP.BAR_Y[i], width: 0, height: RP.BAR_H, fill: COL.b60 }, dyn));
      E.nums.push(mk('text', { 'class': 'mg-mono', x: RP.AX - 8, y: RP.BAR_Y[i] + RP.BAR_H / 2 + 5, 'text-anchor': 'end', fill: COL.g70, opacity: 0 }, dyn, String(i + 1)));
    }
    E.dyn.push(dyn, bandG);
    host.appendChild(svg);
    return E;
  }

  function renderRepeat(E, t) {
    var g = 1, i, k;
    if (t >= RP.resetStart) {
      g = 1 - easeP(prog(t, RP.resetStart, RP.resetDur));
      t = RP.holdStart;
    }
    fadeIn(E, g);

    // reading sweep over the document
    var bandOp = 0, bandY = RP.DOC.y;
    for (i = 0; i < 4; i++) {
      var u = prog(t, i * RP.PASS, RP.SWEEP);
      if (u > 0 && u < 1) {
        bandY = RP.DOC.y + easeP(u) * (RP.DOC.h - RP.BAND_H);
        bandOp = Math.min(1, u * 8, (1 - u) * 8);
      }
    }
    set(E.band, 'y', String(r1(bandY)));
    set(E.band, 'opacity', o2(bandOp));
    var bandMid = bandY + RP.BAND_H / 2;
    for (k = 0; k < E.lines.length; k++) {
      var lc = RP.LY0 + k * RP.LDY + RP.LH / 2;
      var tint = bandOp > 0.01 ? clamp01(1 - Math.abs(lc - bandMid) / 15) * bandOp : 0;
      set(E.lines[k], 'fill', tint > 0.01 ? mix(RGB_G30, RGB_B60, tint) : COL.g30);
    }

    // pass counter
    var n = 0;
    for (i = 0; i < 4; i++) if (t >= i * RP.PASS + 120) n = i + 1;
    if (n === 0) {
      set(E.counter, 'opacity', '0');
    } else {
      setText(E.counter, '×' + n);
      set(E.counter, 'opacity', o2(prog(t, 120, 180)));
    }

    // bars: each pass adds less
    for (i = 0; i < 4; i++) {
      var p = easeP(prog(t, i * RP.PASS + 560, RP.GROW));
      set(E.bars[i], 'width', String(r1(RP.BAR_W[i] * p)));
      set(E.nums[i], 'opacity', o2(prog(t, i * RP.PASS + 560, 200)));
    }
  }

  /* =========================================================================
   * 2) mga-grid — genre x audience grid, filled from one document
   * ========================================================================= */
  var GR = (function () {
    var o = {
      DOC: { x: 16, y: 20, w: 32, h: 40 },
      COLX: [120, 236, 352], CW: 104,
      ROWY: [64, 136, 208], CH: 62,
      GENRE: ['textbook', 'Q&A', 'dialogue'],
      AUD: ['kids', 'teens', 'experts'],
      BARS: [
        [84, 70, 52], [78, 84, 44], [84, 62, 74],
        [70, 84, 50], [84, 76, 40], [64, 84, 58],
        [84, 66, 72], [74, 84, 46], [80, 58, 84]
      ],
      START: 380, STRIDE: 400
    };
    o.holdStart = o.START + 8 * o.STRIDE + 600;  // 4180
    o.resetStart = o.holdStart + 1900;
    o.resetDur = 350;
    o.cycle = o.resetStart + o.resetDur;         // ~6.4 s
    return o;
  })();

  function buildGrid(host) {
    var svg = svgRoot(), E = { svg: svg, dyn: [], cells: [] }, r, c, k, i;

    // static: the one source document, at the origin of the two axes
    mk('rect', { x: GR.DOC.x, y: GR.DOC.y, width: GR.DOC.w, height: GR.DOC.h, fill: COL.white, stroke: COL.g30, 'stroke-width': 1 }, svg);
    for (k = 0; k < 4; k++) {
      mk('rect', { x: GR.DOC.x + 5, y: GR.DOC.y + 7 + k * 8, width: 22, height: 3, fill: COL.g30 }, svg);
    }
    var dyn = mk('g', {}, svg);
    E.docBar = mk('rect', { x: GR.DOC.x, y: GR.DOC.y, width: 2.5, height: GR.DOC.h, fill: COL.b60, opacity: 0 }, dyn);

    // static: axis rules + labels
    mk('path', { d: 'M120 58 H456', stroke: COL.g30, 'stroke-width': 1, fill: 'none' }, svg);
    mk('path', { d: 'M112 64 V270', stroke: COL.g30, 'stroke-width': 1, fill: 'none' }, svg);
    for (c = 0; c < 3; c++) {
      mk('text', { 'class': 'mg-mono', x: GR.COLX[c] + GR.CW / 2, y: 50, 'text-anchor': 'middle', fill: COL.g100 }, svg, GR.GENRE[c]);
    }
    for (r = 0; r < 3; r++) {
      mk('text', { 'class': 'mg-mono', x: 104, y: GR.ROWY[r] + GR.CH / 2 + 5, 'text-anchor': 'end', fill: COL.g100 }, svg, GR.AUD[r]);
    }

    // static: empty cells
    for (r = 0; r < 3; r++) for (c = 0; c < 3; c++) {
      mk('rect', {
        x: GR.COLX[c], y: GR.ROWY[r], width: GR.CW, height: GR.CH,
        fill: 'none', stroke: COL.g30, 'stroke-width': 1, 'stroke-dasharray': '4 3'
      }, svg);
    }

    // dynamic: written cells
    for (i = 0; i < 9; i++) {
      r = Math.floor(i / 3); c = i % 3;
      var x = GR.COLX[c], y = GR.ROWY[r], cell = { bars: [] };
      cell.g = mk('g', {}, dyn);
      cell.solid = mk('rect', { x: x, y: y, width: GR.CW, height: GR.CH, fill: COL.white, stroke: COL.g30, 'stroke-width': 1, opacity: 0 }, cell.g);
      cell.wash = mk('rect', { x: x + 1, y: y + 1, width: GR.CW - 2, height: GR.CH - 2, fill: COL.b10, opacity: 0 }, cell.g);
      for (k = 0; k < 3; k++) {
        cell.bars.push(mk('rect', { x: x + 10, y: y + 20 + k * 12, width: 0, height: 3.5, fill: COL.g30 }, cell.g));
      }
      cell.focus = mk('rect', { x: x + 0.75, y: y + 0.75, width: GR.CW - 1.5, height: GR.CH - 1.5, fill: 'none', stroke: COL.b60, 'stroke-width': 1.5, opacity: 0 }, cell.g);
      E.cells.push(cell);
    }

    E.dyn.push(dyn);
    host.appendChild(svg);
    return E;
  }

  function renderGrid(E, t) {
    var g = 1, i, k;
    if (t >= GR.resetStart) {
      g = 1 - easeP(prog(t, GR.resetStart, GR.resetDur));
      t = GR.holdStart;
    }
    fadeIn(E, g);

    var pulse = 0;
    for (i = 0; i < 9; i++) {
      var s = GR.START + i * GR.STRIDE;
      var b = bump(t, s - 160, 420);
      if (b > pulse) pulse = b;

      var cell = E.cells[i];
      var app = easeE(prog(t, s, 170));
      set(cell.solid, 'opacity', o2(app));
      var foc = app * (1 - easeP(prog(t, s + 430, 220)));
      set(cell.focus, 'opacity', o2(foc));
      set(cell.wash, 'opacity', o2(foc * 0.9));
      for (k = 0; k < 3; k++) {
        var w = GR.BARS[i][k] * easeP(prog(t, s + 60 + k * 100, 200));
        set(cell.bars[k], 'width', String(r1(w)));
      }
    }
    set(E.docBar, 'opacity', o2(pulse));
  }

  /* =========================================================================
   * 3) mga-scale — small writer, 770B-token corpus, larger model
   * ========================================================================= */
  var SC = (function () {
    var o = {
      CHIP: { x: 16, y: 138, w: 56, h: 38 },
      TX: 108, TY: 96, TW: 16, TH: 20, TGAP: 2, COLS: 8, ROWS: 6,
      BOX: { x: 300, y: 96, w: 148, h: 130 },
      MID: 161,
      T0: 300, TSTRIDE: 55, TGROW: 220,
      TOKENS: 770
    };
    o.N = o.COLS * o.ROWS;                       // 48
    o.tilesEnd = o.T0 + (o.N - 1) * o.TSTRIDE + o.TGROW;   // ~3105
    o.linkStart = o.tilesEnd + 40;
    o.linkDraw = 420;
    o.dotStart = o.linkStart + 60;
    o.dotDur = 560;
    o.fillStart = o.linkStart + 280;
    o.fillDur = 700;
    o.holdStart = o.fillStart + o.fillDur;        // ~4125
    o.resetStart = o.holdStart + 1900;
    o.resetDur = 350;
    o.cycle = o.resetStart + o.resetDur;          // ~6.4 s
    return o;
  })();

  function tileX(i) { return SC.TX + (i % SC.COLS) * (SC.TW + SC.TGAP); }
  function tileY(i) { return SC.TY + (SC.ROWS - 1 - Math.floor(i / SC.COLS)) * (SC.TH + SC.TGAP); }

  function buildScale(host) {
    var svg = svgRoot(), E = { svg: svg, dyn: [], tiles: [] }, i;
    var id = ++uid;
    var tilesRight = SC.TX + SC.COLS * SC.TW + (SC.COLS - 1) * SC.TGAP;  // 250
    var cx = SC.CHIP.x + SC.CHIP.w / 2, bx = SC.BOX.x + SC.BOX.w / 2;
    var tcx = SC.TX + (tilesRight - SC.TX) / 2;

    // static connectors
    var conn = mk('g', { fill: 'none', stroke: COL.g50, 'stroke-width': 1 }, svg);
    mk('path', { d: 'M' + (SC.CHIP.x + SC.CHIP.w) + ' ' + SC.MID + ' H' + SC.TX }, conn);
    mk('path', { d: 'M' + tilesRight + ' ' + SC.MID + ' H' + SC.BOX.x }, conn);
    mk('path', {
      d: 'M' + (SC.BOX.x - 6) + ' ' + (SC.MID - 4) + ' L' + SC.BOX.x + ' ' + SC.MID + ' L' + (SC.BOX.x - 6) + ' ' + (SC.MID + 4) + ' Z',
      fill: COL.g50, stroke: 'none'
    }, svg);

    var dyn = mk('g', {}, svg);

    // corpus tiles (dynamic)
    for (i = 0; i < SC.N; i++) {
      E.tiles.push(mk('rect', { x: tileX(i), y: tileY(i) + SC.TH, width: SC.TW, height: 0, fill: COL.b20 }, dyn));
    }
    E.counter = mk('text', { 'class': 'mg-num', x: tcx, y: 84, 'text-anchor': 'middle', fill: COL.b60, opacity: 0 }, dyn);
    mk('text', { 'class': 'mg-mono', x: tcx, y: 246, 'text-anchor': 'middle', fill: COL.g70 }, svg, 'MGACorpus');

    // lit link into the larger model
    var linkLen = SC.BOX.x - tilesRight;
    E.link = mk('path', {
      d: 'M' + tilesRight + ' ' + SC.MID + ' H' + SC.BOX.x, fill: 'none', stroke: COL.b60, 'stroke-width': 1.5,
      'stroke-dasharray': linkLen + ' ' + linkLen, 'stroke-dashoffset': linkLen
    }, dyn);
    E.linkLen = linkLen;
    E.dots = [];
    for (i = 0; i < 3; i++) E.dots.push(mk('circle', { r: 3, cx: tilesRight, cy: SC.MID, fill: COL.b60, opacity: 0 }, dyn));

    // the small writer
    mk('rect', { x: SC.CHIP.x, y: SC.CHIP.y, width: SC.CHIP.w, height: SC.CHIP.h, fill: COL.g100 }, svg);
    var chipT = mk('text', { 'class': 'mg-mono', x: cx, 'text-anchor': 'middle', fill: COL.white }, svg);
    mk('tspan', { x: cx, y: SC.MID - 8 }, chipT, 'small');
    mk('tspan', { x: cx, y: SC.MID + 7 }, chipT, 'LM');
    E.chipBar = mk('rect', { x: SC.CHIP.x, y: SC.CHIP.y + SC.CHIP.h - 3, width: SC.CHIP.w, height: 3, fill: COL.b60, opacity: 0 }, dyn);

    // the larger model
    mk('rect', { x: SC.BOX.x, y: SC.BOX.y, width: SC.BOX.w, height: SC.BOX.h, fill: COL.white, stroke: COL.g100, 'stroke-width': 1 }, svg);
    mk('text', { 'class': 'mg-mono', x: bx, y: SC.MID + 5, 'text-anchor': 'middle', fill: COL.g100 }, svg, 'larger LM');
    mk('text', { 'class': 'mg-mono', x: bx, y: 246, 'text-anchor': 'middle', fill: COL.g70 }, svg, 'up to 13B');

    var clipId = 'fig-mga-scale-clip-' + id;
    var cp = mk('clipPath', { id: clipId }, mk('defs', {}, svg));
    E.clipRect = mk('rect', { x: SC.BOX.x, y: SC.BOX.y + SC.BOX.h, width: SC.BOX.w, height: 0 }, cp);
    var dynB = mk('g', {}, svg);
    E.fill = mk('rect', { x: SC.BOX.x, y: SC.BOX.y + SC.BOX.h, width: SC.BOX.w, height: 0, fill: COL.b60 }, dynB);
    mk('text', {
      'class': 'mg-mono', x: bx, y: SC.MID + 5, 'text-anchor': 'middle', fill: COL.white,
      'clip-path': 'url(#' + clipId + ')'
    }, dynB, 'larger LM');

    E.dyn.push(dyn, dynB);
    host.appendChild(svg);
    return E;
  }

  function renderScale(E, t) {
    var g = 1, i;
    if (t >= SC.resetStart) {
      g = 1 - easeP(prog(t, SC.resetStart, SC.resetDur));
      t = SC.holdStart;
    }
    fadeIn(E, g);

    // corpus grows tile by tile
    var done = 0;
    for (i = 0; i < SC.N; i++) {
      var p = easeE(prog(t, SC.T0 + i * SC.TSTRIDE, SC.TGROW));
      var h = SC.TH * p;
      set(E.tiles[i], 'y', String(r1(tileY(i) + SC.TH - h)));
      set(E.tiles[i], 'height', String(r1(h)));
      var fresh = bump(t, SC.T0 + i * SC.TSTRIDE, SC.TGROW + 240);
      set(E.tiles[i], 'fill', fresh > 0.01 ? mix(rgb(COL.b20), RGB_B60, fresh) : COL.b20);
      done += p;
    }

    // token counter rises with the corpus
    var frac = done / SC.N;
    if (t < SC.T0) {
      set(E.counter, 'opacity', '0');
    } else {
      var v = Math.round(SC.TOKENS * frac / 10) * 10;
      if (frac > 0.999) v = SC.TOKENS;
      setText(E.counter, v + 'B tokens');
      set(E.counter, 'opacity', o2(prog(t, SC.T0, 200)));
    }
    set(E.chipBar, 'opacity', o2(bump(t, SC.T0 - 150, SC.tilesEnd - SC.T0 + 300)));

    // hand-off into the larger model
    var dr = easeP(prog(t, SC.linkStart, SC.linkDraw));
    set(E.link, 'stroke-dashoffset', String(r1(E.linkLen * (1 - dr))));
    for (i = 0; i < 3; i++) {
      var u = prog(t, SC.dotStart + i * 110, SC.dotDur);
      if (u <= 0 || u >= 1) { set(E.dots[i], 'opacity', '0'); continue; }
      var d = easeP(u) * E.linkLen;
      set(E.dots[i], 'cx', String(r1(SC.BOX.x - E.linkLen + d)));
      set(E.dots[i], 'opacity', o2(Math.min(1, d / 5, (E.linkLen - d) / 5)));
    }
    var f = easeE(prog(t, SC.fillStart, SC.fillDur));
    var fh = r1(SC.BOX.h * f), fy = String(r1(SC.BOX.y + SC.BOX.h - SC.BOX.h * f));
    set(E.fill, 'y', fy);
    set(E.fill, 'height', String(fh));
    set(E.clipRect, 'y', fy);
    set(E.clipRect, 'height', String(fh));
  }

  /* =========================================================================
   * lifecycle (shared)
   * ========================================================================= */
  var SPECS = [
    { name: 'mga-repeat', build: buildRepeat, render: renderRepeat, tl: RP },
    { name: 'mga-grid', build: buildGrid, render: renderGrid, tl: GR },
    { name: 'mga-scale', build: buildScale, render: renderScale, tl: SC }
  ];

  var instances = [];
  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var qs = (window.location && window.location.search) || '';
  var forceStill = /[?&]still=1(?:&|$)/.test(qs);
  var mT = /[?&]figt=(\d+)/.exec(qs);
  var figt = mT ? +mT[1] : -1;
  function isStill() { return forceStill || figt >= 0 || !!(mq && mq.matches); }
  var now = (window.performance && performance.now) ? function () { return performance.now(); } : function () { return Date.now(); };
  var raf = window.requestAnimationFrame ? window.requestAnimationFrame.bind(window) : function (cb) { return setTimeout(function () { cb(now()); }, 16); };
  var caf = window.cancelAnimationFrame ? window.cancelAnimationFrame.bind(window) : clearTimeout;

  function Inst(spec, host) {
    this.spec = spec;
    this.E = spec.build(host);
    this.visible = false;
    this.raf = 0;
    this.t0 = 0;
    var self = this;
    this.tick = function () {
      self.raf = 0;
      var t = (now() - self.t0) % spec.tl.cycle;
      try { spec.render(self.E, t); } catch (e) { return; }
      self.raf = raf(self.tick);
    };
  }
  Inst.prototype.stillT = function () {
    var tl = this.spec.tl;
    if (figt >= 0 && !forceStill) return Math.min(figt, tl.cycle - 1);
    return tl.holdStart;
  };
  Inst.prototype.draw = function (t) {
    try { this.spec.render(this.E, t); } catch (e) { /* never throw at mount */ }
  };
  Inst.prototype.start = function () {
    if (this.raf) return;
    if (isStill()) { this.draw(this.stillT()); return; }
    this.t0 = now();
    this.draw(0);
    this.raf = raf(this.tick);
  };
  Inst.prototype.stop = function () {
    if (this.raf) { caf(this.raf); this.raf = 0; }
    this.draw(isStill() ? this.stillT() : 0);
  };
  Inst.prototype.sync = function () {
    if (this.visible && !document.hidden && !isStill()) this.start();
    else this.stop();
  };

  function mount(spec, host) {
    if (!host || host[MOUNTED] || (host.getAttribute && host.getAttribute('data-fig-mounted') === '1')) return;
    host[MOUNTED] = true;
    host.setAttribute('data-fig-mounted', '1');
    var inst = new Inst(spec, host);
    instances.push(inst);
    inst.stop();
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
    for (var s = 0; s < SPECS.length; s++) {
      var els = document.querySelectorAll('[data-fig="' + SPECS[s].name + '"]');
      for (var n = 0; n < els.length; n++) mount(SPECS[s], els[n]);
    }
  }

  if (!window.__figMgaGlobal) {
    window.__figMgaGlobal = true;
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
