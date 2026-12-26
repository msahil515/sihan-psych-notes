/* Book covers for the Textbooks shelf. Sihan, 12 Dec 2026: "Can you generate a proper cover for each of the
   textbooks more like an original textbook cover kind of a thing, graphic-wise."
   Each book gets its own drawn art, its own colours and a publisher-style layout (title, authors, edition
   roundel, spine edge). Original designs: none copies a publisher's real cover.
   Runs in a browser page: Covers.draw(canvas, key) paints one 800x1200 (2:3) cover. Pinel's brain needs
   brain.js (sihan-met-flashcards) loaded first. Driven by render.cjs. */
(function () {
  "use strict";
  var W = 800, H = 1200, X0 = 92, X1 = 736; // text column: right of the spine hinge to the right margin
  var LABEL = "TEXTBOOKS"; // the imprint's name; the Notes app's covers (sihan-met-flashcards notes-app/covers) set "NOTES"

  function rng(seed) {
    return function () {
      seed = (seed + 0x6d2b79f5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function seedOf(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }
  function hex(c, a) {
    var n = parseInt(c.slice(1), 16);
    return "rgba(" + (n >> 16) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + (a == null ? 1 : a) + ")";
  }
  function mix(c1, c2, t) {
    var a = parseInt(c1.slice(1), 16), b = parseInt(c2.slice(1), 16);
    var r = Math.round((a >> 16) + ((b >> 16) - (a >> 16)) * t), g = Math.round(((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * t),
      bl = Math.round((a & 255) + ((b & 255) - (a & 255)) * t);
    return "#" + ((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1);
  }

  // ---------- type ----------
  function setFont(ctx, weight, size, family, style) { ctx.font = (style || "") + " " + weight + " " + size + "px " + family; }
  function wrap(ctx, text, maxW) {
    var words = text.split(" "), lines = [], cur = "";
    words.forEach(function (w) {
      var t = cur ? cur + " " + w : w;
      if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t;
    });
    if (cur) lines.push(cur);
    return lines;
  }
  // biggest size (<= max) at which the text wraps into at most maxLines lines inside maxW; returns {size, lines}
  function fit(ctx, text, o) {
    for (var s = o.max; s >= (o.min || 20); s -= 2) {
      setFont(ctx, o.weight, s, o.family, o.style);
      ctx.letterSpacing = (o.track || 0) * s + "px";
      var forced = o.breaks ? text.split("\n") : [text], lines = [];
      forced.forEach(function (part) { lines = lines.concat(wrap(ctx, part, o.w)); });
      var widest = Math.max.apply(null, lines.map(function (l) { return ctx.measureText(l).width; }));
      if (lines.length <= (o.lines || 3) && widest <= o.w) return { size: s, lines: lines };
    }
    return { size: o.min || 20, lines: wrap(ctx, text, o.w) };
  }
  // draws a text block; returns the y just below it
  function text(ctx, str, o) {
    var f = fit(ctx, str, o), lh = f.size * (o.lh || 1.08), y = o.y;
    setFont(ctx, o.weight, f.size, o.family, o.style);
    ctx.letterSpacing = (o.track || 0) * f.size + "px";
    ctx.fillStyle = o.color; ctx.textBaseline = "alphabetic"; ctx.textAlign = o.align || "left";
    var x = o.align === "center" ? (o.x + o.w / 2) : o.align === "right" ? o.x + o.w : o.x;
    if (o.up) y -= lh * (f.lines.length - 1); // anchor the LAST line's baseline at o.y
    f.lines.forEach(function (l, i) {
      if (o.shadow) { ctx.save(); ctx.shadowColor = o.shadow; ctx.shadowBlur = 24; ctx.fillText(l, x, y + i * lh); ctx.restore(); }
      else ctx.fillText(l, x, y + i * lh);
    });
    ctx.letterSpacing = "0px"; ctx.textAlign = "left";
    return y + (f.lines.length - 1) * lh + f.size * 0.35;
  }
  function caps(ctx, str, o) { return text(ctx, str.toUpperCase(), Object.assign({ track: 0.16, lines: 2, lh: 1.35 }, o)); }

  // ---------- the physical book ----------
  function spine(ctx) {
    var g = ctx.createLinearGradient(0, 0, 70, 0);
    g.addColorStop(0, "rgba(0,0,0,.42)"); g.addColorStop(0.32, "rgba(0,0,0,.14)"); g.addColorStop(0.42, "rgba(255,255,255,.16)");
    g.addColorStop(0.5, "rgba(0,0,0,.18)"); g.addColorStop(0.62, "rgba(255,255,255,.06)"); g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, 70, H);
  }
  function grain(ctx, seed, a) {
    var R = rng(seed), img = ctx.getImageData(0, 0, W, H), d = img.data;
    for (var i = 0; i < d.length; i += 4) { var n = (R() - 0.5) * 255 * (a || 0.05); d[i] += n; d[i + 1] += n; d[i + 2] += n; }
    ctx.putImageData(img, 0, 0);
  }
  function sheen(ctx) {
    var g = ctx.createLinearGradient(W, 0, 0, H);
    g.addColorStop(0, "rgba(255,255,255,.10)"); g.addColorStop(0.35, "rgba(255,255,255,0)"); g.addColorStop(1, "rgba(0,0,0,.12)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  function roundel(ctx, x, y, r, ord, bg, fg, ring) {
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,.35)"; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
    ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.restore();
    if (ring) { ctx.strokeStyle = ring; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, r - 8, 0, 7); ctx.stroke(); }
    ctx.fillStyle = fg; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
    var m = ord.match(/^(\d+)(\D+)$/);
    setFont(ctx, 800, r * 0.78, "'Avenir Next'"); ctx.letterSpacing = "-1px";
    var wn = ctx.measureText(m[1]).width; setFont(ctx, 700, r * 0.34, "'Avenir Next'"); var ws = ctx.measureText(m[2]).width;
    setFont(ctx, 800, r * 0.78, "'Avenir Next'"); ctx.textAlign = "left"; ctx.fillText(m[1], x - (wn + ws) / 2, y + r * 0.16);
    setFont(ctx, 700, r * 0.34, "'Avenir Next'"); ctx.fillText(m[2], x - (wn + ws) / 2 + wn + 2, y - r * 0.16);
    ctx.letterSpacing = r * 0.03 + "px"; ctx.textAlign = "center"; setFont(ctx, 700, r * 0.2, "'Avenir Next'");
    ctx.fillText("EDITION", x, y + r * 0.52); ctx.letterSpacing = "0px"; ctx.textAlign = "left";
  }
  // the imprint: the Textbooks app's mark (a few points of light) and its name
  function imprint(ctx, x, y, color, align) {
    setFont(ctx, 700, 17, "'Avenir Next'"); ctx.letterSpacing = "4px";
    var label = LABEL, w = ctx.measureText(label).width + 34, x0 = align === "right" ? x - w : x;
    var R = rng(7), pts = [[0, 0], [9, -6], [16, 1], [7, 8], [14, 11], [3, 13], [20, -5], [22, 9]];
    ctx.fillStyle = color;
    pts.forEach(function (p, i) { ctx.globalAlpha = 0.55 + R() * 0.45; ctx.beginPath(); ctx.arc(x0 + p[0] + 2, y - 8 + p[1] * 0.75, i % 3 ? 2 : 2.8, 0, 7); ctx.fill(); });
    ctx.globalAlpha = 1; ctx.fillText(label, x0 + 34, y); ctx.letterSpacing = "0px";
  }
  function rule(ctx, x, y, w, color, lw) { ctx.fillStyle = color; ctx.fillRect(x, y, w, lw || 3); }

  // ---------- shapes ----------
  function catmull(pts, steps, closed) {
    var out = [], n = pts.length;
    for (var i = 0; i < (closed ? n : n - 1); i++) {
      var p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
      if (!closed) { if (i === 0) p0 = p1; if (i + 2 >= n) p3 = p2; }
      for (var s = 0; s < steps; s++) {
        var t = s / steps, t2 = t * t, t3 = t2 * t;
        out.push([0, 1].map(function (k) {
          return 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3);
        }));
      }
    }
    if (!closed) out.push(pts[n - 1]);
    return out;
  }
  // a human head in profile, facing right, in a 1 x 1.3 box (neck runs off the bottom)
  var PROFILE = [[0.36, 1.3], [0.35, 1.12], [0.31, 0.99], [0.19, 0.9], [0.1, 0.75], [0.065, 0.56], [0.095, 0.37], [0.19, 0.19],
    [0.35, 0.075], [0.54, 0.05], [0.69, 0.1], [0.785, 0.21], [0.825, 0.33], [0.835, 0.41], [0.815, 0.465], [0.865, 0.545],
    [0.925, 0.625], [0.915, 0.655], [0.86, 0.668], [0.858, 0.7], [0.882, 0.722], [0.857, 0.745], [0.872, 0.772], [0.85, 0.8],
    [0.838, 0.83], [0.858, 0.872], [0.846, 0.912], [0.795, 0.94], [0.7, 0.962], [0.635, 1.0], [0.622, 1.1], [0.63, 1.3]];
  function head(x, y, s, flip) {
    return catmull(PROFILE, 10, false).map(function (p) { return [x + (flip ? 1 - p[0] : p[0]) * s, y + p[1] * s]; });
  }
  function poly(ctx, pts, close) {
    ctx.beginPath(); pts.forEach(function (p, i) { i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }); if (close) ctx.closePath();
  }
  function fillBg(ctx, c1, c2, cx, cy) {
    var g = ctx.createRadialGradient(cx || W * 0.6, cy || H * 0.35, 40, cx || W * 0.6, cy || H * 0.35, H * 0.95);
    g.addColorStop(0, c1); g.addColorStop(1, c2); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  function glowDot(ctx, x, y, r, color, a) {
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, hex(color, a)); g.addColorStop(1, hex(color, 0)); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  }

  // ---------- the books ----------
  var B = {};

  // Fish: psychopathology as a mind's contour map, the outer lines breaking up
  function fishCover(top, deep, coral, kicker, full) { return function (ctx, R) {
    var cream = "#fbe8cc", panel = "#f4ecdd", ink = "#0b2a31";
    fillBg(ctx, top, deep, 520, 300);
    var cx = 395, cy = 380, sc = 600;
    for (var k = 0; k < 30; k++) {
      var f = 1 - k * 0.031, t = k / 29, pts = head(cx - sc * 0.5, cy - sc * 0.62, sc, false);
      var amp = (1 - t) * 16;
      pts = pts.map(function (p, i) {
        var dx = p[0] - cx, dy = p[1] - cy, n = Math.sin(i * 0.21 + k * 1.7) * Math.cos(i * 0.057 + k) * amp;
        return [cx + dx * f + n, cy + dy * f + n * 0.6];
      });
      ctx.strokeStyle = hex(mix(coral, cream, t), 0.35 + 0.6 * t); ctx.lineWidth = k % 5 === 0 ? 3 : 1.6;
      poly(ctx, pts, false); ctx.stroke();
    }
    glowDot(ctx, cx + 70, cy - 10, 120, cream, 0.35);
    // the panel: cream, like a hardback's printed board
    ctx.fillStyle = panel; ctx.fillRect(0, 760, W, H - 760);
    rule(ctx, 0, 760, W, coral, 10);
    caps(ctx, "Fish's", { x: X0, y: 836, w: 400, weight: 700, max: 26, family: "'Avenir Next'", color: kicker, track: 0.3 });
    var y = text(ctx, "Clinical Psychopathology", { x: X0, y: 910, w: X1 - X0 - 20, weight: 700, max: 78, family: "Baskerville", color: ink, lines: 2, lh: 1.02 });
    y = text(ctx, "Signs and Symptoms in Psychiatry", { x: X0, y: y + 44, w: X1 - X0, weight: 400, max: 32, family: "Baskerville", style: "italic", color: "#3a5960", lines: 1 });
    caps(ctx, "Patricia Casey  ·  Brendan Kelly", { x: X0, y: 1140, w: 560, weight: 600, max: 20, family: "'Avenir Next'", color: ink, track: 0.14 });
    roundel(ctx, 664, 760, 64, "5th", coral, "#fff", "rgba(255,255,255,.5)");
    if (full) caps(ctx, "The full text, word for word", { x: X0, y: 1086, w: X1 - X0, weight: 700, max: 20, family: "'Avenir Next'", color: kicker, track: 0.14 });
    imprint(ctx, X1, 1140, "#8aa0a3", "right");
  }; }
  B["fish-psychopathology"] = fishCover("#0e3a44", "#06191e", "#ff8a5c", "#d0532b");
  // the real Fish text: the same map as the notes book, in blue
  B["fish-text"] = fishCover("#123f78", "#050f24", "#7cc8ff", "#1b5fa8", true);

  // Sims: an iris, looking in
  function simsCover(top, deep, gold, rose, disc, full) { return function (ctx, R) {
    var cream = "#fcefdc";
    fillBg(ctx, top, deep, 420, 720);
    var cx = 420, cy = 700;
    for (var e = 0; e < 9; e++) { ctx.strokeStyle = hex(rose, 0.16 - e * 0.015); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(cx, cy, 330 + e * 34, 0, 7); ctx.stroke(); }
    ctx.fillStyle = disc; ctx.beginPath(); ctx.arc(cx, cy, 300, 0, 7); ctx.fill();
    for (var i = 0; i < 1100; i++) {
      var a = R() * Math.PI * 2, r0 = 74 + R() * 30, r1 = 180 + R() * 118, bend = (R() - 0.5) * 0.18, t = R();
      ctx.strokeStyle = hex(mix(gold, rose, Math.min(1, (r1 - 180) / 118 * 0.8 + t * 0.3)), 0.22 + R() * 0.35);
      ctx.lineWidth = 0.8 + R() * 1.6; ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      ctx.quadraticCurveTo(cx + Math.cos(a + bend) * (r0 + r1) / 2, cy + Math.sin(a + bend) * (r0 + r1) / 2, cx + Math.cos(a + bend * 1.6) * r1, cy + Math.sin(a + bend * 1.6) * r1);
      ctx.stroke();
    }
    ctx.strokeStyle = hex(gold, 0.75); ctx.lineWidth = 3;
    ctx.beginPath(); for (var j = 0; j <= 160; j++) { var aa = j / 160 * Math.PI * 2, rr = 140 + Math.sin(aa * 14) * 9; ctx[j ? "lineTo" : "moveTo"](cx + Math.cos(aa) * rr, cy + Math.sin(aa) * rr); } ctx.stroke();
    ctx.strokeStyle = "rgba(10,0,8,.9)"; ctx.lineWidth = 22; ctx.beginPath(); ctx.arc(cx, cy, 300, 0, 7); ctx.stroke();
    var pg = ctx.createRadialGradient(cx, cy, 40, cx, cy, 82); pg.addColorStop(0, "#000"); pg.addColorStop(0.85, "#050003"); pg.addColorStop(1, "rgba(5,0,3,0)");
    ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(cx, cy, 82, 0, 7); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.85)"; ctx.beginPath(); ctx.ellipse(cx + 34, cy - 40, 20, 13, -0.6, 0, 7); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.35)"; ctx.beginPath(); ctx.arc(cx - 30, cy + 34, 6, 0, 7); ctx.fill();
    caps(ctx, "Sims'", { x: X0, y: 120, w: 300, weight: 700, max: 28, family: "'Avenir Next'", color: gold, track: 0.34 });
    var y = text(ctx, "Symptoms in the Mind", { x: X0, y: 214, w: X1 - X0, weight: 400, max: 94, family: "Didot", color: cream, lines: 2, lh: 0.98 });
    text(ctx, "Textbook of Descriptive Psychopathology", { x: X0, y: y + 42, w: X1 - X0, weight: 400, max: 30, family: "Didot", style: "italic", color: hex(cream, 0.8), lines: 1 });
    caps(ctx, "Femi Oyebode", { x: X0, y: 1118, w: 420, weight: 600, max: 24, family: "'Avenir Next'", color: cream, track: 0.24 });
    imprint(ctx, X0, 1160, hex(cream, 0.55));
    roundel(ctx, 652, 1092, 62, "7th", gold, "#2a0820");
    if (full) caps(ctx, "The full text, word for word", { x: X0, y: 1066, w: X1 - X0, weight: 700, max: 20, family: "'Avenir Next'", color: gold, track: 0.14 });
  }; }
  B["sims-symptoms"] = simsCover("#4a1238", "#12030e", "#f6c76e", "#d6557c", "#1a0614");
  // the real Sims text: the same iris as the notes book, in blue
  B["sims-text"] = simsCover("#123f78", "#050f24", "#ffd27a", "#4aa3ff", "#061530", true);

  // Schultz: three people in one head, overlapping
  function schultzCover(paper, ink, cols, line) { return function (ctx, R) {
    ctx.fillStyle = paper; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.globalCompositeOperation = "multiply";
    [[cols[0], 150, 520, false], [cols[1], 300, 560, true], [cols[2], 250, 470, false]].forEach(function (h) {
      ctx.fillStyle = h[0]; ctx.globalAlpha = 0.92;
      poly(ctx, head(h[1] - 40, h[2], 470, h[3]).concat([[h[3] ? h[1] + 470 - 0.36 * 470 - 40 : h[1] + 0.36 * 470 - 40, 1300]]), true); ctx.fill();
    });
    ctx.restore();
    ctx.strokeStyle = ink; ctx.lineWidth = 3; poly(ctx, head(210, 500, 470, false), false); ctx.stroke();
    caps(ctx, "Duane P. Schultz  ·  Sydney Ellen Schultz", { x: X0, y: 112, w: X1 - X0, weight: 600, max: 20, family: "'Avenir Next'", color: ink, track: 0.16, lines: 1 });
    rule(ctx, X0, 140, X1 - X0, ink, 3);
    text(ctx, "Theories of\nPersonality", { x: X0, y: 250, w: X1 - X0, weight: 700, max: 104, family: "Futura", color: ink, lines: 2, lh: 0.98, breaks: true, track: -0.02 });
    if (line) caps(ctx, line, { x: X0, y: 448, w: 520, weight: 700, max: 20, family: "'Avenir Next'", color: ink, track: 0.14 });
    roundel(ctx, 664, 1100, 60, "11th", ink, paper);
    imprint(ctx, X0, 1150, ink);
  }; }
  B["schultz-personality"] = schultzCover("#efe5d0", "#1b1712", ["#e2483d", "#2f6fd6", "#f2b21b"]);
  // the real book: the same three heads in green, violet and sky
  B["schultz-text"] = schultzCover("#e6eef5", "#101a2b", ["#19a37f", "#7a5be0", "#4db5ee"], "The full text, word for word");

  // Ewen: the mind as an iceberg, most of it under the water
  B["ewen-text"] = function (ctx, R) {
    var ink = "#0d2233", sky = "#f4d9c6", sea = "#0f5c6e", deep = "#062a3a", ice = "#fbf7f0", wl = 610;
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    var g = ctx.createLinearGradient(0, wl, 0, H); g.addColorStop(0, sea); g.addColorStop(1, deep);
    ctx.fillStyle = g; ctx.fillRect(0, wl, W, H - wl);
    ctx.fillStyle = "#e4633f"; ctx.beginPath(); ctx.arc(610, 520, 62, 0, 7); ctx.fill();
    ctx.fillStyle = ice; poly(ctx, [[300, wl], [352, 530], [398, 512], [440, 462], [482, 528], [520, 556], [548, wl]], true); ctx.fill();
    ctx.fillStyle = "#d3dfe2"; poly(ctx, [[440, 462], [482, 528], [520, 556], [548, wl], [430, wl], [452, 540]], true); ctx.fill();
    ctx.fillStyle = "#6fb6bf"; poly(ctx, [[232, wl], [606, wl], [664, 712], [618, 838], [520, 960], [430, 1046], [352, 956], [226, 846], [184, 716]], true); ctx.fill();
    ctx.fillStyle = "#4a95a3"; poly(ctx, [[430, wl], [606, wl], [664, 712], [618, 838], [520, 960], [430, 1046], [470, 850], [398, 730]], true); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,.28)"; ctx.lineWidth = 2;
    for (var i = 0; i < 26; i++) { var y = wl + 24 + R() * 520, x = 60 + R() * 640, w = 24 + R() * 70; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.stroke(); }
    ctx.fillStyle = "rgba(255,255,255,.75)"; ctx.fillRect(0, wl - 2, W, 4);
    caps(ctx, "Robert B. Ewen", { x: X0, y: 112, w: X1 - X0, weight: 600, max: 22, family: "'Avenir Next'", color: ink, track: 0.2, lines: 1 });
    rule(ctx, X0, 138, X1 - X0, ink, 3);
    text(ctx, "An Introduction to\nTheories of\nPersonality", { x: X0, y: 226, w: X1 - X0, weight: 700, max: 78, family: "Futura", color: ink, lines: 3, lh: 1.0, breaks: true, track: -0.02 });
    caps(ctx, "The full text, word for word", { x: X0, y: 440, w: 330, weight: 700, max: 18, family: "'Avenir Next'", color: ink, track: 0.1 });
    roundel(ctx, 664, 1100, 60, "7th", ice, deep);
    imprint(ctx, X0, 1150, ice);
  };

  // K&S Study Guide: one big question mark built from the five option letters
  B["ksguide-text"] = function (ctx, R) {
    var navy = "#12284f", pale = "#dfe9f7", hot = "#f28a3c";
    fillBg(ctx, "#23508f", "#0a1730", 400, 760);
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.letterSpacing = "0px";
    ctx.fillStyle = hot; ctx.font = "700 620px Futura"; ctx.fillText("?", 400, 790);
    "ABCDE".split("").forEach(function (l, k) {
      var x = 128 + k * 136, on = k === 4;
      ctx.beginPath(); ctx.arc(x, 1070, 44, 0, 7); ctx.fillStyle = on ? pale : "rgba(0,0,0,.25)"; ctx.fill();
      ctx.strokeStyle = pale; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = on ? navy : pale; ctx.font = "600 38px Futura"; ctx.fillText(l, x, 1073);
    });
    ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    caps(ctx, "Kaplan & Sadock", { x: X0, y: 116, w: X1 - X0, weight: 600, max: 24, family: "'Avenir Next'", color: pale, track: 0.2, lines: 1 });
    rule(ctx, X0, 142, X1 - X0, hot, 4);
    text(ctx, "Study Guide\nin Psychiatry", { x: X0, y: 250, w: X1 - X0, weight: 700, max: 104, family: "Futura", color: "#fff", lines: 2, lh: 1.0, breaks: true, track: -0.02 });
    caps(ctx, "The full text, word for word", { x: X0, y: 440, w: X1 - X0, weight: 700, max: 20, family: "'Avenir Next'", color: hot, track: 0.12, lines: 1 });
    imprint(ctx, X0, 1175, pale);
  };

  // Ahuja: 21 bars, one per chapter, each as long as its chapter
  B["ahuja-text"] = function (ctx, R) {
    var cream = "#f6f3dc", hot = "#ffd45e", at = [1, 5, 19, 33, 54, 69, 83, 89, 113, 121, 133, 142, 153, 162, 172, 199, 205, 213, 221, 229, 235, 241];
    fillBg(ctx, "#66751f", "#262d09", 400, 700);
    ctx.textBaseline = "middle"; ctx.letterSpacing = "0px";
    for (var n = 1; n <= 21; n++) {
      var y = 552 + (n - 1) * 27, w = 26 + (at[n] - at[n - 1]) * 21.5, on = n === 2;
      ctx.textAlign = "right"; ctx.fillStyle = on ? hot : cream; ctx.font = "600 19px Futura"; ctx.fillText(String(n), X0 + 26, y + 1);
      ctx.fillStyle = on ? hot : "rgba(246,243,220,.82)"; ctx.fillRect(X0 + 40, y - 8, w, 16);
    }
    ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    caps(ctx, "Niraj Ahuja", { x: X0, y: 116, w: X1 - X0, weight: 600, max: 24, family: "'Avenir Next'", color: cream, track: 0.2, lines: 1 });
    rule(ctx, X0, 142, X1 - X0, hot, 4);
    text(ctx, "A Short Textbook\nof Psychiatry", { x: X0, y: 245, w: X1 - X0, weight: 700, max: 88, family: "Futura", color: "#fff", lines: 2, lh: 1.08, breaks: true, track: -0.02 });
    caps(ctx, "The full text, word for word", { x: X0, y: 460, w: X1 - X0, weight: 700, max: 20, family: "'Avenir Next'", color: hot, track: 0.12, lines: 1 });
    imprint(ctx, X0, 1175, cream);
  };

  // Famous Studies: 38 numbered dots, one per study
  B["famous-text"] = function (ctx, R) {
    var cream = "#fbeee6", hot = "#f3b33d";
    fillBg(ctx, "#a32c50", "#3f0d22", 400, 700);
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.letterSpacing = "0px";
    for (var n = 1; n <= 38; n++) {
      var row = n <= 35 ? Math.floor((n - 1) / 7) : 5, col = n <= 35 ? (n - 1) % 7 : n - 36 + 2;
      var x = 110 + col * 96.6, y = 560 + row * 96, on = n % 9 === 5;
      ctx.beginPath(); ctx.arc(x, y, 36, 0, 7); ctx.fillStyle = on ? hot : "rgba(255,255,255,.08)"; ctx.fill();
      ctx.strokeStyle = on ? hot : cream; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = on ? "#3f0d22" : cream; ctx.font = "600 30px Futura"; ctx.fillText(String(n), x, y + 2);
    }
    ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    caps(ctx, "Summaries from Hock", { x: X0, y: 116, w: X1 - X0, weight: 600, max: 24, family: "'Avenir Next'", color: cream, track: 0.2, lines: 1 });
    rule(ctx, X0, 142, X1 - X0, hot, 4);
    text(ctx, "Famous\nStudies", { x: X0, y: 260, w: X1 - X0, weight: 700, max: 124, family: "Futura", color: "#fff", lines: 2, lh: 1.0, breaks: true, track: -0.02 });
    caps(ctx, "The full text, word for word", { x: X0, y: 460, w: X1 - X0, weight: 700, max: 20, family: "'Avenir Next'", color: hot, track: 0.12, lines: 1 });
    imprint(ctx, X0, 1175, cream);
  };

  // Tripathi: an answer sheet, one bubble filled in each row
  B["tripathi-text"] = function (ctx, R) {
    var ink = "#0c3b3a", bg = "#dff3ec", hot = "#e8553d", fill = [2, 0, 3, 1, 2, 1], L = "ABCD";
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = ink; ctx.fillRect(0, 560, W, H - 560);
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.letterSpacing = "0px";
    for (var r = 0; r < 6; r++) for (var c = 0; c < 4; c++) {
      var x = 268 + c * 142, y = 640 + r * 82, on = fill[r] === c;
      if (!c) { ctx.fillStyle = hex(bg, 0.6); ctx.font = "600 30px Futura"; ctx.fillText(r + 1, 130, y + 2); }
      ctx.beginPath(); ctx.arc(x, y, 31, 0, 7);
      if (on) { ctx.fillStyle = hot; ctx.fill(); } else { ctx.strokeStyle = hex(bg, 0.55); ctx.lineWidth = 3; ctx.stroke(); }
      ctx.fillStyle = on ? "#fff" : hex(bg, 0.75); ctx.font = "600 28px Futura"; ctx.fillText(L[c], x, y + 2);
    }
    ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    caps(ctx, "Praveen Tripathi", { x: X0, y: 116, w: X1 - X0, weight: 600, max: 22, family: "'Avenir Next'", color: ink, track: 0.2, lines: 1 });
    rule(ctx, X0, 142, X1 - X0, ink, 4);
    text(ctx, "Review of\nPsychiatry", { x: X0, y: 256, w: X1 - X0, weight: 700, max: 112, family: "Futura", color: ink, lines: 2, lh: 1.0, breaks: true, track: -0.02 });
    caps(ctx, "The full text, word for word", { x: X0, y: 480, w: X1 - X0, weight: 700, max: 20, family: "'Avenir Next'", color: hot, track: 0.12, lines: 1 });
    imprint(ctx, X0, 1150, bg);
  };

  // Richards: a card index, one card behind the other with its letter on the tab
  B["richards-text"] = function (ctx, R) {
    var ink = "#1c2340", bg = "#f3c343", cols = ["#d9482f", "#f7f1e3", "#2b6c8f", "#f7f1e3", "#1f8a70", "#f7f1e3", "#1c2340"], L = ["A", "E", "I", "M", "P", "S", "Z"];
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    for (var k = 0; k < 7; k++) {
      var x = 92 + k * 8, y = 560 + k * 74, w = 596, tw = 108, tx = x + (k * 163) % (w - tw - 20) + 10, c = cols[k], light = c === "#f7f1e3";
      ctx.shadowColor = "rgba(28,35,64,.35)"; ctx.shadowBlur = 22; ctx.shadowOffsetY = -4;
      ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x, H); ctx.lineTo(x, y); ctx.lineTo(tx, y); ctx.lineTo(tx + 14, y - 58); ctx.lineTo(tx + tw - 14, y - 58); ctx.lineTo(tx + tw, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, H); ctx.closePath(); ctx.fill();
      ctx.shadowColor = "transparent"; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
      ctx.fillStyle = hex(light ? ink : "#ffffff", 0.35); ctx.fillRect(x + 24, y + 26, w - 48, 2);
      ctx.fillStyle = light ? ink : "#fff"; ctx.letterSpacing = "0px"; ctx.textAlign = "center"; ctx.font = "700 44px Futura"; ctx.fillText(L[k], tx + tw / 2, y - 12); ctx.textAlign = "left";
    }
    caps(ctx, "Graham Richards", { x: X0, y: 116, w: X1 - X0, weight: 600, max: 22, family: "'Avenir Next'", color: ink, track: 0.2, lines: 1 });
    rule(ctx, X0, 142, X1 - X0, ink, 4);
    text(ctx, "Psychology", { x: X0, y: 256, w: X1 - X0, weight: 700, max: 112, family: "Futura", color: ink, lines: 1, track: -0.02 });
    text(ctx, "The Key Concepts", { x: X0, y: 330, w: X1 - X0, weight: 500, max: 56, family: "Futura", color: "#b4321d", lines: 1 });
    caps(ctx, "The full text, word for word", { x: X0, y: 392, w: X1 - X0, weight: 700, max: 18, family: "'Avenir Next'", color: ink, track: 0.1 });
    imprint(ctx, 164, 1150, "#ffffff");
  };

  // Baron & Branscombe: people as points, pulled into groups
  function baronCover(navy, amber, ink, sky, bg1, bg2, line) { return function (ctx, R) {
    fillBg(ctx, bg1, bg2, 420, 360);
    var hubs = [[250, 300], [560, 230], [470, 560], [180, 600]], nodes = [];
    for (var i = 0; i < 170; i++) {
      var h = hubs[Math.floor(R() * hubs.length)], spread = R() < 0.25 ? 300 : 105, a = R() * 7, r = Math.sqrt(R()) * spread;
      var x = h[0] + Math.cos(a) * r, y = h[1] + Math.sin(a) * r * 0.85;
      if (x > 40 && x < 780 && y > 40 && y < 740) nodes.push([x, y, R()]);
    }
    ctx.lineWidth = 1.2;
    nodes.forEach(function (n) {
      nodes.map(function (m) { return [m, Math.hypot(m[0] - n[0], m[1] - n[1])]; }).sort(function (a, b) { return a[1] - b[1]; })
        .slice(1, 4).forEach(function (e) { ctx.strokeStyle = hex(sky, Math.max(0.08, 0.42 - e[1] / 500)); ctx.beginPath(); ctx.moveTo(n[0], n[1]); ctx.lineTo(e[0][0], e[0][1]); ctx.stroke(); });
    });
    hubs.forEach(function (h) { glowDot(ctx, h[0], h[1], 150, amber, 0.22); });
    nodes.forEach(function (n) {
      var hot = n[2] > 0.82; ctx.fillStyle = hot ? amber : "#ffffff"; ctx.globalAlpha = hot ? 1 : 0.85;
      ctx.beginPath(); ctx.arc(n[0], n[1], hot ? 7 : 3 + n[2] * 3, 0, 7); ctx.fill();
    });
    ctx.globalAlpha = 1;
    ctx.fillStyle = amber; ctx.fillRect(0, 780, W, H - 780);
    var y = text(ctx, "Social Psychology", { x: X0, y: 900, w: X1 - X0 - 130, weight: 800, max: 86, family: "'Avenir Next'", color: ink, lines: 2, lh: 0.98, track: -0.03 });
    if (line) text(ctx, line, { x: X0, y: 1060, w: X1 - X0, weight: 500, max: 32, family: "'Avenir Next'", color: hex(ink, 0.85), lines: 1 });
    caps(ctx, "Robert A. Baron  ·  Nyla R. Branscombe", { x: X0, y: 1110, w: X1 - X0, weight: 600, max: 21, family: "'Avenir Next'", color: ink, lines: 1 });
    roundel(ctx, 664, 780, 62, "13th", navy, "#fff", "rgba(255,255,255,.35)");
    imprint(ctx, X0, 1158, hex(ink, 0.7));
  }; }
  B["baron-social-psychology"] = baronCover("#0f1f47", "#f6a623", "#13213f", "#9cc3ff", "#18306a", "#070f26");
  // the real book: the same crowd in green and rose
  B["baron-text"] = baronCover("#0b3b34", "#f59bb0", "#3b0f1e", "#9ff0dc", "#0f5a4e", "#041a17", "The full text, word for word");

  // Pinel & Barnes: the brain made of points of light (the same brain as the app icons)
  function pinelCover(blue, bg1, bg2, ink, line) { return function (ctx, R) {
    var cream = "#eaf2ff";
    fillBg(ctx, bg1, bg2, 400, 660);
    var cv = document.getElementById("brain");   // a 1600 px canvas in the page (brain.js sizes itself from the DOM)
    if (window.Brain && cv) {
      var Bn = window.Brain.create(cv); Bn.view(-0.12, 0.1); Bn.focus(null, 0); Bn.set({ cx: 0.5, cy: 0.5, scale: 0.5 }); Bn.draw();
      var S = cv.width, d = cv.getContext("2d").getImageData(0, 0, S, S).data, x0 = S, x1 = 0, y0 = S, y1 = 0;
      for (var yy = 0; yy < S; yy += 2) for (var xx = 0; xx < S; xx += 2) if (d[(yy * S + xx) * 4 + 3] > 12) {
        if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; }
      var bw = x1 - x0, bh = y1 - y0, dw = 640, dh = dw * bh / bw, dx = 400 - dw / 2, dy = 660 - dh / 2;
      function layer(col) { var c = document.createElement("canvas"); c.width = bw; c.height = bh; var t = c.getContext("2d");
        t.drawImage(cv, x0, y0, bw, bh, 0, 0, bw, bh); t.globalCompositeOperation = "source-in"; t.fillStyle = col; t.fillRect(0, 0, bw, bh); return c; }
      var tint = layer("rgb(" + blue.join(",") + ")"), hot = layer("#ffffff");
      ctx.save(); ctx.filter = "blur(16px)"; ctx.globalAlpha = 0.85; ctx.drawImage(tint, dx, dy, dw, dh); ctx.restore();
      ctx.drawImage(tint, dx, dy, dw, dh); ctx.globalAlpha = 0.4; ctx.drawImage(hot, dx, dy, dw, dh); ctx.globalAlpha = 1;
    }
    caps(ctx, "Pinel  &  Barnes", { x: X0, y: 116, w: 400, weight: 700, max: 26, family: "'Avenir Next'", color: "rgb(" + blue.join(",") + ")", track: 0.34 });
    text(ctx, "Biopsychology", { x: X0, y: 214, w: X1 - X0, weight: 800, max: 104, family: "'Avenir Next'", color: cream, lines: 1, track: -0.035 });
    if (line) text(ctx, line, { x: X0, y: 274, w: X1 - X0, weight: 500, max: 32, family: "'Avenir Next'", color: hex(cream, 0.78), lines: 1 });
    caps(ctx, "John P. J. Pinel  ·  Steven J. Barnes", { x: X0, y: 1118, w: 470, weight: 600, max: 21, min: 12, family: "'Avenir Next'", color: cream, lines: 1, track: 0.1 });
    imprint(ctx, X0, 1162, hex(cream, 0.5));
    roundel(ctx, 664, 1092, 60, "11th", "rgb(" + blue.join(",") + ")", ink);
  }; }
  B["pinel-biopsychology"] = pinelCover([92, 156, 255], "#0d2350", "#02050d", "#04112b");
  // the real book: the same brain in amber
  B["pinel-text"] = pinelCover([255, 176, 84], "#4a1f0a", "#0d0502", "#2b1204", "The full text, word for word");

  // Key Acts: the court's columns, in gold on oxblood
  B["key-acts-law"] = function (ctx, R) {
    var ox = "#5a0f1e", gold = "#d9b35f", cream = "#f6e9cf";
    fillBg(ctx, "#76182a", "#2a050d", 400, 760);
    ctx.strokeStyle = gold; ctx.fillStyle = gold; ctx.lineWidth = 4;
    var L = 150, Rr = 650, base = 1010, top = 640;
    ctx.beginPath(); ctx.moveTo(L - 40, top); ctx.lineTo(400, top - 150); ctx.lineTo(Rr + 40, top); ctx.closePath(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(L + 10, top - 18); ctx.lineTo(400, top - 128); ctx.lineTo(Rr - 10, top - 18); ctx.closePath(); ctx.lineWidth = 1.5; ctx.stroke();
    ctx.lineWidth = 4; ctx.strokeRect(L - 40, top, Rr - L + 80, 34);
    for (var c = 0; c < 5; c++) {
      var x = L + c * (Rr - L) / 4;
      ctx.strokeRect(x - 26, top + 34, 52, 16); ctx.strokeRect(x - 20, top + 50, 40, base - top - 84); ctx.strokeRect(x - 26, base - 34, 52, 16);
      ctx.lineWidth = 1.4; for (var f = -12; f <= 12; f += 8) { ctx.beginPath(); ctx.moveTo(x + f, top + 56); ctx.lineTo(x + f, base - 40); ctx.stroke(); } ctx.lineWidth = 4;
    }
    for (var s = 0; s < 3; s++) ctx.strokeRect(L - 60 - s * 20, base - 18 + s * 22, Rr - L + 120 + s * 40, 22);
    glowDot(ctx, 400, top - 70, 70, gold, 0.35);
    caps(ctx, "India", { x: X0, y: 116, w: 300, weight: 700, max: 26, family: "'Avenir Next'", color: gold, track: 0.4 });
    var y = text(ctx, "Mental Health Law & Ethics", { x: X0, y: 214, w: X1 - X0, weight: 700, max: 96, family: "Baskerville", color: cream, lines: 2, lh: 1 });
    text(ctx, "Rights, Acts and codes of conduct, from the official texts", { x: X0, y: y + 44, w: X1 - X0, weight: 400, max: 30, family: "Baskerville", style: "italic", color: hex(cream, 0.8), lines: 2, lh: 1.2 });
    rule(ctx, X0, 1100, X1 - X0, hex(gold, 0.6), 2);
    caps(ctx, "MHCA  ·  RPwD  ·  JJ  ·  POCSO  ·  RCI  ·  APA", { x: X0, y: 1146, w: X1 - X0, weight: 600, max: 20, family: "'Avenir Next'", color: gold, lines: 1 });
  };

  // Eysenck & Keane: the mind as a maze of paths
  function mazeCover(mint, bg, deep, panel, ink, sub, line) { return function (ctx, R) {
    fillBg(ctx, bg, deep, 400, 380);
    var cx = 400, cy = 390, rings = 11, step = 30;
    ctx.lineCap = "round"; ctx.strokeStyle = mint;
    for (var k = 1; k <= rings; k++) {
      var r = 26 + k * step, segs = 4 + k * 2, gapAt = Math.floor(R() * segs);
      ctx.lineWidth = 5; ctx.globalAlpha = 0.35 + 0.65 * (1 - k / rings * 0.7);
      for (var s = 0; s < segs; s++) {
        if (s === gapAt || R() < 0.12) continue;
        var a0 = s / segs * Math.PI * 2 + k * 0.3, a1 = (s + 1) / segs * Math.PI * 2 + k * 0.3 - 0.02;
        ctx.beginPath(); ctx.arc(cx, cy, r, a0, a1); ctx.stroke();
      }
      for (var w = 0; w < segs; w++) if (R() < 0.38) {
        var a = (w + 0.5) / segs * Math.PI * 2 + k * 0.3; ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); ctx.lineTo(cx + Math.cos(a) * (r + step), cy + Math.sin(a) * (r + step)); ctx.stroke();
      }
    }
    ctx.globalAlpha = 1; glowDot(ctx, cx, cy, 90, mint, 0.75); ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(cx, cy, 9, 0, 7); ctx.fill();
    ctx.fillStyle = panel; ctx.fillRect(0, 780, W, H - 780); rule(ctx, 0, 780, W, mint, 10);
    var y = text(ctx, "Cognitive Psychology", { x: X0, y: 890, w: X1 - X0 - 110, weight: 700, max: 80, family: "'Gill Sans'", color: ink, lines: 2, lh: 0.98 });
    text(ctx, "A Student's Handbook", { x: X0, y: y + 40, w: X1 - X0, weight: 400, max: 32, family: "'Gill Sans'", style: "italic", color: sub, lines: 1 });
    if (line) caps(ctx, line, { x: X0, y: y + 84, w: X1 - X0, weight: 700, max: 20, family: "'Avenir Next'", color: ink, track: 0.14, lines: 1 });
    caps(ctx, "Michael W. Eysenck  ·  Mark T. Keane", { x: X0, y: 1130, w: X1 - X0, weight: 600, max: 21, family: "'Avenir Next'", color: ink, lines: 1 });
    roundel(ctx, 664, 780, 62, "7th", ink, "#fff", hex(mint, 0.6));
    imprint(ctx, X0, 1170, hex(ink, 0.6));
  }; }
  B["cognitive-eysenck-keane"] = mazeCover("#86ecc0", "#0f4a39", "#062a20", "#e9f3ee", "#08352a", "#3c6b5d");
  // the real book: the same maze in amber on plum
  B["eysenck-text"] = mazeCover("#ffb35c", "#4a1f4d", "#1e0a24", "#f7ecdf", "#35143a", "#7a5276", "The full text, word for word");

  // A.K. Singh: graph paper, a normal curve and a measuring rule
  function singhCover(sand, ink, terra, gridc, line) { return function (ctx, R) {
    ctx.fillStyle = sand; ctx.fillRect(0, 0, W, H);
    for (var gx = 40; gx < W; gx += 20) { ctx.fillStyle = hex(gridc, gx % 100 === 0 ? 0.9 : 0.4); ctx.fillRect(gx, 480, 1, 560); }
    for (var gy = 480; gy <= 1040; gy += 20) { ctx.fillStyle = hex(gridc, gy % 100 === 80 ? 0.9 : 0.4); ctx.fillRect(40, gy, W - 80, 1); }
    var mu = 410, sd = 105, base = 960, peak = 380, f = function (x) { return base - peak * Math.exp(-Math.pow((x - mu) / sd, 2) / 2); };
    ctx.fillStyle = hex(terra, 0.28); ctx.beginPath(); ctx.moveTo(mu - sd, base);
    for (var x = mu - sd; x <= mu + sd; x += 2) ctx.lineTo(x, f(x)); ctx.lineTo(mu + sd, base); ctx.fill();
    ctx.strokeStyle = ink; ctx.lineWidth = 6; ctx.beginPath(); for (x = 70; x <= 750; x += 2) ctx[x === 70 ? "moveTo" : "lineTo"](x, f(x)); ctx.stroke();
    ctx.lineWidth = 2; [-2, -1, 0, 1, 2].forEach(function (z) { ctx.setLineDash(z ? [8, 8] : []); ctx.beginPath(); ctx.moveTo(mu + z * sd, base); ctx.lineTo(mu + z * sd, f(mu + z * sd)); ctx.stroke(); });
    ctx.setLineDash([]);
    ctx.fillStyle = ink; ctx.fillRect(70, base, 680, 5);
    for (var t = 0; t <= 68; t++) ctx.fillRect(70 + t * 10, base + 5, 2, t % 10 === 0 ? 28 : t % 5 === 0 ? 18 : 10);
    for (var i = 0; i < 26; i++) { var px = 120 + R() * 560, py = 560 + R() * 120; ctx.beginPath(); ctx.arc(px, py - (px - 120) * 0.12, 5, 0, 7); ctx.fillStyle = hex(terra, 0.85); ctx.fill(); }
    ctx.strokeStyle = terra; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(110, 690); ctx.lineTo(700, 600); ctx.stroke();
    var y = text(ctx, "Tests, Measurements and Research Methods", { x: X0, y: 150, w: X1 - X0, weight: 700, max: 66, family: "Baskerville", color: ink, lines: 3, lh: 1.02 });
    text(ctx, line, { x: X0, y: y + 40, w: X1 - X0, weight: 400, max: 34, family: "Baskerville", style: "italic", color: hex(ink, 0.75), lines: 1 });
    ctx.fillStyle = terra; ctx.fillRect(0, 1070, W, 130);
    caps(ctx, "Arun Kumar Singh", { x: X0, y: 1132, w: 440, weight: 700, max: 24, family: "'Avenir Next'", color: "#fff", track: 0.22, lines: 1 });
    imprint(ctx, X1, 1132, "rgba(255,255,255,.75)", "right");
  }; }
  B["singh-research-methods"] = singhCover("#ecdfc2", "#2a1b0b", "#c4552b", "#cdb88e", "in Behavioural Sciences");
  // the real book: the same graph paper in blue
  B["singh-text"] = singhCover("#d5e2ee", "#0d2036", "#2a62a3", "#9db6cf", "The full book, every page as printed");

  // Sharf: two people, two circles, and the space where they meet
  function sharfCover(bg1, bg2, green, cream, peach, line, ed) { return function (ctx, R) {
    fillBg(ctx, bg1, bg2, 400, 700);
    var a = [300, 720], b = [500, 720], r = 220;
    [[a, cream], [b, peach]].forEach(function (c) {
      for (var k = 0; k < 9; k++) { ctx.strokeStyle = hex(c[1], 0.12 + 0.09 * (8 - k) / 8); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(c[0][0], c[0][1], r + k * 26, 0, 7); ctx.stroke(); }
    });
    ctx.save(); ctx.beginPath(); ctx.arc(a[0], a[1], r, 0, 7); ctx.clip();
    var lg = ctx.createRadialGradient(400, 720, 10, 400, 720, 200); lg.addColorStop(0, "#fff4df"); lg.addColorStop(1, peach);
    ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(b[0], b[1], r, 0, 7); ctx.fill(); ctx.restore();
    ctx.lineWidth = 5; ctx.strokeStyle = cream; ctx.beginPath(); ctx.arc(a[0], a[1], r, 0, 7); ctx.stroke();
    ctx.strokeStyle = peach; ctx.beginPath(); ctx.arc(b[0], b[1], r, 0, 7); ctx.stroke();
    var y = text(ctx, "Theories of Psychotherapy & Counseling", { x: X0, y: 140, w: X1 - X0, weight: 700, max: 72, family: "Optima", color: cream, lines: 3, lh: 1.02 });
    text(ctx, line, { x: X0, y: y + 42, w: X1 - X0, weight: 400, max: 32, family: "Optima", style: "italic", color: hex(cream, 0.78), lines: 1 });
    caps(ctx, "Richard S. Sharf", { x: X0, y: 1118, w: 400, weight: 600, max: 24, family: "'Avenir Next'", color: cream, track: 0.24, lines: 1 });
    imprint(ctx, X0, 1160, hex(cream, 0.5));
    roundel(ctx, 664, 1092, 60, ed, peach, green);
  }; }
  B["counselling-sharf"] = sharfCover("#1d5c41", "#07190f", "#123f2c", "#f7ecd8", "#ffb27a", "Concepts and Cases", "6th");
  // the real book: the same two circles on plum
  B["sharf-text"] = sharfCover("#5a2350", "#170713", "#3d1536", "#f7ecd8", "#7fd6c2", "The full text, word for word", "5th");

  // WHO Prevention of Mental Disorders: a crowd of dots inside three rings, universal (everyone), selective (a group
  // at risk) and indicated (the few with early signs), the report's own way of sorting prevention
  B["who-prevention"] = function (ctx, R) {
    var deep = "#06283d", sea = "#0e6b73", mint = "#5eead4", sand = "#ffd59e", coral = "#ff8a6b";
    fillBg(ctx, "#0f4c5c", "#031722", 420, 700);
    var cx = 470, cy = 720, rings = [[300, mint, "UNIVERSAL"], [190, sand, "SELECTIVE"], [92, coral, "INDICATED"]];
    rings.forEach(function (g, i) {
      ctx.fillStyle = hex(g[1], 0.07 + i * 0.05); ctx.beginPath(); ctx.arc(cx, cy, g[0], 0, 7); ctx.fill();
      ctx.strokeStyle = hex(g[1], 0.85); ctx.lineWidth = 4; ctx.setLineDash(i === 0 ? [] : [14, 10]);
      ctx.beginPath(); ctx.arc(cx, cy, g[0], 0, 7); ctx.stroke();
    });
    ctx.setLineDash([]);
    for (var k = 0; k < 420; k++) { // the population: denser at the core
      var a = R() * 6.283, d = Math.sqrt(R()) * 330, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
      if (y < 470 || y > 1050 || x < 40 || x > 790) continue;
      var c = d < 92 ? coral : d < 190 ? sand : d < 300 ? mint : "#cfe8ea";
      ctx.fillStyle = hex(c, d < 300 ? 0.95 : 0.4); ctx.beginPath(); ctx.arc(x, y, d < 92 ? 6 : 4.5, 0, 7); ctx.fill();
    }
    glowDot(ctx, cx, cy, 70, coral, 0.3);
    rings.forEach(function (g, i) { // each label on a dark pill sitting on its ring's top edge
      var ly = cy - g[0];
      ctx.fillStyle = hex(deep, 0.92); ctx.beginPath(); ctx.roundRect(cx - 82, ly - 19, 164, 38, 19); ctx.fill();
      ctx.strokeStyle = hex(g[1], 0.9); ctx.lineWidth = 2; ctx.stroke();
      caps(ctx, g[2], { x: cx - 82, y: ly + 7, w: 164, weight: 700, max: 17, family: "'Avenir Next'", color: g[1], track: 0.24, lines: 1, align: "center" });
    });
    caps(ctx, "World Health Organization", { x: X0, y: 140, w: X1 - X0, weight: 700, max: 26, family: "'Avenir Next'", color: mint, track: 0.22, lines: 1 });
    var y = text(ctx, "Prevention of Mental Disorders", { x: X0, y: 214, w: X1 - X0, weight: 700, max: 70, family: "Optima", color: "#fff", lines: 2, lh: 1.02 });
    text(ctx, "Effective Interventions and Policy Options", { x: X0, y: y + 30, w: X1 - X0, weight: 400, max: 30, family: "Optima", style: "italic", color: hex("#ffffff", 0.82), lines: 2 });
    caps(ctx, "Summary Report  ·  Geneva", { x: X0, y: 1118, w: 440, weight: 600, max: 21, family: "'Avenir Next'", color: hex(sand, 0.9), track: 0.22, lines: 1 });
    imprint(ctx, X0, 1160, hex("#ffffff", 0.5));
    ctx.save(); ctx.shadowColor = "rgba(0,0,0,.35)"; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6; // year badge (roundel() takes ordinals only)
    ctx.fillStyle = mint; ctx.beginPath(); ctx.arc(664, 1092, 60, 0, 7); ctx.fill(); ctx.restore();
    ctx.fillStyle = deep; ctx.textAlign = "center"; setFont(ctx, 800, 34, "'Avenir Next'"); ctx.fillText("2004", 664, 1104); ctx.textAlign = "left";
  };

  // Mental Health in India: 100 people, about 14 of them lit (the NMHS lifetime figure, 13.7%)
  B["india-mental-health"] = function (ctx, R) {
    var ink = "#1c1030", saffron = "#ffb05c", cream = "#fff1dc", green = "#7fd6a4";
    fillBg(ctx, "#3b2263", "#120820", 420, 760);
    var lit = {}, n = 0; while (n < 14) { var q = Math.floor(R() * 100); if (!lit[q]) { lit[q] = 1; n++; } }
    for (var i = 0; i < 100; i++) {
      var x = 112 + (i % 10) * 64, y = 500 + Math.floor(i / 10) * 54, on = lit[i];
      if (on) glowDot(ctx, x, y + 6, 34, saffron, 0.4);
      ctx.fillStyle = on ? saffron : hex(cream, 0.26);
      ctx.beginPath(); ctx.arc(x, y - 8, 8.5, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.roundRect(x - 13, y + 4, 26, 24, [13, 13, 4, 4]); ctx.fill();
    }
    caps(ctx, "India", { x: X0, y: 124, w: 300, weight: 700, max: 26, family: "'Avenir Next'", color: green, track: 0.4, lines: 1 });
    var y0 = text(ctx, "Mental Health in India", { x: X0, y: 214, w: X1 - X0, weight: 700, max: 92, family: "Optima", color: cream, lines: 2, lh: 1 });
    text(ctx, "Epidemiology, Policy and Programmes", { x: X0, y: y0 + 40, w: X1 - X0, weight: 400, max: 32, family: "Optima", style: "italic", color: hex(cream, 0.82), lines: 1 });
    rule(ctx, X0, 1092, X1 - X0, hex(saffron, 0.6), 2);
    caps(ctx, "NMHS  \u00b7  NMHP  \u00b7  DMHP  \u00b7  Tele MANAS", { x: X0, y: 1140, w: X1 - X0, weight: 600, max: 21, family: "'Avenir Next'", color: saffron, lines: 1 });
  };

  // Barlow & Durand: steady waves that come apart, the normal-to-abnormal continuum
  function barlowCover(bg1, bg2, teal, pink, panel, line) { return function (ctx, R) {
    fillBg(ctx, bg1, bg2, 500, 360);
    var g = ctx.createLinearGradient(60, 0, 760, 0); g.addColorStop(0, teal); g.addColorStop(0.55, "#a77bff"); g.addColorStop(1, pink);
    ctx.strokeStyle = g; ctx.lineWidth = 2.4;
    for (var k = 0; k < 30; k++) {
      var yb = 90 + k * 22, ph = R() * 6;
      ctx.globalAlpha = 0.45 + 0.55 * Math.sin(k / 29 * Math.PI);
      ctx.beginPath();
      for (var x = 60; x <= 760; x += 3) {
        var t = (x - 60) / 700, env = Math.pow(t, 2.2) * 34 * Math.sin(k / 29 * Math.PI + 0.3),
          y = yb + Math.sin(x * 0.045 + ph) * 7 * (1 - t * 0.5) + (Math.sin(x * 0.19 + k) + Math.sin(x * 0.083 + ph * 2)) * env;
        ctx[x === 60 ? "moveTo" : "lineTo"](x, y);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = panel; ctx.fillRect(0, 790, W, H - 790);
    var y = text(ctx, "Abnormal Psychology", { x: X0, y: 896, w: X1 - X0, weight: 800, max: 80, family: "'Avenir Next'", color: "#fff", lines: 2, lh: 0.98, track: -0.03 });
    text(ctx, line, { x: X0, y: y + 38, w: X1 - X0, weight: 500, max: 32, family: "'Avenir Next'", color: "rgba(255,255,255,.8)", lines: 1 });
    caps(ctx, "David H. Barlow  ·  V. Mark Durand", { x: X0, y: 1126, w: X1 - X0, weight: 600, max: 21, family: "'Avenir Next'", color: "#fff", lines: 1 });
    imprint(ctx, X0, 1168, "rgba(255,255,255,.6)");
  }; }
  B["barlow-durand-abnormal"] = barlowCover("#2c1150", "#0c0418", "#4fd8c8", "#ff4f9e", "#c2185b", "An Integrative Approach");
  // the real book: the same waves on blue
  B["barlow-text"] = barlowCover("#0f2f6b", "#040b1c", "#ffd27a", "#ff6b5b", "#1d4ed8", "The full text, word for word");

  // DSM-5-TR exam cut: 81 disorders as a 9 x 9 grid, coloured by family
  function dsmCover(top, deep, sub, line) { return function (ctx, R) {
    var hues = ["#ff6b5b", "#ff9f43", "#ffd24d", "#8be36b", "#3fd6b4", "#4cb8ff", "#7d8cff", "#c07bff", "#ff6fb5"];
    fillBg(ctx, top, deep, 400, 640);
    var s = 62, gap = 10, x0 = 400 - (9 * s + 8 * gap) / 2, y0 = 360;
    for (var r = 0; r < 9; r++) for (var c = 0; c < 9; c++) {
      var lit = R() < 0.2, x = x0 + c * (s + gap), y = y0 + r * (s + gap);
      if (lit) glowDot(ctx, x + s / 2, y + s / 2, 70, hues[r], 0.35);
      ctx.fillStyle = hex(hues[r], lit ? 1 : 0.22 + R() * 0.3);
      ctx.beginPath(); ctx.roundRect(x, y, s, s, 12); ctx.fill();
    }
    text(ctx, "DSM-5-TR", { x: X0, y: 196, w: X1 - X0, weight: 800, max: 120, family: "'Avenir Next'", color: "#fff", lines: 1, track: -0.03 });
    caps(ctx, sub, { x: X0, y: 262, w: X1 - X0, weight: 700, max: 30, family: "'Avenir Next'", color: "#ff7b47", track: 0.3, lines: 1 });
    text(ctx, line, { x: X0, y: 1080, w: X1 - X0, weight: 500, max: 30, family: "'Avenir Next'", color: "rgba(255,255,255,.8)", lines: 1 });
    imprint(ctx, X0, 1150, "rgba(255,255,255,.5)");
  }; }
  B["dsm5tr-exam-cut"] = dsmCover("#1d2230", "#08090d", "The Exam Cut", "81 disorders, the parts that get asked");
  // the real DSM-5-TR text: the same lights on dark red
  B["dsm5tr-text"] = dsmCover("#6b1a22", "#14060a", "The full text", "Word for word, all 1,050 pages");

  // ICD-11 CDDR: the classification as a tree, one chapter branching into its groupings and codes
  B["icd11-cddr"] = function (ctx, R) {
    var teal = "#5eead4", mint = "#ccfbf1", gold = "#fbbf24";
    fillBg(ctx, "#0f4c4a", "#03191a", 400, 640);
    var root = [400, 430], mids = [], leaves = [], codes = ["6A", "6B", "6C", "6D", "6E"];
    for (var i = 0; i < 5; i++) mids.push([120 + i * 140, 610]);
    for (var j = 0; j < 15; j++) leaves.push([82 + j * 45.5, 800 + (j % 2) * 46]);
    ctx.strokeStyle = hex(teal, 0.55); ctx.lineWidth = 3;
    mids.forEach(function (m) { ctx.beginPath(); ctx.moveTo(root[0], root[1]); ctx.bezierCurveTo(root[0], 530, m[0], 520, m[0], m[1]); ctx.stroke(); });
    leaves.forEach(function (l, k) {
      var m = mids[Math.min(4, Math.floor(k / 3))];
      ctx.strokeStyle = hex(teal, 0.25 + R() * 0.3); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(m[0], m[1]); ctx.bezierCurveTo(m[0], 700, l[0], 700, l[0], l[1]); ctx.stroke();
    });
    leaves.forEach(function (l) { var lit = R() < 0.35; if (lit) glowDot(ctx, l[0], l[1], 40, gold, 0.35);
      ctx.fillStyle = lit ? gold : hex(mint, 0.45 + R() * 0.3); ctx.beginPath(); ctx.arc(l[0], l[1], lit ? 11 : 8, 0, 7); ctx.fill(); });
    glowDot(ctx, root[0], root[1], 110, teal, 0.35);
    ctx.fillStyle = mint; ctx.beginPath(); ctx.arc(root[0], root[1], 26, 0, 7); ctx.fill();
    mids.forEach(function (m, k) {
      ctx.fillStyle = "#082b2a"; ctx.strokeStyle = teal; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(m[0] - 50, m[1] - 30, 100, 60, 14); ctx.fill(); ctx.stroke();
      ctx.fillStyle = mint; ctx.textAlign = "center"; setFont(ctx, 700, 32, "'Avenir Next'"); ctx.letterSpacing = "0px"; ctx.fillText(codes[k], m[0], m[1] + 11);
    });
    text(ctx, "ICD-11", { x: X0, y: 196, w: X1 - X0, weight: 800, max: 132, family: "'Avenir Next'", color: "#fff", lines: 1, track: -0.02 });
    text(ctx, "Clinical Descriptions and Diagnostic Requirements", { x: X0, y: 262, w: X1 - X0, weight: 500, max: 34, family: "'Avenir Next'", color: mint, lines: 2, lh: 1.12 });
    caps(ctx, "Mental, behavioural and neurodevelopmental disorders", { x: X0, y: 1020, w: X1 - X0, weight: 600, max: 20, family: "'Avenir Next'", color: hex(mint, 0.85), lines: 2 });
    caps(ctx, "World Health Organization  ·  2024", { x: X0, y: 1112, w: X1 - X0, weight: 600, max: 20, family: "'Avenir Next'", color: teal, lines: 1 });
    imprint(ctx, X0, 1160, hex(mint, 0.55));
  };

  // the real CDDR text: the same tree as the notes book, in WHO blue
  B["icd11-cddr-text"] = function (ctx, R) {
    var teal = "#7cc8ff", mint = "#e0f2ff", gold = "#fbbf24";
    fillBg(ctx, "#0b4f80", "#03121f", 400, 640);
    var root = [400, 430], mids = [], leaves = [], codes = ["6A", "6B", "6C", "6D", "6E"];
    for (var i = 0; i < 5; i++) mids.push([120 + i * 140, 610]);
    for (var j = 0; j < 15; j++) leaves.push([82 + j * 45.5, 800 + (j % 2) * 46]);
    ctx.strokeStyle = hex(teal, 0.55); ctx.lineWidth = 3;
    mids.forEach(function (m) { ctx.beginPath(); ctx.moveTo(root[0], root[1]); ctx.bezierCurveTo(root[0], 530, m[0], 520, m[0], m[1]); ctx.stroke(); });
    leaves.forEach(function (l, k) {
      var m = mids[Math.min(4, Math.floor(k / 3))];
      ctx.strokeStyle = hex(teal, 0.25 + R() * 0.3); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(m[0], m[1]); ctx.bezierCurveTo(m[0], 700, l[0], 700, l[0], l[1]); ctx.stroke();
    });
    leaves.forEach(function (l) { var lit = R() < 0.35; if (lit) glowDot(ctx, l[0], l[1], 40, gold, 0.35);
      ctx.fillStyle = lit ? gold : hex(mint, 0.45 + R() * 0.3); ctx.beginPath(); ctx.arc(l[0], l[1], lit ? 11 : 8, 0, 7); ctx.fill(); });
    glowDot(ctx, root[0], root[1], 110, teal, 0.35);
    ctx.fillStyle = mint; ctx.beginPath(); ctx.arc(root[0], root[1], 26, 0, 7); ctx.fill();
    mids.forEach(function (m, k) {
      ctx.fillStyle = "#06243b"; ctx.strokeStyle = teal; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(m[0] - 50, m[1] - 30, 100, 60, 14); ctx.fill(); ctx.stroke();
      ctx.fillStyle = mint; ctx.textAlign = "center"; setFont(ctx, 700, 32, "'Avenir Next'"); ctx.letterSpacing = "0px"; ctx.fillText(codes[k], m[0], m[1] + 11);
    });
    text(ctx, "ICD-11", { x: X0, y: 196, w: X1 - X0, weight: 800, max: 132, family: "'Avenir Next'", color: "#fff", lines: 1, track: -0.02 });
    text(ctx, "Clinical Descriptions and Diagnostic Requirements", { x: X0, y: 262, w: X1 - X0, weight: 500, max: 34, family: "'Avenir Next'", color: mint, lines: 2, lh: 1.12 });
    caps(ctx, "The full text, word for word", { x: X0, y: 1020, w: X1 - X0, weight: 600, max: 20, family: "'Avenir Next'", color: hex(mint, 0.85), lines: 2 });
    caps(ctx, "World Health Organization  ·  2024", { x: X0, y: 1112, w: X1 - X0, weight: 600, max: 20, family: "'Avenir Next'", color: teal, lines: 1 });
    imprint(ctx, X0, 1160, hex(mint, 0.55));
  };

  // Kaplan & Sadock's Pocket Handbook: a fan of ward-round index cards (history, MSE, diagnosis, treatment) under a pulse line
  function ksphCover(top, deep, red, full) { return function (ctx, R) {
    var navy = "#0b1d3a", ivory = "#f6efe2", sky = "#7cc4ff";
    fillBg(ctx, top, deep, 400, 640);
    var tabs = ["History", "MSE", "Diagnosis", "Treatment"], cols = ["#7cc4ff", "#ffd166", "#ff8fa3", "#7be0b0"];
    for (var i = 0; i < 4; i++) {
      ctx.save(); ctx.translate(400, 980); ctx.rotate(-0.36 + i * 0.24);
      ctx.shadowColor = "rgba(0,0,0,.45)"; ctx.shadowBlur = 24; ctx.shadowOffsetY = 10;
      ctx.fillStyle = ivory; ctx.beginPath(); ctx.roundRect(-150, -440, 300, 400, 16); ctx.fill();
      ctx.shadowColor = "transparent";
      ctx.fillStyle = cols[i]; ctx.beginPath(); ctx.roundRect(-146, -478, 124, 46, [12, 12, 0, 0]); ctx.fill();
      ctx.fillStyle = navy; ctx.textAlign = "center"; setFont(ctx, 700, 17, "'Avenir Next'"); ctx.letterSpacing = "0px";
      ctx.fillText(tabs[i], -84, -448);
      ctx.strokeStyle = "rgba(11,29,58,.16)"; ctx.lineWidth = 2;
      for (var l = 0; l < 9; l++) { ctx.beginPath(); ctx.moveTo(-122, -380 + l * 36); ctx.lineTo(122 - R() * 70, -380 + l * 36); ctx.stroke(); }
      ctx.restore();
    }
    // the pulse line across the cards
    var y0 = 456; ctx.strokeStyle = red; ctx.lineWidth = 6; ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(60, y0);
    [[250, y0], [285, y0 - 26], [310, y0 + 18], [345, y0 - 76], [380, y0 + 70], [410, y0], [560, y0], [585, y0 - 30], [610, y0], [740, y0]]
      .forEach(function (p) { ctx.lineTo(p[0], p[1]); });
    glowDot(ctx, 345, y0 - 76, 60, red, 0.35); ctx.stroke();
    caps(ctx, "Kaplan & Sadock's", { x: X0, y: 150, w: X1 - X0, weight: 700, max: 30, family: "'Avenir Next'", color: sky, track: 0.24, lines: 1 });
    text(ctx, "Pocket Handbook of Clinical Psychiatry", { x: X0, y: 214, w: X1 - X0, weight: 800, max: 68, family: "'Avenir Next'", color: "#fff", lines: 3, lh: 1.04, track: -0.01 });
    caps(ctx, "6th edition  ·  Sadock, Ahmad, Sadock", { x: X0, y: 1092, w: X1 - X0, weight: 600, max: 20, family: "'Avenir Next'", color: hex(ivory, 0.85), lines: 1 });
    imprint(ctx, X0, 1150, hex(ivory, 0.55));
    if (full) caps(ctx, "The full text, word for word", { x: X0, y: 1046, w: X1 - X0, weight: 700, max: 20, family: "'Avenir Next'", color: "#ffd27a", track: 0.14 });
  }; }
  B["kaplan-sadock-pocket"] = ksphCover("#163a6b", "#050c1a", "#e5484d");
  // the real Pocket Handbook text: the same cards in a brighter blue
  B["ksph-text"] = ksphCover("#1b5fa8", "#050f24", "#ffd27a", true);

  // Statistics: a histogram under its curve
  B["statistics-research"] = function (ctx, R) {
    var slate = "#1e2b47", cream = "#f2ead9", orange = "#ff8a4c";
    fillBg(ctx, "#2a3c63", "#0b1222", 400, 700);
    var mu = 400, sd = 120, base = 1000, pk = 430, f = function (x) { return base - pk * Math.exp(-Math.pow((x - mu) / sd, 2) / 2); };
    for (var b = 0; b < 15; b++) {
      var x = 85 + b * 42, h = (base - f(x + 21)) * (0.82 + R() * 0.3);
      ctx.fillStyle = hex(cream, 0.18 + 0.5 * h / pk); ctx.fillRect(x + 3, base - h, 36, h);
    }
    ctx.strokeStyle = orange; ctx.lineWidth = 6; ctx.beginPath();
    for (x = 70; x <= 730; x += 2) ctx[x === 70 ? "moveTo" : "lineTo"](x, f(x)); ctx.stroke();
    ctx.fillStyle = cream; ctx.fillRect(70, base, 660, 4);
    var y = text(ctx, "Statistics and Research Methods", { x: X0, y: 160, w: X1 - X0, weight: 700, max: 84, family: "Futura", color: cream, lines: 3, lh: 1 });
    caps(ctx, "27 sections, worked examples", { x: X0, y: y + 46, w: X1 - X0, weight: 600, max: 22, family: "'Avenir Next'", color: orange, lines: 1 });
    imprint(ctx, X0, 1120, hex(cream, 0.55));
  };

  // Amity entrance: on target
  B["amity"] = function (ctx, R) {
    var gold = "#f3c35b", cream = "#fbf0d6";
    fillBg(ctx, "#8a5410", "#2a1603", 420, 720);
    var cx = 420, cy = 730;
    for (var k = 8; k >= 1; k--) { ctx.fillStyle = k % 2 ? hex(gold, 0.18 + k * 0.02) : "rgba(0,0,0,.18)"; ctx.beginPath(); ctx.arc(cx, cy, k * 40, 0, 7); ctx.fill(); }
    ctx.strokeStyle = hex(cream, 0.7); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx - 360, cy); ctx.lineTo(cx + 360, cy); ctx.moveTo(cx, cy - 360); ctx.lineTo(cx, cy + 360); ctx.stroke();
    for (var t = 0; t < 72; t++) { var a = t / 72 * Math.PI * 2, l = t % 6 ? 10 : 24; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * 340, cy + Math.sin(a) * 340); ctx.lineTo(cx + Math.cos(a) * (340 - l), cy + Math.sin(a) * (340 - l)); ctx.stroke(); }
    glowDot(ctx, cx, cy, 60, "#ffffff", 0.9);
    var y = text(ctx, "Amity Entrance", { x: X0, y: 200, w: X1 - X0, weight: 700, max: 96, family: "Baskerville", color: cream, lines: 2, lh: 1 });
    caps(ctx, "Master syllabus  ·  RCI / NIMHANS pattern", { x: X0, y: y + 50, w: X1 - X0, weight: 600, max: 21, family: "'Avenir Next'", color: gold, lines: 1 });
    imprint(ctx, X0, 1150, hex(cream, 0.6));
  };

  // RML CET-166: the clinic's traces
  B["rml-study-material"] = function (ctx, R) {
    var red = "#4a0e14", rose = "#ff9aa2", cream = "#f8ece6", panel = "#f3e6df", ink = "#3a0b10";
    fillBg(ctx, "#6b1520", "#1c0508", 400, 380);
    for (var c = 0; c < 11; c++) {
      var yb = 90 + c * 62, fr = 0.03 + R() * 0.12, ph = R() * 6, spike = R() < 0.35;
      ctx.strokeStyle = hex(c % 3 ? rose : cream, 0.75); ctx.lineWidth = 2; ctx.beginPath();
      for (var x = 60; x <= 760; x += 2) {
        var y = yb + Math.sin(x * fr + ph) * 10 + Math.sin(x * fr * 3.1 + ph) * 5 + (R() - 0.5) * 4;
        if (spike && Math.abs(x - 300 - c * 30) < 10) y -= (10 - Math.abs(x - 300 - c * 30)) * 4;
        ctx[x === 60 ? "moveTo" : "lineTo"](x, y);
      }
      ctx.stroke();
    }
    ctx.fillStyle = panel; ctx.fillRect(0, 790, W, H - 790); rule(ctx, 0, 790, W, rose, 10);
    var yy = text(ctx, "RML Clinical Psychology", { x: X0, y: 896, w: X1 - X0, weight: 700, max: 76, family: "'Gill Sans'", color: ink, lines: 2, lh: 0.98 });
    caps(ctx, "CET-166  ·  study material", { x: X0, y: yy + 46, w: X1 - X0, weight: 600, max: 22, family: "'Avenir Next'", color: "#a3293a", lines: 1 });
    imprint(ctx, X0, 1160, hex(ink, 0.6));
  };

  // SGT entrance: the climb
  B["sgt-study-material"] = function (ctx, R) {
    var cream = "#efeaff", ink = "#1b1745";
    fillBg(ctx, "#3a2f8f", "#0e0b2a", 560, 260);
    glowDot(ctx, 560, 250, 160, "#ffc46b", 0.65); ctx.fillStyle = "#ffd28a"; ctx.beginPath(); ctx.arc(560, 250, 48, 0, 7); ctx.fill();
    ["#5b4fd1", "#4337a8", "#2f2680", "#1f185c"].forEach(function (col, i) {
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, 790);
      for (var x = 0; x <= W; x += 20) ctx.lineTo(x, 380 + i * 90 + Math.sin(x * 0.011 + i * 2) * 60 + Math.sin(x * 0.031 + i) * 22 - (i === 0 ? Math.max(0, 140 - Math.abs(x - 470) * 0.8) : 0));
      ctx.lineTo(W, 790); ctx.closePath(); ctx.fill();
    });
    ctx.fillStyle = "#f1edff"; ctx.fillRect(0, 790, W, H - 790); rule(ctx, 0, 790, W, "#ffc46b", 10);
    var yy = text(ctx, "SGT M.A. Clinical Psychology", { x: X0, y: 896, w: X1 - X0, weight: 700, max: 74, family: "Futura", color: ink, lines: 2, lh: 1 });
    caps(ctx, "Entrance  ·  study material", { x: X0, y: yy + 46, w: X1 - X0, weight: 600, max: 22, family: "'Avenir Next'", color: "#5b4fd1", lines: 1 });
    imprint(ctx, X0, 1160, hex(ink, 0.6));
  };

  // The Final Exam Textbook: nine subjects, nine marks
  B["final-textbook"] = function (ctx, R) {
    var orange = "#ff7b47", cream = "#f5efe6";
    fillBg(ctx, "#241a14", "#050403", 400, 700);
    var s = 170, gap = 22, x0 = 400 - (3 * s + 2 * gap) / 2, y0 = 440;
    for (var i = 0; i < 9; i++) {
      var x = x0 + (i % 3) * (s + gap), y = y0 + Math.floor(i / 3) * (s + gap), cx = x + s / 2, cy = y + s / 2, hot = i === 4;
      ctx.fillStyle = hot ? orange : "rgba(255,255,255,.06)"; ctx.beginPath(); ctx.roundRect(x, y, s, s, 22); ctx.fill();
      ctx.strokeStyle = hot ? "#1a0d05" : hex(i % 2 ? orange : cream, 0.85); ctx.fillStyle = ctx.strokeStyle; ctx.lineWidth = 6; ctx.lineCap = "round"; ctx.beginPath();
      if (i === 0) ctx.arc(cx, cy, 44, 0, 7);
      else if (i === 1) { ctx.moveTo(cx - 48, cy + 40); ctx.lineTo(cx, cy - 44); ctx.lineTo(cx + 48, cy + 40); ctx.closePath(); }
      else if (i === 2) for (var x2 = -54; x2 <= 54; x2 += 3) ctx[x2 === -54 ? "moveTo" : "lineTo"](cx + x2, cy + Math.sin(x2 * 0.12) * 24);
      else if (i === 3) [-36, -12, 12, 36].forEach(function (b, j) { ctx.moveTo(cx + b, cy + 44); ctx.lineTo(cx + b, cy + 44 - [30, 70, 88, 50][j]); });
      else if (i === 4) { for (var a = 0; a < 6; a += 0.05) ctx[a ? "lineTo" : "moveTo"](cx + Math.cos(a * 2.2) * a * 8, cy + Math.sin(a * 2.2) * a * 8); }
      else if (i === 5) { ctx.ellipse(cx, cy, 56, 30, 0, 0, 7); ctx.moveTo(cx + 16, cy); ctx.arc(cx, cy, 16, 0, 7); }
      else if (i === 6) { ctx.moveTo(cx - 50, cy - 20); ctx.lineTo(cx + 50, cy - 20); ctx.moveTo(cx, cy - 44); ctx.lineTo(cx, cy + 44); ctx.moveTo(cx - 34, cy + 44); ctx.lineTo(cx + 34, cy + 44); ctx.moveTo(cx - 50, cy - 20); ctx.lineTo(cx - 62, cy + 16); ctx.lineTo(cx - 38, cy + 16); ctx.closePath(); ctx.moveTo(cx + 50, cy - 20); ctx.lineTo(cx + 38, cy + 16); ctx.lineTo(cx + 62, cy + 16); ctx.closePath(); }
      else if (i === 7) { for (var d = 0; d < 9; d++) { ctx.moveTo(cx + ((d % 3) - 1) * 34 + 6, cy + (Math.floor(d / 3) - 1) * 34); ctx.arc(cx + ((d % 3) - 1) * 34, cy + (Math.floor(d / 3) - 1) * 34, 6, 0, 7); } }
      else { ctx.moveTo(cx - 44, cy + 30); ctx.lineTo(cx - 14, cy - 4); ctx.lineTo(cx + 10, cy + 16); ctx.lineTo(cx + 46, cy - 34); }
      ctx.stroke();
    }
    caps(ctx, "Short edition", { x: X0, y: 116, w: 400, weight: 700, max: 24, family: "'Avenir Next'", color: orange, track: 0.32, lines: 1 });
    var y = text(ctx, "The Final Exam Textbook", { x: X0, y: 206, w: X1 - X0, weight: 800, max: 88, family: "'Avenir Next'", color: cream, lines: 2, lh: 0.98, track: -0.03 });
    text(ctx, "All 9 JSS subjects in one book", { x: X0, y: 1130, w: X1 - X0, weight: 500, max: 28, family: "'Avenir Next'", color: hex(cream, 0.75), lines: 1 });
    imprint(ctx, X0, 1170, hex(cream, 0.45));
  };

  // Psycho Didi: her notebook, with doodles
  B["psycho-didi"] = function (ctx, R) {
    var paper = "#fbf6e8", blueLine = "#9cc0e6", red = "#e06666", pen = "#1f3a8a";
    ctx.fillStyle = paper; ctx.fillRect(0, 0, W, H);
    for (var y = 120; y < H; y += 44) { ctx.fillStyle = hex(blueLine, 0.6); ctx.fillRect(0, y, W, 2); }
    ctx.fillStyle = hex(red, 0.7); ctx.fillRect(150, 0, 3, H);
    function sketch(fn) { for (var p = 0; p < 2; p++) { ctx.save(); ctx.translate((R() - 0.5) * 3, (R() - 0.5) * 3); ctx.beginPath(); fn(); ctx.stroke(); ctx.restore(); } }
    ctx.strokeStyle = pen; ctx.lineWidth = 4; ctx.lineCap = "round"; ctx.lineJoin = "round";
    var cx = 440, cy = 640;
    sketch(function () { ctx.arc(cx, cy, 150, Math.PI * 0.78, Math.PI * 2.22); ctx.lineTo(cx + 62, cy + 190); ctx.lineTo(cx - 62, cy + 190); ctx.closePath(); });
    sketch(function () { for (var k = 0; k < 3; k++) { ctx.moveTo(cx - 60, cy + 212 + k * 20); ctx.lineTo(cx + 60, cy + 212 + k * 20); } });
    sketch(function () { ctx.moveTo(cx - 60, cy - 20); ctx.bezierCurveTo(cx - 90, cy - 110, cx - 10, cy - 130, cx, cy - 70); ctx.bezierCurveTo(cx + 10, cy - 130, cx + 90, cy - 110, cx + 60, cy - 20);
      ctx.bezierCurveTo(cx + 100, cy + 30, cx + 30, cy + 70, cx, cy + 30); ctx.bezierCurveTo(cx - 30, cy + 70, cx - 100, cy + 30, cx - 60, cy - 20); ctx.moveTo(cx, cy - 70); ctx.lineTo(cx, cy + 30); });
    for (var r = 0; r < 9; r++) { var a = Math.PI * (1.05 + r * 0.1125); sketch(function () { ctx.moveTo(cx + Math.cos(a) * 185, cy + Math.sin(a) * 185); ctx.lineTo(cx + Math.cos(a) * 225, cy + Math.sin(a) * 225); }); }
    ctx.fillStyle = "#ffe066"; ctx.save(); ctx.translate(590, 980); ctx.rotate(0.06); ctx.shadowColor = "rgba(0,0,0,.18)"; ctx.shadowBlur = 12; ctx.shadowOffsetY = 5;
    ctx.fillRect(-110, -70, 220, 140); ctx.restore();
    ctx.save(); ctx.translate(590, 980); ctx.rotate(0.06); ctx.fillStyle = pen; ctx.textAlign = "center";
    setFont(ctx, 700, 40, "'Marker Felt'"); ctx.fillText("12", 0, -6); setFont(ctx, 400, 26, "'Marker Felt'"); ctx.fillText("subjects", 0, 32); ctx.restore();
    sketch(function () { ctx.moveTo(250, 980); ctx.quadraticCurveTo(330, 1040, 450, 990); ctx.moveTo(430, 975); ctx.lineTo(452, 990); ctx.lineTo(432, 1008); });
    text(ctx, "Psycho Didi", { x: 180, y: 190, w: 560, weight: 700, max: 104, family: "'Marker Felt'", color: pen, lines: 1 });
    text(ctx, "Notes", { x: 180, y: 300, w: 560, weight: 400, max: 84, family: "'Marker Felt'", color: red, lines: 1 });
    text(ctx, "with her diagrams", { x: 180, y: 380, w: 560, weight: 400, max: 34, family: "Noteworthy", color: hex(pen, 0.85), lines: 1 });
    imprint(ctx, 180, 1160, hex(pen, 0.6));
  };

  window.Covers = {
    keys: Object.keys(B),
    // for the Notes app's covers, drawn with the same kit: its own books, its own imprint
    add: function (key, fn) { B[key] = fn; },
    label: function (s) { LABEL = s; },
    lib: { W: W, H: H, X0: X0, X1: X1, rng: rng, seedOf: seedOf, hex: hex, mix: mix, setFont: setFont, wrap: wrap, fit: fit, text: text,
      caps: caps, roundel: roundel, imprint: imprint, rule: rule, catmull: catmull, head: head, poly: poly, fillBg: fillBg, glowDot: glowDot, B: B },
    draw: function (canvas, key) {
      canvas.width = W; canvas.height = H;
      var ctx = canvas.getContext("2d"), R = rng(seedOf(key));
      ctx.save(); B[key](ctx, R); ctx.restore();
      grain(ctx, seedOf(key) ^ 99, 0.045); sheen(ctx); spine(ctx);
    }
  };
})();
