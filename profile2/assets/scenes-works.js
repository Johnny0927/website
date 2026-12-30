/* 五件作品的立體動畫。計算在 scene-models.js，零件在 iso-parts.js。 */

/* ---------- 1. PCB 瑕疵偵測 ---------- */
Scenes.add("pcb", {
  ask: "切換檢測方式",
  label: "立體檢測線：電路板在輸送帶上通過攝影機下方，系統框出瑕疵並計數，後方螢幕顯示放大的瑕疵。",
  modes: [["run", "連續檢測", "邊走邊框、累計數量"], ["learn", "逐一看瑕疵", "停下來放大說明"]],
  source: "示意動畫：電路板與瑕疵位置是畫出來的，類別和專案的六類相同。",
  warm: 5.2,
  fit: (k) => [...k.boxCorners({ x: -180, y: -100, w: 360, d: 184 }, -17, 0), [-60, -84, 104], [60, -84, 104]],
  build({ P, k, M, S, box, paint, quad, dots, range, pane, base, poly, line3, move, still, live }) {
    const SPEED = 46, BW = 92, BD = 62, Z = 17, F = -72.8, rand = M.random(17);
    // 一片電路板上六個可能出瑕疵的位置（板子中心為原點）
    const PLACE = [[-33, -19], [-4, -21], [27, -18], [-28, 16], [6, 14], [34, 19]];
    const t0 = (pts, w = 1.3) => `<path class="pcb-trace" style="stroke-width:${w}px" d="${line3(pts.map(([x, y]) => [x, y, Z + 2.4]))}"/>`;
    const pad = (x, y, r = 2.2, hole = true) => paint([...Array(14)].map((_, i) => [x + r * Math.cos((i * Math.PI) / 7), y + r * Math.sin((i * Math.PI) / 7)]), Z + 2.4, "pcb-pad") + (hole ? paint([...Array(10)].map((_, i) => [x + r * 0.45 * Math.cos((i * Math.PI) / 5), y + r * 0.45 * Math.sin((i * Math.PI) / 5)]), Z + 2.4, "pcb-hole") : "");
    const flaw = {
      missing_hole: ([x, y]) => pad(x, y, 3.4, false), mouse_bite: ([x, y]) => t0([[x - 7, y], [x + 7, y]], 3) + paint(quad(x - 1.6, y - 1.4, x + 1.6, y + 0.4), Z + 2.4, "pcb-bite"),
      open_circuit: ([x, y]) => t0([[x - 7, y], [x - 1.8, y]], 2.4) + t0([[x + 1.8, y], [x + 7, y]], 2.4), short: ([x, y]) => t0([[x - 7, y - 2.6], [x + 7, y - 2.6]], 2) + t0([[x - 7, y + 2.6], [x + 7, y + 2.6]], 2) + t0([[x, y - 2.6], [x, y + 2.6]], 3),
      spur: ([x, y]) => t0([[x - 7, y], [x + 7, y]], 2.4) + t0([[x, y], [x + 1.4, y - 3.6]], 2.4), spurious_copper: ([x, y]) => paint([[x - 3, y - 1], [x, y - 3], [x + 3, y - 0.6], [x + 1.6, y + 2.6], [x - 2, y + 2]], Z + 2.4, "pcb-pad"),
    };
    function board(flaws) {
      const o = [S(box(-BW / 2, -BD / 2, BW, BD, Z, 2.4, 3, 0.5), "rd-pcb", { tone: "hi" })];
      for (const y of [-26, -11, 4, 24]) o.push(t0([[-40, y], [-18, y], [-12, y + 5], [14, y + 5], [20, y], [40, y]]));
      for (const x of [-16, 16]) o.push(t0([[x, -27], [x, -12], [x + 5, -6], [x + 5, 26]]));
      for (const x of range(-40, 40, 10)) o.push(pad(x, -28, 1.5), pad(x, 28, 1.5));
      o.push(S(box(-9, -7, 16, 13, Z + 2.4, 2.6, 0.6), "rd-chip"), dots(range(-8, 6, 2.6).map((x) => [x, 7, Z + 2.5]), 0.6, "hi"), S(box(18, -5, 10, 8, Z + 2.4, 2, 0.4), "rd-chip"), S(k.cylinder(-30, -2, 3.4, Z + 2.4, 5, P, 18), "rd-steel"), S(k.cylinder(-20, -1, 2.6, Z + 2.4, 4, P, 16), "rd-steel"));
      for (const [n, i] of flaws) o.push(flaw[M.DEFECTS[n][0]](PLACE[i]));
      return o.join("");
    }
    // 螢幕上的放大圖：x 向右、z 向上，單位是螢幕格
    const wall = (pts, cls, closed = true) => poly(pts.map(([x, z]) => [x, F, 58 + z]), cls, closed), disc = (r) => [...Array(26)].map((_, i) => [r * Math.cos((i * Math.PI) / 13), r * Math.sin((i * Math.PI) / 13)]), bar = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
    const zoom = {
      missing_hole: wall(bar(-44, -5, 44, 5), "pcb-pad") + wall(disc(20), "pcb-pad"), mouse_bite: wall([[-44, -9], [44, -9], [44, 9], [12, 9], [9, 1], [2, -2], [-4, 3], [-8, 9], [-44, 9]], "pcb-pad"),
      open_circuit: wall([[-44, -8], [-9, -8], [-12, 0], [-8, 8], [-44, 8]], "pcb-pad") + wall([[11, -8], [44, -8], [44, 8], [8, 8], [12, 1]], "pcb-pad"), short: wall(bar(-44, 9, 44, 21), "pcb-pad") + wall(bar(-44, -21, 44, -9), "pcb-pad") + wall([[-7, -9], [6, -9], [9, 9], [-5, 9]], "pcb-pad"),
      spur: wall([[-44, -9], [44, -9], [44, 7], [10, 7], [4, 22], [-3, 7], [-44, 7]], "pcb-pad"), spurious_copper: wall(bar(-44, 14, 44, 24), "pcb-pad") + wall(bar(-44, -24, 44, -14), "pcb-pad") + wall([[-13, -4], [-2, -9], [12, -3], [9, 7], [-6, 8]], "pcb-pad"),
    };
    still(base({ x: -180, y: -100, w: 360, d: 184, r: 8 }, "rd-walk") + paint(quad(-172, 40, 172, 42), 0, "rd-yellow") + paint(quad(-172, -45, 172, -43), 0, "rd-yellow") + range(-150, 150, 60).map((x) => S(box(x - 3, -34, 6, 6, 0, 9, 0.6), "rd-steel") + S(box(x - 3, 31, 6, 6, 0, 9, 0.6), "rd-steel")).join("") +
      [-160, 110].map((x) => S(box(x, -92, 44, 30, 0, 5, 2, 0.6), "rd-head") + [0, 1, 2, 3].map((i) => S(box(x + 4, -89, 36, 24, 5 + i * 4, 2, 1.6), i % 2 ? "sc-white" : "rd-pcb", { tone: "hi" })).join("")).join("") +
      S(box(-50, -86, 8, 6, 0, 24, 0.6), "rd-steel") + S(box(42, -86, 8, 6, 0, 24, 0.6), "rd-steel") + S(box(-56, -84, 112, 11, 24, 68, 2, 0.8), "rd-head", { tone: "hi" }) + pane("y", F - 0.1, -51, 51, 29, 87, "pcb-screen"));
    const film = live();
    still(S(box(-172, -38, 344, 76, 9, 6, 2, 0.6), "rd-steel", { tone: "hi" }) + paint(quad(-170, -34, 170, 34), 15, "pcb-belt") + S(box(-172, -38, 344, 3, 15, 2.6, 0.6), "rd-steel") + S(box(-46, -52, 7, 7, 0, 84, 1), "rd-steel") + S(box(39, -52, 7, 7, 0, 84, 1), "rd-steel"));
    const belt = live(), boards = live();
    still(S(box(-172, 35, 344, 3, 15, 2.6, 0.6), "rd-steel") + S(box(-46, 45, 7, 7, 0, 84, 1), "rd-steel") + S(box(39, 45, 7, 7, 0, 84, 1), "rd-steel") +
      S(box(-46, -52, 7, 104, 84, 6, 1), "rd-steel", { tone: "hi" }) + S(box(39, -52, 7, 104, 84, 6, 1), "rd-steel", { tone: "hi" }) + S(box(-46, -6, 92, 12, 90, 5, 1), "rd-steel", { tone: "hi" }) + S(k.cylinder(0, 0, 15, 74, 4, P, 36), "sc-gold") + S(box(-8, -7, 16, 14, 78, 22, 2, 0.6), "rd-cam", { tone: "hi", lit: true }) +
      S(box(96, 50, 40, 26, 0, 14, 2, 0.6), "rd-head", { tone: "hi" }) + dots(range(102, 130, 7).map((x) => [x, 58, 14]), 1.2, "hi") + S(k.cylinder(128, 68, 2.4, 14, 5, P, 16), "rd-siren"));
    let mode = "run", list = [], total = 0, passed = 0, t = 0, id = 0, next = 0, hold = 0, last = null, scroll = 0;
    const spawn = (x) => {
      let flaws;
      if (mode === "learn") flaws = [[next++ % 6, 4]];
      else { const n = Math.floor(rand() * 4), spots = [0, 1, 2, 3, 4, 5].sort(() => rand() - 0.5).slice(0, n); flaws = spots.map((s) => [Math.floor(rand() * 6), s]); }
      const b = { id: id++, x, flaws, seen: new Set(), html: "", done: false }; b.html = board(flaws); list.push(b);
    };
    return {
      reset(m) { mode = m; list = []; total = passed = next = hold = 0; last = null; [30, -90, -210].forEach(spawn); list.forEach((b) => { b.x -= 90; }); },
      step(dt) {
        t += dt;
        if (mode === "learn") { const b = list.find((q) => !q.done && q.x >= -6); if (b) { hold += dt; b.flaws.forEach((_, i) => b.seen.add(i)); last = b.flaws[0][0]; if (hold > 3) { b.done = true; hold = 0; total++; } else return; } }
        scroll = (scroll + SPEED * dt) % 12;
        for (const b of list) {
          b.x += SPEED * dt;
          b.flaws.forEach(([n, s], i) => { if (mode === "run" && !b.seen.has(i) && b.x + PLACE[s][0] > -30) { b.seen.add(i); total++; last = n; } });
          if (!b.out && b.x > 50) { b.out = true; passed++; }
        }
        if (list[0].x > 190) list.shift();
        const tail = list[list.length - 1].x; if (tail > -90) spawn(tail - 120);
      },
      draw() {
        belt.path("rib", range(-168, 168, 12).map((x) => { const v = x + scroll; return v < 170 ? k.lineOnTop([v, -34], [v, 34], 15, P) : ""; }).join(""), "pcb-rib"); belt.end();
        for (const b of [...list].sort((p, q) => p.x - q.x)) {
          const a = Math.max(0, Math.min(1, (128 - Math.abs(b.x)) / 26)); if (a <= 0) continue;
          boards.put("b" + b.id, b.html, move([b.x, 0, 0]), a);
          b.flaws.forEach(([, s], i) => { if (b.seen.has(i)) { const [x, y] = PLACE[s], g = 9; boards.path(`f${b.id}-${i}`, k.onTop(quad(b.x + x - g, y - g * 0.8, b.x + x + g, y + g * 0.8), Z + 2.6, P, true), "sc-found bad", a); } });
        }
        boards.end();
        if (last !== null) { film.put("z" + last, zoom[M.DEFECTS[last][0]]); film.path("frame", line3([[-30, F, 29.5], [30, F, 29.5], [30, F, 86.5], [-30, F, 86.5]]) + "Z", "sc-win big"); }
        film.end();
      },
      note() {
        if (mode === "learn") return last === null ? "等待下一片電路板。" : `${M.DEFECTS[last][1]}（${M.DEFECTS[last][0]}）：${["該有的鑽孔沒有鑽。", "線路邊緣缺了一口。", "線路中間斷開，電流過不去。", "兩條線路意外連在一起。", "線路旁多出一小段突起。", "不該有銅的地方留下一塊銅。"][last]}`;
        return `已通過 ${passed} 片，累計找到 ${total} 處瑕疵${last === null ? "" : `，最近一處是${M.DEFECTS[last][1]}`}。`;
      },
    };
  },
});

