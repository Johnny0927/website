/* 立體場景共用的零件（房屋、樹、車、基地台、行人…）。路口和其他動畫都用這一份，P 是鏡頭。 */
const IsoParts = (P) => {
  const k = IsoKit, DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const S = (paths, className, extra = {}) => k.solidSvg(paths, { tone: "mid", className, ...extra });
  const L = (d, tone = "lo", className) => k.lineSvg(d, { tone, className });
  const box = (x, y, w, d, z, h, r = 0.6, bevel = 0) => k.slabOf({ x, y, w, d, r }, z, h, P, r > 3 ? 6 : 2, bevel);
  const paint = (pts, z, cls) => `<path class="${cls}" d="${k.onTop(pts, z, P, true)}"/>`;
  const quad = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  const dots = (pts, size = 0.55, tone = "mid") => k.dotsSvg(k.pointsAt(pts, P), { size, tone });
  const range = (from, to, step) => { const out = []; for (let v = from; v <= to + 1e-6; v += step) out.push(v); return out; };
  // 垂直面上的長方形：face "x" 朝 +x（畫面右側），"y" 朝 +y（畫面左側）
  const pane = (face, at, a0, a1, z0, z1, cls) => `<path class="${cls}" d="${k.pathOf([[a0, z0], [a1, z0], [a1, z1], [a0, z1]].map(([a, z]) => k.iso(face === "x" ? [at, a, z] : [a, at, z], P)), true)}"/>`;

  // 底座：陰影、四個腳、厚板
  function base(plate, cls = "rd-base") {
    const o = [`<path class="iso-halo" d="${k.haloOf(plate, -17, 12, P)}"/>`];
    for (const [x, y] of k.corners(plate, 24).sort((a, b) => a[0] + a[1] - b[0] - b[1])) {
      o.push(S(k.cylinder(x, y, 9, -17, 1.6, P, 28)), S(k.cylinder(x, y, 7, -15.4, 3.4, P, 28)));
    }
    o.push(S(k.slabOf(plate, -12, 12, P, 8, 0), cls, { tone: "hi", inner: L(k.sideSeam(plate, -8, P, 8), "lo") }));
    return o.join("");
  }
  function building({ x, y, w, d, floors, fh = 17, cls, bays, side, tank }) {
    const o = [], z = 2.6, h = floors * fh;
    o.push(S(box(x, y, w, d, z, h, 0.8, 0.7), cls, { tone: "hi" }));
    const winds = (face, at, a, len, n) => {
      const step = len / n;
      for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) {
        const a0 = a + step * i + step * 0.16, a1 = a + step * (i + 1) - step * 0.16, zb = z + f * fh;
        if (f === 0) { o.push(pane(face, at, a0, a1, zb, zb + fh * 0.66, "rd-glass dark")); continue; }
        o.push(pane(face, at, a0, a1, zb + fh * 0.26, zb + fh * 0.76, "rd-glass"));
        const m = (a0 + a1) / 2, pt = (v, zz) => (face === "x" ? [at, v, zz] : [v, at, zz]);
        o.push(L(k.segment(pt(m, zb + fh * 0.26), pt(m, zb + fh * 0.76), P), "mid"));
      }
    };
    winds("x", x + w, y, d, side);
    winds("y", y + d, x, w, bays);
    for (let f = 1; f < floors; f++) o.push(L(k.sideSeam({ x, y, w, d, r: 0.8 }, z + f * fh, P, 2), "lo"));
    // 一樓雨遮
    o.push(S(box(x + 1, y + d, w - 2, 6, z + fh * 0.72, 1.6), "rd-awning"), S(box(x + w, y + 1, 6, d - 2, z + fh * 0.72, 1.6), "rd-awning"));
    // 屋頂：女兒牆、水塔、冷氣
    const top = z + h;
    o.push(L(k.planOutline({ x: x + 2, y: y + 2, w: w - 4, d: d - 4, r: 0.5 }, top, P, 2), "lo"));
    o.push(S(box(x + 6, y + 7, 9, 6, top, 5), ""), L(k.sideRing([x + 10.5, y + 13, top + 2.5], 1.8, "y", P), "lo"));
    // 樓梯間（朝 +y 的門）、第二台冷氣、太陽能板
    const hx = x + w * 0.36, hy = y + 6;
    o.push(S(box(hx, hy, 16, 13, top, 11, 0.5), cls, { tone: "hi" }), S(box(hx - 1, hy - 1, 18, 15, top + 11, 1.2, 0.5)), pane("y", hy + 13, hx + 5, hx + 11, top, top + 8.4, "rd-glass dark"));
    o.push(S(box(x + 6, y + 17, 9, 6, top, 5)), L(k.sideRing([x + 10.5, y + 23, top + 2.5], 1.8, "y", P), "lo"));
    for (let i = 0; i < Math.floor((w - 16) / 17); i++) {
      const px = x + 7 + i * 17, py = y + d - 20;
      o.push(S(box(px, py, 14, 12, top + 0.8, 1, 0.3), "rd-solar", { inner: "" }), L(k.lineOnTop([px + 7, py], [px + 7, py + 12], top + 1.8, P) + k.lineOnTop([px, py + 6], [px + 14, py + 6], top + 1.8, P), "faint", "rd-grid"));
    }
    if (tank) {
      const [tx, ty] = [x + w - 13, y + 13];
      o.push(S(k.cylinder(tx, ty, 6.4, top, 1.4, P, 28)), S(k.cylinder(tx, ty, 5.4, top + 1.4, 10, P, 28), "rd-steel", { inner: L(k.sideArc(tx, ty, 5.4, top + 4.6, P) + k.sideArc(tx, ty, 5.4, top + 8, P), "lo") }), S(k.cylinder(tx, ty, 2, top + 11.4, 1.4, P, 16)));
    }
    return o.join("");
  }
  const tree = (x, y, h = 15) => S(k.cylinder(x, y, 4.6, 2.6, 1.2, P, 20)) + S(k.cylinder(x, y, 0.9, 3.8, h - 6, P, 10)) + S(k.cylinder(x, y, 6, h - 3, 5, P, 14), "rd-leaf") + S(k.cylinder(x, y, 4.4, h + 2, 4.4, P, 12), "rd-leaf") + S(k.cylinder(x, y, 2.4, h + 6.4, 3, P, 10), "rd-leaf");
  const planter = (x, y, w, d) => S(box(x, y, w, d, 2.6, 4, 0.8, 0.4)) + S(box(x + 1.4, y + 1.4, w - 2.8, d - 2.8, 6.6, 3, 1.2), "rd-leaf");

  /* 屋頂攝影機：和專題影片一樣從高處往路口拍 */
  function camera(x, y, z) {
    return S(k.cylinder(x, y, 3, z, 1, P, 20)) + S(k.cylinder(x, y, 0.8, z + 1, 9, P, 10), "rd-steel") +
      S(box(x - 7, y - 2.6, 12, 5.2, z + 10, 5, 1, 0.4), "rd-cam", { tone: "hi", lit: true }) + S(box(x - 8, y - 3.2, 14, 6.4, z + 15, 0.9, 1), "rd-cam", { tone: "hi", lit: true }) +
      `<path class="rd-lens" d="${k.sideRing([x - 1, y + 2.6, z + 12.4], 1.7, "y", P)}"/>`;
  }

  /* ---------- 車輛：每種車、每個方向只畫一次，之後只移動 ---------- */
  const made = new Map();
  function vehicle(kind, way) {
    const key = kind + way;
    if (made.has(key)) return made.get(key);
    const [dx, dy] = DIRS[way];
    const b = (a0, a1, w, z, h, r = 0.8) => { // a：沿車頭方向，w：半寬
      const u0 = Math.min(a0 * (dx + dy), a1 * (dx + dy)), len = a1 - a0;
      return dx ? box(u0, -w, len, w * 2, z, h, r) : box(-w, u0, w * 2, len, z, h, r);
    };
    const o = [];
    const shadow = (a, w) => o.push(paint(dx ? quad(-a, -w, a, w) : quad(-w, -a, w, a), 0, "rd-shadow"));
    const lights = (a, w, z) => { // 車頭或車尾燈，只畫看得到的那一面
      const facing = dx + dy > 0, at = a;
      const p = (s) => (dx ? [at, s, z] : [s, at, z]);
      o.push(`<g class="${facing ? "rd-headlight" : "rd-taillight"}">${k.pointsAt([p(-w), p(w)], P).map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.1"/>`).join("")}</g>`);
    };
    if (kind === "scooter") {
      shadow(5, 1.8);
      o.push(S(b(-4.6, 4.6, 0.7, 0, 2.4, 0.4), "rd-tyre"), S(b(-4, 1, 1.3, 2.2, 2.6, 0.5), "rd-body"), S(b(2.4, 4, 1.2, 2.2, 4, 0.4), "rd-body"));
      o.push(S(k.cylinder(-1 * (dx + dy) * dx, -1 * (dx + dy) * dy, 1.6, 4.8, 4.6, P, 12), "rd-rider"), S(k.cylinder(-1 * (dx + dy) * dx, -1 * (dx + dy) * dy, 1.5, 9.6, 2.4, P, 12), "rd-body"));
    } else if (kind === "car") {
      shadow(10.6, 5.2);
      o.push(S(b(-9, 9, 4.5, 0, 2, 0.6), "rd-tyre"), S(b(-10, 10, 4.7, 1.4, 3.8, 1.6), "rd-body", { tone: "hi" }), S(b(-7, 4.4, 4, 5.2, 3.2, 1.2), "rd-window"), S(b(-6.2, 2.8, 3.7, 8.4, 0.7, 1.2), "rd-body"));
      lights(10, 3.3, 3.6);
    } else if (kind === "truck") {
      shadow(13.6, 5.8);
      o.push(S(b(-12, 12, 4.7, 0, 2.4, 0.6), "rd-tyre"));
      const cab = [S(b(6, 13, 5, 2, 6, 1), "rd-body", { tone: "hi" }), S(b(6.4, 12.2, 4.7, 8, 2.8, 1), "rd-window"), S(b(6.2, 11.6, 4.8, 10.8, 0.8, 1), "rd-body")].join("");
      const cargo = S(b(-13, 5, 5.2, 2.4, 11.6, 0.4), "rd-cargo", { tone: "hi" });
      o.push(dx + dy > 0 ? cargo + cab : cab + cargo);
      lights(13, 3.6, 4);
    } else if (kind === "bus") {
      shadow(16.6, 5.8);
      o.push(S(b(-15, 15, 4.8, 0, 2, 0.6), "rd-tyre"), S(b(-16, 16, 5.2, 1.6, 4.6, 1), "rd-body", { tone: "hi" }), S(b(-15.6, 15.8, 5, 6.2, 4.4, 1), "rd-window"), S(b(-16, 16, 5.2, 10.6, 1.6, 1), "rd-body", { tone: "hi" }), S(b(-9, -2, 2.6, 12.2, 1.2, 0.6)));
      lights(16, 3.8, 3.8);
    } else {
      shadow(12.2, 5.6);
      o.push(S(b(-10.4, 10.4, 4.7, 0, 2, 0.6), "rd-tyre"), S(b(-11.5, 11.5, 5, 1.4, 5.6, 1.4), "rd-ambulance", { tone: "hi" }), S(b(-11, 7.4, 4.7, 7, 3.4, 1), "rd-window"), S(b(-11.4, 6.4, 4.9, 10.4, 1, 1), "rd-ambulance", { tone: "hi" }));
      o.push(S(b(1.6, 4.4, 3.6, 11.4, 1.6, 0.4), "rd-siren", { tone: "hi" }), `<g class="rd-beacon">${S(b(1.6, 4.4, 3.6, 11.4, 1.6, 0.4), "rd-siren blue", { tone: "hi" })}</g>`);
      const f = dx ? "y" : "x", side = (a0, a1, z0, z1) => pane(f, 5, a0, a1, z0, z1, "rd-cross");
      o.push(side(-3.4, 1.4, 3.5, 4.9), side(-1.7, -0.3, 1.9, 6.5));
      lights(11.5, 3.5, 3.8);
    }
    made.set(key, o.join(""));
    return made.get(key);
  }

  const bench = (x, y) => S(box(x + 1, y + 0.8, 1.4, 3, 2.6, 2.4, 0.2)) + S(box(x + 11.6, y + 0.8, 1.4, 3, 2.6, 2.4, 0.2)) + S(box(x, y, 14, 4.6, 5, 0.9, 0.4), "rd-wood");

  /* ---------- 其他場景的零件 ---------- */
  const unit = P.scale * Math.sqrt(1.6); // 世界的 1 格在畫面上有多長
  const spin = (pts, cx, cy, t) => pts.map(([x, y]) => [cx + x * Math.cos(t) - y * Math.sin(t), cy + x * Math.sin(t) + y * Math.cos(t)]);
  // 可以轉任意角度的方塊：中心、長、寬、角度
  const obox = (cx, cy, len, wid, t, z, h, c = 0.8) => {
    const a = len / 2, b = wid / 2;
    return k.extrude(spin([[-a + c, -b], [a - c, -b], [a, -b + c], [a, b - c], [a - c, b], [-a + c, b], [-a, b - c], [-a, -b + c]], cx, cy, t), z, h, P, { convex: true });
  };
  const ball = (at, r, cls = "") => {
    const [x, y] = k.iso(at, P), R = r * unit, c = (dx, dy, q, n) => `<circle class="b${n}" cx="${(x + dx * R).toFixed(1)}" cy="${(y + dy * R).toFixed(1)}" r="${(q * R).toFixed(1)}"/>`;
    return `<g class="ball ${cls}">${c(0, 0, 1, 0)}${c(-0.22, -0.24, 0.66, 1)}${c(-0.36, -0.4, 0.2, 2)}</g>`;
  };
  const poly = (points, cls, closed = true) => `<path class="${cls}" d="${k.pathOf(points.map((p) => k.iso(p, P)), closed)}"/>`;
  const line3 = (points) => k.pathOf(points.map((p) => k.iso(p, P)));
  // 基地台：桿身、三面天線、頂燈
  function tower(x, y, z, h) {
    const o = [S(box(x - 9, y - 9, 18, 18, z, 3, 1.5, 0.5)), S(k.cylinder(x, y, 3.4, z + 3, h * 0.45, P, 18), "rd-steel"), S(k.cylinder(x, y, 2.4, z + 3 + h * 0.45, h * 0.55, P, 16), "rd-steel")];
    for (let i = 1; i < 7; i++) o.push(L(k.sideArc(x, y, i < 4 ? 3.4 : 2.4, z + 3 + (h * i) / 7, P), "lo"));
    o.push(S(box(x + 2.6, y - 4, 5, 8, z + 10, 12, 0.6), "rd-head"));
    const top = z + 3 + h;
    o.push(S(k.cylinder(x, y, 7.4, top - 24, 1.6, P, 24), "rd-steel"), S(box(x - 10, y - 2.6, 2.6, 5.2, top - 22, 18, 0.5), "sc-white"), S(k.cylinder(x, y, 7.4, top - 5, 1.4, P, 24), "rd-steel"));
    o.push(S(box(x + 6.4, y - 3, 2.6, 6, top - 22, 18, 0.5), "sc-white", { tone: "hi" }), S(box(x - 3, y + 6.4, 6, 2.6, top - 22, 18, 0.5), "sc-white", { tone: "hi" }));
    o.push(S(k.cylinder(x, y, 0.8, top, 9, P, 8), "rd-steel"), ball([x, y, top + 10], 1.7, "red"));
    return o.join("");
  }
  // 行人：可以拿手機
  function person(x, y, z, cls = "", phone = false) {
    return S(k.cylinder(x, y, 2.6, z, 8, P, 14), "sc-dark") + `<g class="rd-car ${cls}">${S(k.cylinder(x, y, 3.3, z + 8, 9.6, P, 16), "rd-body")}</g>` + ball([x, y, z + 21], 3, "skin") +
      (phone ? S(box(x + 3, y + 1.4, 1.2, 3.4, z + 13, 6, 0.3), "rd-head") : "");
  }
  // 立牆上的格子圖：依數值分 8 階，回傳每一階的路徑
  function heat(face, at, a0, z1, cell, cols, values, step = 1) {
    const out = Array(8).fill("");
    for (let i = 0; i < values.length; i++) {
      const lv = Math.max(0, Math.min(7, Math.floor(values[i] * 8)));
      if (step && lv < step) continue;
      const a = a0 + (i % cols) * cell, z = z1 - Math.floor(i / cols) * cell;
      out[lv] += line3([[a, z], [a + cell, z], [a + cell, z - cell], [a, z - cell]].map(([p, q]) => (face === "x" ? [at, p, q] : [p, at, q]))) + "Z";
    }
    return out;
  }

  return { S, L, box, paint, quad, dots, range, pane, base, building, tree, planter, camera, vehicle, bench, unit, spin, obox, ball, poly, line3, tower, person, heat };
};
