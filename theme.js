(function () {
  'use strict';

  var STORAGE_KEY = 'theme';
  var root = document.documentElement;
  var mql = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  function readSaved() {
    try {
      var saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') return saved;
    } catch (e) {}
    return null;
  }

  function systemTheme() {
    return (mql && mql.matches) ? 'dark' : 'light';
  }

  function getTheme() {
    var attr = root.getAttribute('data-theme');
    if (attr === 'light' || attr === 'dark') return attr;
    return readSaved() || systemTheme();
  }

  function syncMeta(theme) {
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#0e0e0e' : '#ffffff');
  }

  function syncToggles(theme) {
    var label = theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
    var pressed = theme === 'dark' ? 'true' : 'false';
    var buttons = document.querySelectorAll('[data-theme-toggle]');
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].setAttribute('aria-label', label);
      buttons[i].setAttribute('title', label);
      buttons[i].setAttribute('aria-pressed', pressed);
    }
  }

  function emitChange(theme) {
    try {
      window.dispatchEvent(new CustomEvent('themechange', { detail: { theme: theme } }));
    } catch (e) {
      var ev = document.createEvent('CustomEvent');
      ev.initCustomEvent('themechange', false, false, { theme: theme });
      window.dispatchEvent(ev);
    }
  }

  function setTheme(theme, persist) {
    var next = theme === 'dark' ? 'dark' : 'light';
    var prev = root.getAttribute('data-theme');
    root.setAttribute('data-theme', next);
    syncMeta(next);
    if (persist !== false) {
      try {
        localStorage.setItem(STORAGE_KEY, next);
      } catch (e) {}
    }
    syncToggles(next);
    if (prev !== next) {
      emitChange(next);
    }
    return next;
  }

  function toggleTheme() {
    return setTheme(getTheme() === 'dark' ? 'light' : 'dark', true);
  }

  window.SiteTheme = {
    get: getTheme,
    set: setTheme,
    toggle: toggleTheme
  };

  // Ensure initial state is stamped even if inline head script was absent
  var initial = getTheme();
  root.setAttribute('data-theme', initial);
  syncMeta(initial);

  function bindControls() {
    var current = getTheme();
    syncToggles(current);

    var buttons = document.querySelectorAll('[data-theme-toggle]');
    for (var i = 0; i < buttons.length; i++) {
      if (!buttons[i].hasAttribute('data-theme-bound')) {
        buttons[i].setAttribute('data-theme-bound', '1');
        buttons[i].addEventListener('click', function () {
          toggleTheme();
        });
      }
    }

    // Re-enable smooth color transitions after first paint settles
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        root.classList.remove('theme-init');
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindControls);
  } else {
    bindControls();
  }

  // Follow OS theme changes when user has not explicitly chosen a theme
  if (mql) {
    var onMediaChange = function (e) {
      if (!readSaved()) {
        setTheme(e.matches ? 'dark' : 'light', false);
      }
    };
    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', onMediaChange);
    } else if (typeof mql.addListener === 'function') {
      mql.addListener(onMediaChange);
    }
  }

  // Sync across open tabs
  window.addEventListener('storage', function (e) {
    if (e.key === STORAGE_KEY) {
      var next = (e.newValue === 'light' || e.newValue === 'dark') ? e.newValue : systemTheme();
      setTheme(next, false);
    }
  });

  // Sync after browser back/forward cache restore
  window.addEventListener('pageshow', function () {
    var target = readSaved() || systemTheme();
    if (root.getAttribute('data-theme') !== target) {
      setTheme(target, false);
    } else {
      syncToggles(target);
      syncMeta(target);
    }
  });

  // =========================================================================
  // Procedural 2D Canvas Footer Art-Gradient & Stochastic Grain Renderer
  // =========================================================================
  (function initFooterArt() {
    var LIN_TO_SRGB = new Uint8Array(1025);
    for (var i = 0; i <= 1024; i++) {
      var c = i / 1024;
      var s = c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
      LIN_TO_SRGB[i] = Math.max(0, Math.min(255, Math.round(s * 255)));
    }
    function hexToLin(hex) {
      var n = parseInt(hex.slice(1), 16);
      function conv(v) {
        var x = v / 255;
        return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
      }
      return [conv((n >> 16) & 255), conv((n >> 8) & 255), conv(n & 255)];
    }
    function smoothstep(e0, e1, x) {
      var t = (x - e0) / (e1 - e0);
      return t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
    }
    function hashU32(ix, iy, seed) {
      var n = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + seed) | 0;
      n = Math.imul(n ^ (n >>> 13), 1274126177);
      return (n ^ (n >>> 16)) >>> 0;
    }

    var INV16 = 1 / 65535;
    var IS_LE = (new Uint8Array(new Uint32Array([1]).buffer)[0] === 1);
    var PAL = {
      dark: {
        bg: hexToLin('#0e0e0e'), plumHi: hexToLin('#3a1931'), peach: hexToLin('#f0a876'),
        coral: hexToLin('#ea4a39'), crimson: hexToLin('#b93845'), plum: hexToLin('#5a2247'),
        wine: hexToLin('#23131f'), indigo: hexToLin('#151321'), base: hexToLin('#0e0d10')
      },
      light: {
        bg: hexToLin('#ffffff'), iceCrest: hexToLin('#f6f9fd'), cobalt: hexToLin('#3a72ef'),
        periwinkle: hexToLin('#8cb2f7'), berry: hexToLin('#ea3d88'), coral: hexToLin('#f48c62'),
        cream: hexToLin('#fdf1e4'), mistL: hexToLin('#ebf1fa'), mistC: hexToLin('#f4edf4'),
        mistR: hexToLin('#faf0ea'), mistB: hexToLin('#dfe9f7')
      }
    };

    // Precomputed 1D curve LUTs over [-64, 208] CSS px at 0.25 CSS px resolution
    var LUT_MIN = -64, LUT_MAX = 208, LUT_SCALE = 4, LUT_LAST = (LUT_MAX - LUT_MIN) * LUT_SCALE;
    var LUT_N = LUT_LAST + 1;
    var DARK_LUT = null, LIGHT_LUT = null;

    function getDarkLut() {
      if (DARK_LUT) return DARK_LUT;
      var tH = new Float32Array(LUT_N), tCr = new Float32Array(LUT_N), tCo = new Float32Array(LUT_N);
      var tPe = new Float32Array(LUT_N), tPl = new Float32Array(LUT_N), tLo = new Float32Array(LUT_N);
      var dAmp = new Float32Array(LUT_N), dFg = new Float32Array(LUT_N);
      for (var k = 0; k < LUT_N; k++) {
        var v = LUT_MIN + k * 0.25;
        tH[k] = smoothstep(-56, -6, v) * (1 - smoothstep(16, 120, v)) * 0.76;
        tCr[k] = smoothstep(-16, 4, v) * (1 - smoothstep(14, 54, v));
        if (v > -42 && v < 42) {
          var dc = v / 14, dp = (v + 2.2) / 6.8;
          tCo[k] = Math.exp(-dc * dc) * 0.88;
          tPe[k] = Math.exp(-dp * dp) * 0.82;
        }
        tPl[k] = smoothstep(8, 40, v) * (1 - smoothstep(74, 200, v)) * 0.68;
        tLo[k] = smoothstep(46, 140, v) * 0.92;
        dAmp[k] = 9 + 28 * smoothstep(10, -52, v) + 22 * smoothstep(0, 140, v);
        dFg[k] = smoothstep(-58, -4, v);
      }
      DARK_LUT = { tH: tH, tCr: tCr, tCo: tCo, tPe: tPe, tPl: tPl, tLo: tLo, dAmp: dAmp, dFg: dFg };
      return DARK_LUT;
    }

    function getLightLut() {
      if (LIGHT_LUT) return LIGHT_LUT;
      var tWa = new Float32Array(LUT_N), tCb = new Float32Array(LUT_N), tPr = new Float32Array(LUT_N);
      var tW2 = new Float32Array(LUT_N), tI1 = new Float32Array(LUT_N), tI2 = new Float32Array(LUT_N);
      var d1Amp = new Float32Array(LUT_N), d2Amp = new Float32Array(LUT_N);
      for (var k = 0; k < LUT_N; k++) {
        var v = LUT_MIN + k * 0.25;
        tWa[k] = smoothstep(-8, 54, v);
        if (v > -46 && v < 46) {
          var k1 = (v + 2) / 14.5;
          tCb[k] = Math.exp(-k1 * k1);
        }
        tPr[k] = smoothstep(-8, 12, v) * (1 - smoothstep(14, 62, v)) * 0.54;
        if (v > -44 && v < 44) {
          var k2 = (v + 1) / 13.5;
          tW2[k] = Math.exp(-k2 * k2);
        }
        if (v > -6 && v < 25) {
          var k3 = (v - 9.5) / 4.4;
          tI1[k] = Math.exp(-k3 * k3) * 0.88;
        }
        if (v > -6 && v < 28) {
          var k4 = (v - 10.5) / 5.0;
          tI2[k] = Math.exp(-k4 * k4) * 0.72;
        }
        d1Amp[k] = 8 + 28 * smoothstep(8, -48, v) + 22 * smoothstep(6, 95, v);
        d2Amp[k] = 9 + 26 * smoothstep(8, -44, v) + 26 * smoothstep(8, 120, v);
      }
      LIGHT_LUT = { tWa: tWa, tCb: tCb, tPr: tPr, tW2: tW2, tI1: tI1, tI2: tI2, d1Amp: d1Amp, d2Amp: d2Amp };
      return LIGHT_LUT;
    }

    function draw(canvas, theme) {
      var footer = canvas.closest('.site-footer') || canvas.parentElement;
      if (!footer) return;
      var rect = footer.getBoundingClientRect();
      var cssW = rect.width, cssH = rect.height;
      if (cssW < 2 || cssH < 2) return;

      var dpr = Math.min(Math.max(window.devicePixelRatio || 1, 1), 2.5);
      var cw = Math.max(1, Math.min(Math.round(cssW * dpr), 2880));
      var scale = cw / cssW;
      var ch = Math.max(1, Math.round(cssH * scale));
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
      }
      var ctx = canvas.getContext('2d');
      if (!ctx) return;

      var topPad = parseFloat(getComputedStyle(footer).paddingTop) || 144;
      var img = ctx.createImageData(cw, ch);
      var data = img.data;
      var out32 = IS_LE ? new Uint32Array(data.buffer) : null;
      var invS = cssH / ch;
      var invW = cw > 1 ? 1 / (cw - 1) : 1;
      var PI = Math.PI;
      var S1 = 0x5bd1e995 | 0, S2 = 0x1b873593 | 0, S3 = 0x85ebca6b | 0, S4 = 0xc2b2ae35 | 0;
      var hiDpi = scale > 1.35;
      var wFine = hiDpi ? 0.66 : 0.78;
      var wCoarse = 1 - wFine;
      var fgScale = hiDpi ? 1.15 : 1.0;
      var coarseRow = new Float32Array((cw >> 1) + 1);
      var lastY2 = -1;
      var x, y, idx = 0, p32 = 0, cx, cy2, hB;

      if (theme === 'dark') {
        var P = PAL.dark;
        var DL = getDarkLut();
        var d_tH = DL.tH, d_tCr = DL.tCr, d_tCo = DL.tCo, d_tPe = DL.tPe;
        var d_tPl = DL.tPl, d_tLo = DL.tLo, d_amp = DL.dAmp, d_fg = DL.dFg;
        var bg0 = P.bg[0], bg1 = P.bg[1], bg2 = P.bg[2];
        var ph0 = P.plumHi[0], ph1 = P.plumHi[1], ph2 = P.plumHi[2];
        var cr0 = P.crimson[0], cr1 = P.crimson[1], cr2 = P.crimson[2];
        var co0 = P.coral[0], co1 = P.coral[1], co2 = P.coral[2];
        var pe0 = P.peach[0], pe1 = P.peach[1], pe2 = P.peach[2];
        var pl0 = P.plum[0], pl1 = P.plum[1], pl2 = P.plum[2];
        var ba0 = P.base[0], ba1 = P.base[1], ba2 = P.base[2];
        var ridgeY = new Float32Array(cw), emberMod = new Float32Array(cw), emberPow = new Float32Array(cw);
        var lR = new Float32Array(cw), lG = new Float32Array(cw), lB = new Float32Array(cw), rimX = new Float32Array(cw);
        for (x = 0; x < cw; x++) {
          var u = x * invW;
          ridgeY[x] = topPad * 0.62 - 22 * Math.sin(u * PI) - 7 * Math.sin(u * PI * 2 - 0.55);
          var de = (u - 0.60) / 0.48, em = 0.48 + 0.52 * Math.exp(-de * de);
          emberMod[x] = em; emberPow[x] = Math.pow(em, 1.3);
          var hw = smoothstep(0.12, 0.88, u) * 0.68 + 0.16;
          lR[x] = P.indigo[0] + (P.wine[0] - P.indigo[0]) * hw;
          lG[x] = P.indigo[1] + (P.wine[1] - P.indigo[1]) * hw;
          lB[x] = P.indigo[2] + (P.wine[2] - P.indigo[2]) * hw;
          var dr = (u - 0.76) / 0.34;
          rimX[x] = Math.exp(-dr * dr);
        }
        var darkFill = (255 << 24) | (14 << 16) | (14 << 8) | 14;
        for (y = 0; y < ch; y++) {
          var ly = y * invS, seam = smoothstep(0, 22, ly);
          if (seam === 0) {
            if (out32) {
              out32.fill(darkFill, p32, p32 + cw);
              p32 += cw;
            } else {
              for (x = 0; x < cw; x++) { data[idx++] = 14; data[idx++] = 14; data[idx++] = 14; data[idx++] = 255; }
            }
            continue;
          }
          var topSeal = smoothstep(4, 28, ly);
          var tBot = smoothstep(cssH * 0.62, cssH * 0.98, ly) * 0.72;
          var rimY = smoothstep(cssH - 95, cssH, ly) * 0.24;
          var litFade = 1 - 0.55 * smoothstep(105, cssH, ly);
          var fgMul = 510 * seam * fgScale;
          var fgLit = 0.048 * litFade * topSeal;
          cy2 = y >> 1;
          if (cy2 !== lastY2) {
            lastY2 = cy2;
            var cLen = (cw >> 1) + 1;
            for (cx = 0; cx < cLen; cx++) {
              hB = hashU32(cx, cy2, S2);
              coarseRow[cx] = wCoarse * (((hB & 0xffff) + (hB >>> 16)) * INV16 - 1);
            }
          }
          for (x = 0; x < cw; x++) {
            var d = ly - ridgeY[x], emx = emberMod[x];
            var kd = d <= LUT_MIN ? 0 : d >= LUT_MAX ? LUT_LAST : ((d - LUT_MIN) * LUT_SCALE + 0.5) | 0;
            var hA = hashU32(x, y, S1), hC = hashU32(x, y, S3);
            var stipple = wFine * (((hA & 0xffff) + (hA >>> 16)) * INV16 - 1) + coarseRow[x >> 1];
            var ds = d + stipple * d_amp[kd] * topSeal;
            var ks = ds <= LUT_MIN ? 0 : ds >= LUT_MAX ? LUT_LAST : ((ds - LUT_MIN) * LUT_SCALE + 0.5) | 0;
            var r = bg0, g = bg1, b = bg2;
            var tH = d_tH[ks];
            if (tH > 0) { r += (ph0 - r) * tH; g += (ph1 - g) * tH; b += (ph2 - b) * tH; }
            var tCr = d_tCr[ks];
            if (tCr > 0) { tCr *= (0.64 + 0.36 * emx); r += (cr0 - r) * tCr; g += (cr1 - g) * tCr; b += (cr2 - b) * tCr; }
            var tCo = d_tCo[ks];
            if (tCo > 0) {
              tCo *= emx;
              r += (co0 - r) * tCo; g += (co1 - g) * tCo; b += (co2 - b) * tCo;
              var tPe = d_tPe[ks] * emberPow[x];
              r += (pe0 - r) * tPe; g += (pe1 - g) * tPe; b += (pe2 - b) * tPe;
            }
            var tPl = d_tPl[ks];
            if (tPl > 0) { r += (pl0 - r) * tPl; g += (pl1 - g) * tPl; b += (pl2 - b) * tPl; }
            var tLo = d_tLo[ks];
            if (tLo > 0) {
              r += (lR[x] + (ba0 - lR[x]) * tBot - r) * tLo;
              g += (lG[x] + (ba1 - lG[x]) * tBot - g) * tLo;
              b += (lB[x] + (ba2 - lB[x]) * tBot - b) * tLo;
            }
            if (rimY > 0) {
              var tRi = rimY * rimX[x];
              r += (pl0 - r) * tRi; g += (pl1 - g) * tRi; b += (pl2 - b) * tRi;
            }
            var sr = LIN_TO_SRGB[r <= 0 ? 0 : r >= 1 ? 1024 : (r * 1024 + 0.5) | 0];
            var sg = LIN_TO_SRGB[g <= 0 ? 0 : g >= 1 ? 1024 : (g * 1024 + 0.5) | 0];
            var sb = LIN_TO_SRGB[b <= 0 ? 0 : b >= 1 ? 1024 : (b * 1024 + 0.5) | 0];
            var fg = (((hC & 0xffff) * INV16) - 0.5) * (0.011 + fgLit * d_fg[kd]) * fgMul;
            sr += fg * 1.06; sg += fg * 0.98; sb += fg * 0.94;
            if (seam < 1) { sr = 14 + (sr - 14) * seam; sg = 14 + (sg - 14) * seam; sb = 14 + (sb - 14) * seam; }
            if (out32) {
              var ir = sr <= 0 ? 0 : sr >= 255 ? 255 : (sr + 0.5) | 0;
              var ig = sg <= 0 ? 0 : sg >= 255 ? 255 : (sg + 0.5) | 0;
              var ib = sb <= 0 ? 0 : sb >= 255 ? 255 : (sb + 0.5) | 0;
              out32[p32++] = (255 << 24) | (ib << 16) | (ig << 8) | ir;
            } else {
              data[idx++] = sr; data[idx++] = sg; data[idx++] = sb; data[idx++] = 255;
            }
          }
        }
      } else {
        var L = PAL.light;
        var LL = getLightLut();
        var l_tWa = LL.tWa, l_tCb = LL.tCb, l_tPr = LL.tPr, l_tW2 = LL.tW2;
        var l_tI1 = LL.tI1, l_tI2 = LL.tI2, l_d1A = LL.d1Amp, l_d2A = LL.d2Amp;
        var cb0 = L.cobalt[0], cb1 = L.cobalt[1], cb2 = L.cobalt[2];
        var pr0 = L.periwinkle[0], pr1 = L.periwinkle[1], pr2 = L.periwinkle[2];
        var ic0 = L.iceCrest[0], ic1 = L.iceCrest[1], ic2 = L.iceCrest[2];
        var w1Y = new Float32Array(cw), w2Y = new Float32Array(cw), cobX = new Float32Array(cw), rosX = new Float32Array(cw);
        var w2R = new Float32Array(cw), w2G = new Float32Array(cw), w2B = new Float32Array(cw);
        var wbR = new Float32Array(cw), wbG = new Float32Array(cw), wbB = new Float32Array(cw);
        var bR = new Float32Array(cw), bG = new Float32Array(cw), bB = new Float32Array(cw);
        for (x = 0; x < cw; x++) {
          var uL = x * invW, sU = Math.sin(uL * PI);
          w1Y[x] = topPad * 0.56 - 20 * sU + 12 * (uL - 0.45);
          w2Y[x] = topPad * 0.68 - 18 * sU - 14 * (uL - 0.45);
          var dcx = (uL - 0.26) / 0.42; cobX[x] = 0.22 + 0.78 * Math.exp(-dcx * dcx);
          var drx = (uL - 0.66) / 0.44; rosX[x] = 0.20 + 0.80 * Math.exp(-drx * drx);
          var ws = smoothstep(0.46, 0.94, uL) * 0.82;
          w2R[x] = L.berry[0] + (L.coral[0] - L.berry[0]) * ws;
          w2G[x] = L.berry[1] + (L.coral[1] - L.berry[1]) * ws;
          w2B[x] = L.berry[2] + (L.coral[2] - L.berry[2]) * ws;
          var hl = smoothstep(0, 0.55, uL), hr = smoothstep(0.45, 1, uL);
          var mR = L.mistL[0] + (L.mistC[0] - L.mistL[0]) * hl;
          var mG = L.mistL[1] + (L.mistC[1] - L.mistL[1]) * hl;
          var mB = L.mistL[2] + (L.mistC[2] - L.mistL[2]) * hl;
          wbR[x] = mR + (L.mistR[0] - mR) * hr; wbG[x] = mG + (L.mistR[1] - mG) * hr; wbB[x] = mB + (L.mistR[2] - mB) * hr;
          var bu = smoothstep(0.25, 0.90, uL);
          bR[x] = L.mistB[0] + (L.cream[0] - L.mistB[0]) * bu;
          bG[x] = L.mistB[1] + (L.cream[1] - L.mistB[1]) * bu;
          bB[x] = L.mistB[2] + (L.cream[2] - L.mistB[2]) * bu;
        }
        var lightFill = 0xffffffff | 0;
        for (y = 0; y < ch; y++) {
          var lyL = y * invS, seamL = smoothstep(0, 22, lyL);
          if (seamL === 0) {
            if (out32) {
              out32.fill(lightFill, p32, p32 + cw);
              p32 += cw;
            } else {
              for (x = 0; x < cw; x++) { data[idx++] = 255; data[idx++] = 255; data[idx++] = 255; data[idx++] = 255; }
            }
            continue;
          }
          var topSealL = smoothstep(4, 28, lyL);
          var tBotL = smoothstep(cssH * 0.55, cssH * 0.98, lyL) * 0.70;
          var textVeil = smoothstep(topPad - 24, topPad + 14, lyL) * 0.66;
          var fgMulL = 255 * seamL * fgScale;
          cy2 = y >> 1;
          if (cy2 !== lastY2) {
            lastY2 = cy2;
            var cLenL = (cw >> 1) + 1;
            for (cx = 0; cx < cLenL; cx++) {
              hB = hashU32(cx, cy2, S2);
              coarseRow[cx] = wCoarse * (((hB & 0xffff) + (hB >>> 16)) * INV16 - 1);
            }
          }
          for (x = 0; x < cw; x++) {
            var d1 = lyL - w1Y[x], d2 = lyL - w2Y[x], cxv = cobX[x], rxv = rosX[x];
            var kd1 = d1 <= LUT_MIN ? 0 : d1 >= LUT_MAX ? LUT_LAST : ((d1 - LUT_MIN) * LUT_SCALE + 0.5) | 0;
            var kd2 = d2 <= LUT_MIN ? 0 : d2 >= LUT_MAX ? LUT_LAST : ((d2 - LUT_MIN) * LUT_SCALE + 0.5) | 0;
            var h1 = hashU32(x, y, S1), h3 = hashU32(x, y, S3), h4 = hashU32(x, y, S4);
            var co = coarseRow[x >> 1];
            var st1 = wFine * (((h1 & 0xffff) + (h1 >>> 16)) * INV16 - 1) + co;
            var st2 = wFine * (((h4 & 0xffff) + (h4 >>> 16)) * INV16 - 1) + co;
            var d1s = d1 + st1 * l_d1A[kd1] * topSealL;
            var d2s = d2 + st2 * l_d2A[kd2] * topSealL;
            var k1s = d1s <= LUT_MIN ? 0 : d1s >= LUT_MAX ? LUT_LAST : ((d1s - LUT_MIN) * LUT_SCALE + 0.5) | 0;
            var k2s = d2s <= LUT_MIN ? 0 : d2s >= LUT_MAX ? LUT_LAST : ((d2s - LUT_MIN) * LUT_SCALE + 0.5) | 0;
            var wcR = wbR[x] + (bR[x] - wbR[x]) * tBotL;
            var wcG = wbG[x] + (bG[x] - wbG[x]) * tBotL;
            var wcB = wbB[x] + (bB[x] - wbB[x]) * tBotL;
            var rL = 1, gL = 1, bL = 1;
            var tWa = l_tWa[k1s < k2s ? k1s : k2s];
            if (tWa > 0) { rL += (wcR - rL) * tWa; gL += (wcG - gL) * tWa; bL += (wcB - bL) * tWa; }
            var tCb = l_tCb[k1s];
            if (tCb > 0) {
              tCb *= cxv;
              var m1 = tCb * 0.68; rL += (cb0 - rL) * m1; gL += (cb1 - gL) * m1; bL += (cb2 - bL) * m1;
            }
            var tPr = l_tPr[k1s];
            if (tPr > 0) { tPr *= cxv; rL += (pr0 - rL) * tPr; gL += (pr1 - gL) * tPr; bL += (pr2 - bL) * tPr; }
            var tW2 = l_tW2[k2s];
            if (tW2 > 0) {
              tW2 *= rxv;
              var m2 = tW2 * 0.62; rL += (w2R[x] - rL) * m2; gL += (w2G[x] - gL) * m2; bL += (w2B[x] - bL) * m2;
            }
            var m3 = l_tI1[k1s];
            if (m3 > 0) { m3 *= (0.55 + 0.45 * cxv); rL += (ic0 - rL) * m3; gL += (ic1 - gL) * m3; bL += (ic2 - bL) * m3; }
            var m4 = l_tI2[k2s];
            if (m4 > 0) { m4 *= rxv; rL += (1 - rL) * m4; gL += (1 - gL) * m4; bL += (1 - bL) * m4; }
            if (textVeil > 0) { rL += (wcR - rL) * textVeil; gL += (wcG - gL) * textVeil; bL += (wcB - bL) * textVeil; }
            var srL = LIN_TO_SRGB[rL <= 0 ? 0 : rL >= 1 ? 1024 : (rL * 1024 + 0.5) | 0];
            var sgL = LIN_TO_SRGB[gL <= 0 ? 0 : gL >= 1 ? 1024 : (gL * 1024 + 0.5) | 0];
            var sbL = LIN_TO_SRGB[bL <= 0 ? 0 : bL >= 1 ? 1024 : (bL * 1024 + 0.5) | 0];
            var we = tCb + tW2 + 0.30 * tWa;
            if (we > 1) we = 1;
            var fgL = ((((h3 & 0xffff) * INV16) - 0.5) * 2 - 0.12) * (0.014 + 0.044 * we * topSealL) * fgMulL;
            srL += fgL; sgL += fgL; sbL += fgL;
            if (seamL < 1) { srL = 255 + (srL - 255) * seamL; sgL = 255 + (sgL - 255) * seamL; sbL = 255 + (sbL - 255) * seamL; }
            if (out32) {
              var irL = srL <= 0 ? 0 : srL >= 255 ? 255 : (srL + 0.5) | 0;
              var igL = sgL <= 0 ? 0 : sgL >= 255 ? 255 : (sgL + 0.5) | 0;
              var ibL = sbL <= 0 ? 0 : sbL >= 255 ? 255 : (sbL + 0.5) | 0;
              out32[p32++] = (255 << 24) | (ibL << 16) | (igL << 8) | irL;
            } else {
              data[idx++] = srL; data[idx++] = sgL; data[idx++] = sbL; data[idx++] = 255;
            }
          }
        }
      }
      ctx.putImageData(img, 0, 0);
    }

    function setup() {
      var canvas = document.querySelector('[data-footer-art]');
      if (!canvas) return;
      var footer = canvas.closest('.site-footer') || canvas.parentElement;
      var lastW = 0, lastH = 0, lastDpr = 0, timer = null;
      function currentTheme() {
        return (window.SiteTheme && window.SiteTheme.get()) || root.getAttribute('data-theme') || 'light';
      }
      function repaint(force) {
        var r = footer.getBoundingClientRect();
        var dpr = Math.min(Math.max(window.devicePixelRatio || 1, 1), 2.5);
        if (!force && Math.abs(r.width - lastW) <= 4 && Math.abs(r.height - lastH) <= 8 && dpr === lastDpr) return;
        lastW = r.width; lastH = r.height; lastDpr = dpr;
        draw(canvas, currentTheme());
      }
      repaint(true);
      window.addEventListener('themechange', function (e) {
        draw(canvas, (e && e.detail && e.detail.theme) || currentTheme());
      });
      var schedule = function () {
        clearTimeout(timer);
        timer = setTimeout(function () { repaint(false); }, 120);
      };
      if (typeof ResizeObserver === 'function') {
        new ResizeObserver(schedule).observe(footer);
      } else {
        window.addEventListener('resize', schedule);
      }
      if (window.matchMedia) {
        var bindDpr = function () {
          var q = window.matchMedia('(resolution: ' + (window.devicePixelRatio || 1) + 'dppx)');
          var onDpr = function () { schedule(); bindDpr(); };
          if (typeof q.addEventListener === 'function') {
            q.addEventListener('change', onDpr, { once: true });
          }
        };
        bindDpr();
      }
    }

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', setup);
    } else {
      setup();
    }
  })();
})();