/* ---------- 2. 水果辨識與庫存 ---------- */
Scenes.add("fruit", {
  ask: "切換進貨或出貨",
  label: "立體理貨台：水果經過鏡頭辨識後放進對應的箱子，或從箱子取出，庫存數量跟著改變。",
  modes: [["in", "進貨", "認出水果，庫存加一"], ["out", "出貨", "取出水果，庫存減一"]],
  source: "示意動畫：庫存數量是示範用的數字。",
  warm: 2.2,
  fit: (k) => [...k.boxCorners({ x: -165, y: -112, w: 330, d: 214 }, -17, 0), [-128, -70, 52], [-46, 20, 74]],
  build({ P, k, M, S, L, box, paint, quad, range, pane, base, ball, poly, line3, move, still, live, unit }) {
    const NAMES = ["蘋果", "香蕉", "橘子", "西瓜"], BOXES = [[-20, -96], [38, -96], [96, -96], [96, -40]], CAP = 6, rand = M.random(6);
    const oval = (x, y, rx, ry, cls) => `<ellipse class="${cls}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}"/>`;
    const make = [
      () => ball([0, 0, 7], 7, "apple") + poly([[0, 0, 13], [0.6, 0.6, 17]], "fr-stem", false),
      () => { const [x, y] = k.iso([0, 0, 5], P), u = unit; return `<path class="fr-banana" d="M${x - 11 * u} ${y - 5 * u}Q${x - 2 * u} ${y + 9 * u} ${x + 11 * u} ${y - 4 * u}Q${x + 1 * u} ${y + 1.5 * u} ${x - 11 * u} ${y - 5 * u}Z"/>`; },
      () => ball([0, 0, 6.6], 6.6, "orange") + poly([[0, 0, 13], [0.4, 0.4, 14.4]], "fr-stem", false),
      () => { const [x, y] = k.iso([0, 0, 9], P), u = unit; return oval(x, y, 11.5 * u, 9 * u, "fr-melon") + [-0.62, -0.2, 0.24, 0.66].map((f) => `<path class="fr-stripe" d="M${x + f * 11 * u} ${y - 8.8 * u * Math.sqrt(1 - f * f)}Q${x + f * 15 * u} ${y} ${x + f * 11 * u} ${y + 8.8 * u * Math.sqrt(1 - f * f)}"/>`).join(""); },
    ];
    const seat = (n, i) => [BOXES[n][0] + 13 + (i % 3) * 13, BOXES[n][1] + 14 + Math.floor(i / 3) * 16, 8];
    const crateBack = ([x, y]) => S(box(x, y, 52, 44, 4, 4, 1), "rd-wood", { tone: "hi" }) + S(box(x, y, 52, 2.4, 8, 12, 0.4), "rd-wood") + S(box(x, y, 2.4, 44, 8, 12, 0.4), "rd-wood");
    const crateFront = ([x, y]) => S(box(x, y + 41.6, 52, 2.4, 8, 7, 0.4), "rd-wood", { tone: "hi" }) + S(box(x + 49.6, y, 2.4, 44, 8, 7, 0.4), "rd-wood", { tone: "hi" });
    still(base({ x: -165, y: -112, w: 330, d: 214, r: 8 }, "rd-walk") + range(-140, 140, 28).map((x) => L(k.lineOnTop([x, -111], [x, 101], 0, P), "faint")).join("") + range(-84, 84, 28).map((y) => L(k.lineOnTop([-164, y], [164, y], 0, P), "faint")).join("") + [[-28, -104, 184, 60], [88, -46, 68, 58]].map(([x, y, w, d]) => S(box(x, y, w, d, 0, 4, 3, 0.6), "sc-white")).join("") +
      S(box(-152, 24, 226, 40, 0, 12, 3, 0.6), "rd-steel", { tone: "hi" }) + paint(quad(-149, 28, 71, 60), 12, "pcb-belt") + BOXES.map(crateBack).join(""));
    const stock = live();
    still(BOXES.map(crateFront).join(""));
    still(S(box(-46, 12, 6, 6, 0, 66, 1), "rd-steel") + S(box(-46, 14, 6, 38, 66, 5, 1), "rd-steel", { tone: "hi" }) + S(box(104, 78, 48, 12, 0, 3, 2), "rd-head") + S(box(125, 80, 6, 4, 3, 10, 0.6), "rd-steel") + S(box(100, 79, 56, 5, 12, 38, 2, 0.6), "rd-head", { tone: "hi" }) + pane("y", 84.1, 103, 153, 15, 47, "fr-screen") +
      range(0, 2, 1).map((i) => S(k.cylinder(-128, -70, 17, i * 13, 11, P, 34, 0.6), i === 1 ? "sc-deep" : "sc-white", { tone: "hi" })).join(""));
    const belt = live(), go = live();
    still(S(box(-52, 34, 18, 20, 58, 9, 2, 0.6), "rd-cam", { tone: "hi", lit: true }) + S(k.cylinder(-43, 44, 5, 54, 4, P, 20), "rd-head"));
    const panel = live();
    let mode = "in", count = [3, 2, 4, 1], kind = 0, t = 0, said = "", moved = false, scroll = 0, db = 0;
    const CAM = 2, HOP = 3.6, END = 4.8, STOP = 58;
    const pick = () => { const ok = [0, 1, 2, 3].filter((n) => (mode === "in" ? count[n] < CAP : count[n] > 0) && n !== kind); if (!ok.length) return false; kind = ok[Math.floor(rand() * ok.length)]; return true; };
    const begin = () => { t = 0; moved = false; if (!pick()) { count = mode === "in" ? [1, 0, 2, 1] : [5, 4, 6, 3]; pick(); } };
    // 進貨與出貨走同一條路，只是方向相反
    function where(p) {
      if (p < HOP) return [-140 + (STOP + 140) * (p < CAM - 0.45 ? p / (CAM - 0.45) * 0.49 : p < CAM + 0.45 ? 0.49 : 0.49 + ((p - CAM - 0.45) / (HOP - CAM - 0.45)) * 0.51), 44, 12];
      const f = Math.min(1, (p - HOP) / (END - HOP)), to = seat(kind, mode === "in" ? count[kind] - (moved ? 1 : 0) : count[kind]);
      return [STOP + (to[0] - STOP) * f, 44 + (to[1] - 44) * f, 12 + (to[2] - 12) * f + Math.sin(f * Math.PI) * 46];
    }
    return {
      reset(m) { mode = m; if (m === "in") count = [3, 2, 4, 1]; else count = [5, 4, 5, 3]; kind = 3; db = 0; said = ""; begin(); if (mode === "out") { count[kind]--; moved = true; } },
      step(dt) {
        t += dt; db = Math.max(0, db - dt); scroll = (scroll + dt * 40) % 12;
        const p = mode === "in" ? t : END - t;
        if (!said && Math.abs(p - CAM) < 0.4) { const n = count[kind]; said = mode === "in" ? `辨識為${NAMES[kind]}，進貨一個：庫存 ${n} → ${n + 1}。` : `取出一個${NAMES[kind]}：庫存 ${n + 1} → ${n}。`; db = 1.4; }
        if (mode === "in" && t >= END && !moved) { moved = true; count[kind]++; }
        if (t > END + 0.7) { begin(); said = ""; if (mode === "out") { count[kind]--; moved = true; } }
      },
      draw() {
        BOXES.forEach((_, n) => { for (let i = 0; i < count[n]; i++) if (!(mode === "in" && n === kind && moved && i === count[n])) stock.put(`s${n}-${i}`, make[n], move(seat(n, i))); }); stock.end();
        const dir = mode === "in" ? 1 : -1, still_ = Math.abs((mode === "in" ? t : END - t) - CAM) < 0.45;
        belt.path("rib", range(-146, 68, 12).map((x) => { const v = x + (dir > 0 ? scroll : 12 - scroll); return v < 71 ? k.lineOnTop([v, 28], [v, 60], 12, P) : ""; }).join(""), "pcb-rib"); belt.end();
        const p = mode === "in" ? t : END - t;
        if (p <= END && p >= 0 && !(mode === "in" && moved)) {
          const at = where(p);
          if (still_) go.path("look", line3([[-43, 44, 54], [-64, 28, 12.2], [-64, 60, 12.2], [-22, 60, 12.2], [-22, 28, 12.2]]) + "Z", "sc-light strong");
          go.put("f" + kind, make[kind], move(at));
          if (still_) go.path("box", k.onTop(quad(at[0] - 15, 30, at[0] + 15, 58), 12.3, P, true), "sc-found ok");
        }
        go.end();
        if (said) { const [ox, oy] = k.iso([0, 0, 7], P), [sx, sy] = k.iso([128, 84.2, 31], P); panel.put("i" + kind, () => `<g transform="translate(${sx} ${sy}) scale(1.25) translate(${-ox} ${-oy})">${make[kind]()}</g>`); }
        if (db > 0) panel.path("db", k.ring(-128, -70, 17 + (1.4 - db) * 14, 24, P, 40), "sc-wave", db / 1.4); panel.end();
      },
      note: () => said || (mode === "in" ? "水果進場，等鏡頭辨識。" : "從箱子取貨，等鏡頭確認。"),
    };
  },
});

/* ---------- 3. 開合跳計次 ---------- */
Scenes.add("jump", {
  ask: "切換動作",
  label: "立體運動場：一個人面對攝影機做開合跳，身上標出骨架節點。手肘高過肩膀再放下，才算一次。",
  modes: [["good", "動作確實", "手肘高過肩膀"], ["low", "手沒舉高", "不算次數"]],
  source: "判斷規則來自小組專題：MediaPipe 節點 13、14（手肘）要高於 11、12（肩膀），攝影機距離 5 公尺、高 1 公尺。",
  warm: 12.35,
  fit: (k) => [...k.boxCorners({ x: -104, y: -104, w: 208, d: 208 }, -17, 0), [-26, -26, 122]],
  build({ P, k, M, S, L, box, range, pane, base, tree, ball, line3, move, still, live, unit }) {
    const U = Math.SQRT1_2, at = (u, z, d = 0) => [-26 + u * U + d * U, -26 - u * U + d * U, z]; // u：身體左右，正面朝鏡頭
    still(base({ x: -104, y: -104, w: 208, d: 208, r: 9 }) + S(box(-99, -99, 198, 198, 0, 1.6, 6, 0.6), "jp-floor") + range(-66, 66, 33).map((v) => L(k.lineOnTop([v, -98.4], [v, 98.4], 1.6, P) + k.lineOnTop([-98.4, v], [98.4, v], 1.6, P), "faint")).join("") + S(box(-74, -74, 96, 96, 1.6, 2.4, 8, 0.6), "jp-mat", { tone: "hi" }) +
      [0, 1, 2].map((i) => S(k.cylinder(-88 + i * 13, -90, 5.2, 1.6, 14, P, 20), `rd-car t${i} sc-crate`)).join("") + S(box(2, -95, 56, 14, 1.6, 9, 1.4, 0.5), "rd-wood", { tone: "hi" }) + tree(-86, 84, 13) + S(k.cylinder(84, -84, 8, 1.6, 3, P, 26), "rd-steel") + S(k.cylinder(84, -84, 3, 4.6, 26, P, 16), "rd-head"));
    const back = live(), body = live();
    // 前方：攝影機腳架、筆電
    const foot = [52, 52];
    still([[0, 13], [-11, -7], [11, -7]].map(([a, b]) => `<path class="jp-leg" d="${line3([[foot[0] + a, foot[1] + b, 1.6], [foot[0], foot[1], 34]])}"/>`).join("") + S(k.cylinder(foot[0], foot[1], 1.6, 32, 6, P, 12), "rd-steel") + S(box(foot[0] - 6, foot[1] - 6, 12, 12, 38, 9, 2, 0.6), "rd-cam", { tone: "hi", lit: true }) +
      S(box(62, -14, 32, 26, 1.6, 16, 1.4, 0.5), "rd-wood", { tone: "hi" }) + S(box(66, -10, 24, 17, 17.6, 1.4, 1), "rd-head") + S(box(66, -11, 24, 1.6, 18, 16, 0.5), "rd-head", { tone: "hi" }) + pane("y", -9.3, 68, 88, 20.5, 32, "fr-screen"));
    const chart = live();
    const past = [31, 38, 35, 44, 47];
    let mode = "good", t = 0, counter = M.jumpCounter(), joints = {};
    const RATE = 1.05;
    function pose() {
      const c = (1 - Math.cos(t * RATE * Math.PI * 2)) / 2, hop = Math.abs(Math.sin(t * RATE * Math.PI * 2)) * 5, base_ = 4 + hop;
      const arm = (-78 + (mode === "good" ? 148 : 66) * c) * (Math.PI / 180), leg = (4 + 20 * c) * (Math.PI / 180), J = {};
      const hip = base_ + 41 * Math.cos(leg), sh = hip + 27;
      for (const [s, n] of [[1, 0], [-1, 1]]) {
        J[11 + n] = [s * 9.5, sh]; J[13 + n] = [s * (9.5 + 14 * Math.cos(arm)), sh + 14 * Math.sin(arm)];
        const fore = arm + (mode === "good" ? 0.35 : 0.12) * c; J[15 + n] = [J[13 + n][0] + s * 13 * Math.cos(fore), J[13 + n][1] + 13 * Math.sin(fore)];
        J[23 + n] = [s * 6, hip]; J[25 + n] = [s * (6 + 20.5 * Math.sin(leg)), hip - 20.5 * Math.cos(leg)]; J[27 + n] = [s * (6 + 41 * Math.sin(leg)), hip - 41 * Math.cos(leg)];
      }
      J[0] = [0, sh + 15]; return J;
    }
    return {
      reset(m) { mode = m; t = 0; counter = M.jumpCounter(); joints = pose(); },
      step(dt) { t += dt; if (t > 64) { t = 0; counter = M.jumpCounter(); } if (t < 60) { joints = pose(); counter.see(joints[13][1], joints[11][1]); } },
      draw() {
        const J = joints, seg = (...ids) => line3(ids.map((i) => at(...J[i]))), w = (v) => (v * unit).toFixed(1);
        const lift = J[27][1] - 4;
        back.path("sh", k.onTop([...Array(24)].map((_, i) => { const [x, y] = at(24 * Math.cos((i * Math.PI) / 12), 0, 9 * Math.sin((i * Math.PI) / 12)); return [x, y]; }), 4, P, true), "rd-shadow", 1 - lift / 16);
        back.path("fov", line3([[foot[0] - 5, foot[1] - 5, 43], at(-40, 4), at(40, 4), at(40, 108), at(-40, 108)]) + "Z", "jp-fov"); back.end();
        const limb = (key, d, cls) => { body.path(key, d, cls); };
        body.put("css", `<style>.jp-pants{stroke-width:${w(9)}px}.jp-arm{stroke-width:${w(7)}px}.jp-body{stroke-width:${w(3)}px}.jp-shoe{stroke-width:${w(6.6)}px}</style>`);
        limb("l1", seg(23, 25, 27), "jp-pants"); limb("l2", seg(24, 26, 28), "jp-pants");
        for (const i of [27, 28]) body.path("shoe" + i, line3([at(...J[i]), at(J[i][0] * 1.06, J[i][1] - 1.4, 3)]), "jp-shoe");
        limb("neck", line3([at(0, J[11][1]), at(0, J[11][1] + 9)]), "jp-arm");
        body.path("torso", line3([at(10.5, J[11][1] + 2), at(-10.5, J[11][1] + 2), at(-7.6, J[23][1] - 3), at(7.6, J[23][1] - 3)]) + "Z", "jp-body");
        limb("a1", seg(11, 13, 15), "jp-arm"); limb("a2", seg(12, 14, 16), "jp-arm");
        body.put("head", () => ball([0, 0, 1.6], 8, "hair") + ball([0, 0, -1.4], 6.9, "skin"), move(at(...J[0])));
        const up = J[13][1] > J[11][1];
        body.path("line", line3([at(-34, J[11][1]), at(34, J[11][1])]), `jp-level ${up ? "ok" : ""}`);
        body.path("bones", seg(15, 13, 11, 12, 14, 16) + seg(11, 23, 25, 27) + seg(12, 24, 26, 28) + seg(23, 24), "jp-bone");
        for (const i of [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]) body.put("j" + i + (up && (i === 13 || i === 14)), () => ball([0, 0, 0], i === 13 || i === 14 ? 3.2 : 2.2, i === 13 || i === 14 ? (up ? "ok" : "red") : "blue"), move(at(J[i][0], J[i][1], 4)));
        body.end();
        // 歷次紀錄：最右邊是這一次
        [...past, counter.count].forEach((v, i) => { const h = Math.max(0.6, Math.round(v * 0.6)); chart.put(`c${i}-${h}`, () => S(box(-66 + i * 13, 76, 9.6, 9.6, 1.6, h, 0.8), i === 5 ? "sc-gold" : "sc-deep", { tone: "hi" })); }); chart.end();
      },
      note: () => (t >= 60 ? `時間到，這次 ${counter.count} 下，已加入左前方的歷次紀錄。` : `剩 ${Math.ceil(60 - t)} 秒，計次 ${counter.count} 下。${mode === "low" ? "手肘沒有高過肩膀，所以不計次。" : counter.up ? "手肘高過肩膀，等手放下就加一。" : ""}`),
    };
  },
});

/* ---------- 4. 點餐網站 ---------- */
Scenes.add("order", {
  ask: "切換顧客身分",
  label: "立體點餐台：從平板上的菜單選餐，放進購物車托盤，結帳後印出收據並存進歷史訂單。",
  modes: [["guest", "一般顧客", "照原價結帳"], ["member", "會員", "套用會員優惠"]],
  source: "示意動畫：餐點、價格和九折都是示範，流程和網站相同。",
  warm: 2.4,
  fit: (k) => [...k.boxCorners({ x: -170, y: -100, w: 340, d: 200 }, -17, 0), [70, -80, 72]],
  build({ P, k, M, S, L, box, paint, quad, dots, range, pane, base, ball, line3, move, still, live }) {
    const MENU = [["牛肉麵", 120, "soup"], ["炒飯", 80, "rice"], ["水餃", 70, "dump"], ["紅茶", 30, "tea"], ["布丁", 40, "pud"], ["沙拉", 60, "leaf"]], rand = M.random(8);
    const cell = (i) => [-140 + (i % 3) * 38, -44 + Math.floor(i / 3) * 42];
    const plate = (r = 12) => S(k.cylinder(0, 0, r * 0.62, 0, 1.2, P, 24), "sc-white") + S(k.cylinder(0, 0, r, 1.2, 1.4, P, 30), "sc-white", { tone: "hi" });
    const dish = {
      soup: () => S(k.cylinder(0, 0, 8, 0, 2, P, 26), "rd-siren") + S(k.cylinder(0, 0, 11, 2, 6, P, 30), "rd-siren", { tone: "hi" }) + paint([...Array(24)].map((_, i) => [9.4 * Math.cos((i * Math.PI) / 12), 9.4 * Math.sin((i * Math.PI) / 12)]), 8, "fd-soup") + [[-3, 2], [3, -3], [2, 4]].map(([x, y]) => S(box(x - 2, y - 1.6, 4.6, 3.4, 8, 1.4, 0.6), "fd-beef")).join(""),
      rice: () => plate() + S(k.cylinder(0, 0, 8.4, 2.6, 2.6, P, 24), "fd-rice") + S(k.cylinder(0, 0, 6, 5.2, 2.4, P, 20), "fd-rice") + dots([[-3, 0, 7.8], [2, 2, 7.8], [1, -3, 7.8], [4, -1, 7.8]], 1.3, "mid"),
      dump: () => plate() + [[-5, -4], [4, -5], [-6, 4], [1, 0.5], [6, 4]].map(([x, y]) => ball([x, y, 5], 3.2, "cream")).join(""),
      tea: () => S(k.cylinder(0, 0, 5.6, 0, 15, P, 24), "fd-tea", { tone: "hi" }) + S(k.cylinder(0, 0, 6.2, 15, 1.6, P, 24), "sc-white", { tone: "hi" }) + S(k.cylinder(1.6, 0, 0.8, 16.6, 7, P, 8), "rd-siren"),
      pud: () => plate(10) + S(k.cylinder(0, 0, 6.4, 2.6, 6, P, 24), "sc-gold", { tone: "hi" }) + S(k.cylinder(0, 0, 5.8, 8.6, 1.4, P, 24), "fd-beef"),
      leaf: () => S(k.cylinder(0, 0, 7, 0, 2, P, 24), "rd-wood") + S(k.cylinder(0, 0, 10.6, 2, 5, P, 28), "rd-wood", { tone: "hi" }) + [[-4, -3], [3, -4], [-3, 4], [4, 3], [0, 0]].map(([x, y]) => ball([x, y, 8], 4, "leaf")).join("") + ball([2, 5, 10], 2.2, "red"),
    };
    const small = (i) => { const [x, y] = cell(i); return `<g transform="${move([x, y, 11.6])}">${dish[MENU[i][2]]()}</g>`; };
    still(base({ x: -170, y: -100, w: 340, d: 200, r: 8 }, "rd-wood") + S(box(-166, -70, 126, 100, 0, 6, 6, 0.8), "rd-head", { tone: "hi" }) + paint(quad(-160, -64, -46, 24), 6, "or-screen") + range(0, 5, 1).map((i) => { const [x, y] = cell(i); return S(box(x - 17, y - 18, 34, 38, 6, 0.8, 3), "sc-white") + S(box(x - 11, y + 13.4, 22, 3.6, 6.8, 0.5, 1), "sc-gold"); }).join("") + range(0, 5, 1).sort((a, b) => cell(a)[0] + cell(a)[1] - cell(b)[0] - cell(b)[1]).map((i) => { const [x, y] = cell(i); return `<g transform="${move([x, y - 3, 6.8])}">${dish[MENU[i][2]]()}</g>`; }).join("") +
      // 收銀機
      S(box(62, -84, 72, 52, 0, 14, 4, 0.8), "rd-steel", { tone: "hi" }) + L(k.sideSeam({ x: 62, y: -84, w: 72, d: 52, r: 4 }, 8, P), "mid") + S(box(92, -84, 10, 10, 14, 10, 1), "rd-steel") + S(box(66, -80, 62, 6, 22, 40, 2, 0.6), "rd-head", { tone: "hi" }) + pane("y", -73.9, 69, 125, 25, 58, "or-pos") + S(box(108, -62, 20, 18, 14, 9, 2, 0.6), "sc-white", { tone: "hi" }) + paint(quad(111, -47, 125, -45.4), 23, "rd-shadow") +
      range(0, 11, 1).map((i) => S(box(70 + (i % 4) * 8, -62 + Math.floor(i / 4) * 8, 6, 6, 14, 2, 1), i === 11 ? "sc-gold" : "sc-white")).join("") + S(box(108, 22, 48, 62, 0, 3, 3, 0.6), "rd-head") + S(k.cylinder(-128, 66, 8, 0, 14, P, 24, 0.5), "sc-white", { tone: "hi" }) + [[-3, -2], [2, -3], [3, 2], [-1, 3]].map(([a, b]) => S(k.cylinder(-128 + a, 66 + b, 0.8, 14, 17, P, 8), "rd-siren")).join("") + S(box(-104, 56, 30, 18, 0, 5, 2, 0.5), "sc-gold", { tone: "hi" }) + S(box(-99, 60, 20, 10, 5, 2.4, 1.4), "sc-white"));
    const paper = live(), tray = live(), fly = live(), bars = live();
    let mode = "guest", t = 0, picks = [], n = 0, history = [], cost = { sum: 0, pay: 0 };
    const EACH = 0.95, HOP = 0.7, CART = [2, 50];
    const seat = (i) => [CART[0] - 16 + (i % 2) * 30, CART[1] - 13 + Math.floor(i / 2) * 27];
    const paid = () => picks.length * EACH + 0.7;
    const start = () => { t = 0; n++; const m = 2 + Math.floor(rand() * 3); picks = [0, 1, 2, 3, 4, 5].sort(() => rand() - 0.5).slice(0, m); cost = M.bill(picks.map((i) => MENU[i][1]), mode === "member"); };
    return {
      reset(m) { mode = m; n = 0; history = []; start(); },
      step(dt) { t += dt; if (t > paid() + 3.4) { history = [...history, n].slice(-6); start(); } },
      draw() {
        const end = t - paid(), slide = Math.max(0, Math.min(1, (end - 1.2) / 0.9)), away = [slide * 60, slide * 50, 0], fade = 1 - slide;
        tray.put("tray", () => S(box(CART[0] - 38, CART[1] - 32, 76, 62, 0, 3, 6, 0.8), "or-tray", { tone: "hi" }) + L(k.planOutline({ x: CART[0] - 34, y: CART[1] - 28, w: 68, d: 54, r: 4 }, 3, P), "mid"), move(away), fade);
        picks.map((i, j) => [i, j]).sort((a, b) => seat(a[1])[0] + seat(a[1])[1] - seat(b[1])[0] - seat(b[1])[1]).forEach(([i, j]) => {
          const f = (t - j * EACH) / HOP; if (f < 1) return; const [x, y] = seat(j); tray.put(`d${n}-${j}`, dish[MENU[i][2]], move([x + away[0], y + away[1], 3]), fade);
        }); tray.end();
        picks.forEach((i, j) => {
          const f = (t - j * EACH) / HOP; if (f <= 0 || f >= 1) return;
          const [x0, y0] = cell(i), [x1, y1] = seat(j); fly.put(`f${n}-${j}`, dish[MENU[i][2]], move([x0 + (x1 - x0) * f, y0 - 3 + (y1 - y0 + 3) * f, 6.8 - 3.8 * f + Math.sin(f * Math.PI) * 44]));
          bars.path("tap", k.onTop(quad(x0 - 17, y0 - 18, x0 + 17, y0 + 20), 7, P, true), "sc-found ok", 1 - f);
        }); fly.end();
        // 收銀機螢幕：小計長條；會員的折扣用粉色標出
        const got = picks.filter((_, j) => t > j * EACH + HOP).reduce((s, i) => s + MENU[i][1], 0), w = (v) => (v / 340) * 50, row = (x0, x1, z) => line3([[x0, -73.8, z], [x1, -73.8, z], [x1, -73.8, z + 9], [x0, -73.8, z + 9]]) + "Z";
        bars.path("sum", row(72, 72 + w(got), 44), "or-sum");
        if (end > 0) { bars.path("pay", row(72, 72 + w(cost.pay), 30), "or-pay"); if (cost.pay < cost.sum) bars.path("off", row(72 + w(cost.pay), 72 + w(cost.sum), 30), "or-off"); }
        bars.end();
        const rows = (y0, len) => range(4, len - 3, 4).map((v, i) => L(line3([[112.6, y0 + v, 23.2], [i % 2 ? 119 : 123.4, y0 + v, 23.2]]), "mid")).join("");
        // 歷史訂單：一張一張疊起來
        history.forEach((h, i) => paper.put("h" + h, () => S(box(114 + (h % 3), 30 + (h % 2) * 2, 34, 44, 3 + 0, 1.2, 0.6), "sc-white", { tone: "hi" }) + range(37, 66, 6).map((y) => L(k.lineOnTop([120, y], [142, y], 4.2, P), "lo")).join(""), move([0, 0, i * 1.6])));
        const out = Math.max(0, Math.min(1, end / 0.8)); // 印收據
        if (out > 0) {
          const fall = Math.max(0, Math.min(1, (end - 2) / 0.9)), len = Math.max(1, Math.round(out * 22));
          paper.put(`r${n}-${len}`, () => S(box(111, -45, 14, len, 22, 1, 0.3), "sc-white", { tone: "hi" }) + rows(-45, len), move([fall * 12, fall * 88, Math.sin(fall * Math.PI) * 24 - fall * 14]));
        }
        paper.end();
      },
      note() {
        const got = picks.filter((_, j) => t > j * EACH + HOP);
        if (t < paid()) return got.length ? `購物車 ${got.length} 項：${got.map((i) => MENU[i][0]).join("、")}，小計 ${got.reduce((s, i) => s + MENU[i][1], 0)} 元。` : "從菜單選餐。";
        return `第 ${n} 筆訂單，${mode === "member" ? `小計 ${cost.sum} 元，會員九折後 ${cost.pay} 元` : `共 ${cost.sum} 元`}。收據存進歷史訂單。`;
      },
    };
  },
});

/* ---------- 5. 跟車機器人 ---------- */
Scenes.add("robot", {
  ask: "切換行車情境",
  label: "立體測試跑帶：後車用超音波測量和前車的距離，自動調整車速；前車太慢時會變換車道超過去。",
  modes: [["follow", "跟車", "前車快慢都保持距離"], ["pass", "變換車道", "前車太慢就超車"]],
  source: "示意動畫：距離和車速是模型上的格數，不是實際測量值。",
  warm: 2.5,
  fit: (k) => [...k.boxCorners({ x: -185, y: -88, w: 370, d: 176 }, -17, 0), [-120, -78, 58]],
  build({ P, k, M, S, box, paint, quad, range, pane, base, ball, line3, move, still, live }) {
    const LANE = 30, Z = 14;
    still(base({ x: -185, y: -88, w: 370, d: 176, r: 8 }, "rd-walk") + [-150, -50, 50, 150].map((x) => S(box(x - 5, -58, 10, 8, 0, 8, 1), "rd-steel") + S(box(x - 5, 47, 10, 8, 0, 6, 1), "rd-steel")).join("") + S(k.slabOf({ x: -174, y: -58, w: 348, d: 116, r: 3 }, 6, 8, P, 6, 0.8), "rd-steel", { tone: "hi" }) + paint(quad(-168, -52, 168, 52), Z, "rd-asphalt") +
      [-51, 50].map((y) => paint(quad(-168, y, 168, y + 1), Z, "rd-white")).join(""));
    const belt = live(), wave = live(), cars = live();
    // 前緣：滾筒、護欄、儀表
    still(S(box(-150, 66, 46, 18, 0, 3, 2, 0.6), "rd-head") + S(box(-148, 70, 42, 5, 3, 20, 2, 0.6), "rd-pcb", { tone: "hi" }) + pane("y", 75.1, -144, -110, 7, 20, "rb-lcd"));
    const lcd = live();
    const wheel = (x, y) => S(box(x - 6, y - 2.2, 12, 4.4, 0, 11, 2.4, 0.4), "rd-tyre", { tone: "hi" });
    const robot = (tint, me) => {
      const o = [paint(quad(-22, -15, 22, 15), 0, "rd-shadow"), wheel(-12, -13), wheel(12, -13), S(box(-20, -11, 40, 22, 5, 2.4, 3, 0.4), `rd-car t${tint} sc-crate`, { tone: "hi" }), S(box(-18, -7, 14, 14, 7.4, 6, 1), "rd-head"), S(box(-2, -9, 17, 18, 7.4, 1.6, 0.8), "rd-pcb", { tone: "hi" }), S(box(1, -6, 6, 5, 9, 2, 0.4), "rd-chip"), S(box(8, 1, 5, 6, 9, 3, 0.4), "rd-steel")];
      o.push(S(k.cylinder(-15, 0, 0.8, 13.4, 12, P, 8), "rd-steel"), ball([-15, 0, 26.4], 1.6, "blue"));
      if (me) o.push(S(box(15.4, -9, 2.4, 18, 8, 9, 1), "rd-pcb", { tone: "hi" }), ...[-4.4, 4.4].map((y) => `<path class="rb-eye" d="${k.sideRing([18, y, 12.6], 3.2, "x", P)}"/><path class="rb-eye in" d="${k.sideRing([18, y, 12.6], 1.7, "x", P)}"/>`));
      else o.push(...[-7, 7].map((y) => ball([19.6, y, 8.4], 1.5, "sun")));
      o.push(wheel(-12, 13), wheel(12, 13)); return o.join("");
    };
    let mode = "follow", s = M.followCar(mode), roll = 0, t = 0;
    return {
      reset(m) { mode = m; s = M.followCar(m); },
      step(dt) { t += dt; roll = (roll + s.v * dt) % 30; s.step(dt); },
      draw() {
        // 跟著後車的視角：車在原地，路面往後捲
        const X = -62, lead = X + s.lead - s.me, y = (l) => LANE - 4 - l * (LANE * 2 - 8);
        belt.path("dash", range(-168, 168, 30).map((x) => { const a = Math.max(-168, x - roll), b = Math.min(168, x - roll + 16); return b > a ? k.onTop(quad(a, -0.8, b, 0.8), Z, P, true) : ""; }).join(""), "rd-white");
        belt.path("tick", range(-168, 198, 15).map((x) => { const v = x - (roll % 15); return v > -168 && v < 168 ? k.lineOnTop([v, 53], [v, 57], Z, P) + k.lineOnTop([v, -57], [v, -53], Z, P) : ""; }).join(""), "pcb-rib"); belt.end();
        const me = y(s.lane), same = Math.abs(s.lane) < 0.5 && s.gap > -10 && s.gap < 130;
        if (same) for (let i = 0; i < 3; i++) { // 超音波：打到前車再彈回來
          const f = (t * 1.3 + i / 3) % 1, out = f < 0.5, d = (out ? f * 2 : 2 - f * 2) * Math.max(4, s.gap);
          const arc = [...Array(9)].map((_, j) => { const a = ((j - 4) / 4) * 0.62; return [X + 19 + (d + 3) * (out ? Math.cos(a) : 1 / Math.cos(a) * 0.96), me + (d + 7) * Math.sin(a) * 0.9, Z + 12]; });
          wave.path("u" + i, line3(arc), `rb-wave ${out ? "" : "back"}`, 0.9 - Math.abs(f - 0.5) * 0.7);
        }
        if (same) wave.path("gap", line3([[X + 20, me + 17, Z + 0.4], [lead - 20, me + 17, Z + 0.4]]) + line3([[X + 20, me + 13, Z + 0.4], [X + 20, me + 21, Z + 0.4]]) + line3([[lead - 20, me + 13, Z + 0.4], [lead - 20, me + 21, Z + 0.4]]), "rb-gap"); wave.end();
        const fade = Math.max(0, Math.min(1, (166 - Math.abs(lead)) / 28)), list = [["me", X, me, () => robot(0, true), 1]];
        if (fade > 0) list.push(["lead" + s.pass, lead, y(0), () => robot([2, 1, 4, 3][s.pass % 4], false), fade]);
        list.sort((a, b) => a[1] + a[2] - b[1] - b[2]).forEach(([key, x, yy, html, a]) => cars.put(key, html, move([x, yy, Z]), a)); cars.end();
        const f = Math.max(0, Math.min(1, s.gap / 90)), row = (z, v) => line3([[-142, 75.2, z], [-142 + 30 * v, 75.2, z], [-142 + 30 * v, 75.2, z + 4], [-142, 75.2, z + 4]]) + "Z";
        lcd.path("v", row(14, s.v / 70), "rb-bar"); if (same) lcd.path("g", row(8.6, f), "rb-bar gap"); lcd.end();
      },
      note() {
        const v = Math.round(s.v), g = Math.round(s.gap), turning = Math.abs(s.aim - s.lane) > 0.05;
        if (mode === "pass") return turning ? (s.aim ? "前車太慢，往旁邊車道切過去。" : "已經超過前車，切回原車道。") : s.lane > 0.5 ? `在旁邊車道超車，車速 ${v}。` : s.gap < 90 ? `量到前車距離 ${g}，車速 ${v}。` : `前方淨空，車速 ${v}。`;
        return `距離 ${g}，目標 ${M.KEEP}，車速 ${v}。${g < M.KEEP - 5 ? "太近，減速。" : g > M.KEEP + 3 ? "太遠，加速。" : "距離剛好。"}`;
      },
    };
  },
});
