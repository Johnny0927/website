/* 七篇論文的立體動畫。計算在 scene-models.js，零件在 iso-parts.js。 */

/* ---------- 1. Star Transformer：全部互連 對 星狀連線 ---------- */
Scenes.add("star", {
  ask: "切換架構",
  label: "立體城市廣場：一圈感測器圍著中央節點，線上的光點表示正在交換資料。可以切換標準 Transformer 和星狀架構。",
  modes: [["full", "標準 Transformer", "每個節點看所有節點"], ["star", "Star Transformer", "只看鄰居和中央節點"]],
  slider: { name: "拖曳增加節點", min: 6, max: 24, value: 12, unit: " 個" },
  source: "示意動畫：兩種架構每秒處理的連線數設成相同。實際延遲請看論文表 I 的數字。",
  warm: 0.9,
  fit: (k) => [...k.boxCorners({ x: -150, y: -130, w: 300, d: 260 }, -17, 0), [-146, -126, 66], [0, 0, 78]],
  build({ P, k, M, S, L, box, paint, base, building, tree, planter, bench, tower, ball, line3, still, live }) {
    const RATE = 20, TRIP = 0.4, R = 100;
    still(base({ x: -150, y: -130, w: 300, d: 260, r: 9 }, "sc-lawn") +
      paint([...Array(48)].map((_, i) => [118 * Math.cos((i * Math.PI) / 24), 118 * Math.sin((i * Math.PI) / 24)]), 0, "sc-plaza") +
      [40, 66, 92, 116].map((r) => L(k.ring(0, 0, r, 0, P, 60), "faint")).join("") +
      [...Array(24)].map((_, i) => { const a = (i * Math.PI) / 12; return L(k.lineOnTop([40 * Math.cos(a), 40 * Math.sin(a)], [116 * Math.cos(a), 116 * Math.sin(a)], 0, P), "faint"); }).join("") +
      building({ x: -146, y: -126, w: 52, d: 44, floors: 3, cls: "rd-wall-a", bays: 3, side: 3 }) + tree(78, -118, 12) + building({ x: 96, y: -126, w: 48, d: 38, floors: 2, cls: "rd-wall-c", bays: 3, side: 2 }) +
      tree(-134, -62) + tree(-60, -119, 13) + tree(134, -66, 13));
    const wires = live(), things = still(""), sky = live();
    let links = [], at = [], t = 0, mode = "full", n = 12;
    const sensor = ([x, y]) => S(k.cylinder(x, y, 5, 0, 1.6, P, 20)) + S(k.cylinder(x, y, 1.1, 1.6, 15, P, 10), "rd-steel") + S(box(x - 3.4, y - 3.4, 6.8, 6.8, 16.6, 6, 1, 0.5), "sc-white", { tone: "hi" }) + L(k.sideSeam({ x: x - 3.4, y: y - 3.4, w: 6.8, d: 6.8, r: 1 }, 18.4, P), "lo") + S(k.cylinder(x, y, 0.5, 22.6, 6, P, 8), "rd-steel") + ball([x, y, 29.4], 1.5, "blue");
    const done = () => Math.max(0, Math.min(links.length, Math.floor((t - TRIP) * RATE) + 1));
    return {
      reset(m, count) {
        mode = m; n = count; t = 0;
        at = [...Array(n)].map((_, i) => { const a = (i / n) * Math.PI * 2 + 0.13; return [R * Math.cos(a), R * Math.sin(a)]; });
        links = (mode === "full" ? M.fullLinks(n) : M.starLinks(n)).map(([a, b]) => [at[a], b < 0 ? [0, 0] : at[b]]);
        things.innerHTML = [...at.map((p) => [p[0] + p[1], sensor(p)]), [0, tower(0, 0, 0, 54)], [-1000, planter(-128, 96, 30, 8)]].sort((a, b) => a[0] - b[0]).map((a) => a[1]).join("") + tree(-138, 74, 12) + tree(-96, 116, 12) + bench(84, 112) + tree(126, 104, 12);
      },
      step(dt) { t += dt; if (t > links.length / RATE + TRIP + 2) t = 0; },
      draw() {
        const m = done(), wire = (list) => list.map(([a, b]) => line3([[...a, 0.5], [...b, 0.5]])).join("");
        wires.path("todo", wire(links.slice(m)), "sc-link");
        wires.path("done", wire(links.slice(0, m)), `sc-link on ${mode}`);
        wires.end();
        for (let i = m; i < Math.min(links.length, m + TRIP * RATE + 1); i++) {
          const f = (t - i / RATE) / TRIP, [a, b] = links[i];
          if (f > 0 && f < 1) sky.put("p" + (i % 24), () => ball([0, 0, 0], 2.6, "sun"), k.translateAlong(P, [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, 2.6]));
        }
        const rest = t - links.length / RATE - TRIP; // 一輪結束：中央節點往上回傳
        if (rest > 0) for (let i = 0; i < 3; i++) { const f = (rest * 0.8 + i / 3) % 1; sky.path("w" + i, k.ring(0, 0, 8 + f * 44, 66, P, 40), "sc-wave", (1 - f) * Math.min(1, rest * 3)); }
        sky.end();
      },
      note() {
        const m = done(), other = mode === "full" ? n * 2 : (n * (n - 1)) / 2;
        return m < links.length ? `這一輪處理了 ${m}／${links.length} 條連線。` : `一輪完成，共 ${links.length} 條連線。換成${mode === "full" ? "星狀架構只要" : "標準架構要"} ${other} 條。`;
      },
    };
  },
});

/* ---------- 2. GC-CET：大樓擋住直線，靠牆面反射；通道圖分三步變清楚 ---------- */
Scenes.add("gccet", {
  ask: "切換估測步驟",
  label: "立體街區：基地台的直線訊號被大樓擋住，改由對面牆上的反射面板轉給行人手機。前方兩塊面板顯示真實通道和目前的估測。",
  modes: [["ls", "1 LS 初估", "只看單一格，雜訊多"], ["multi", "2 多尺度", "大小視窗一起看"], ["global", "3 全域修正", "整張圖一起修正"]],
  source: "示意動畫。論文模擬結果：10×10 天線時，NMSE 比 LXMERT 基準低 2.47 dB。",
  warm: 1.4,
  fit: (k) => [...k.boxCorners({ x: -170, y: -125, w: 340, d: 250 }, -17, 0), [-140, -60, 82], [20, -118, 66]],
  build({ P, k, M, S, box, paint, quad, range, pane, base, building, tree, planter, bench, tower, ball, person, heat, line3, still, live }) {
    const BS = [-140, -60, 62], IRS = [70, -70, 30], UE = [112, 94, 16], CELL = 5, Y = 112.2;
    const board = (x) => S(box(x + 6, 107, 3, 4, 2.6, 9, 0.4), "rd-steel") + S(box(x + 41, 107, 3, 4, 2.6, 9, 0.4), "rd-steel") + S(box(x - 3, 106, 56, 6, 10, 56, 1, 0.5), "rd-head", { tone: "hi" });
    still(base({ x: -170, y: -125, w: 340, d: 250, r: 8 }) + S(k.slabOf({ x: -166, y: -121, w: 332, d: 156, r: 6 }, 0, 2.6, P, 6, 0.6), "rd-walk") + S(k.slabOf({ x: -166, y: 78, w: 332, d: 43, r: 6 }, 0, 2.6, P, 6, 0.6), "rd-walk") +
      paint(quad(-169, 36, 169, 77), 0, "rd-asphalt") + range(-160, 150, 24).map((x) => paint(quad(x, 55.6, x + 12, 57), 0, "rd-white")).join("") +
      building({ x: 14, y: -118, w: 112, d: 44, floors: 3, cls: "rd-wall-a", bays: 6, side: 3, tank: true }) +
      S(box(36, -74, 68, 2.4, 13, 36, 0.8), "rd-steel", { tone: "hi" }) + range(0, 49, 1).map((i) => pane("y", -71.5, 40 + (i % 10) * 6, 45.2 + (i % 10) * 6, 16 + Math.floor(i / 10) * 6, 21.2 + Math.floor(i / 10) * 6, "sc-irs")).join("") +
      tree(-90, -106) + tree(-50, -100, 13) + tree(148, -100, 13) + tower(BS[0], BS[1], 2.6, 58) + tree(-150, 8, 12));
    const beam = live();
    still(building({ x: -46, y: -34, w: 54, d: 48, floors: 4, cls: "rd-wall-b", bays: 3, side: 3 }) + tree(40, 10, 12) + tree(90, 14, 12) + planter(110, 12, 34, 8) + board(-152) + board(-82) + person(UE[0], UE[1], 2.6, "t2", true) + bench(20, 104) + tree(60, 108, 11) + tree(152, 104, 12));
    const screen = live(), rand = M.random(5);
    const face = (x0, x1, z0, z1) => line3([[x0, Y, z0], [x1, Y, z0], [x1, Y, z1], [x0, Y, z1]]) + "Z";
    const cells = (key, x, values) => heat("y", Y, x, 63, CELL, 10, values, 0).forEach((d, i) => screen.path(key + i, d, `heat h${i}`));
    let mode = "ls", t = 0, seen, goal, now, tick = 0;
    const listen = () => { seen = M.noisy(rand); goal = mode === "ls" ? seen : mode === "multi" ? M.multiScale(seen) : M.globalFix(seen); };
    return {
      reset(m) { mode = m; t = 0; tick = 0; listen(); now ||= [...seen]; },
      step(dt) { t += dt; tick += dt; if (tick > 1.3) { tick = 0; listen(); } now = now.map((v, i) => v + (goal[i] - v) * Math.min(1, dt * 5)); },
      draw() {
        const go = (a, b, f) => a.map((v, i) => v + (b[i] - v) * f), hop = [0, 1, 2, 3];
        beam.path("b1", line3([BS, IRS]), "sc-ray"); beam.path("b2", line3([IRS, UE]), "sc-ray");
        beam.path("b0", line3([[BS[0], BS[1], 50], [-46, -10, 34]]), "sc-ray cut");
        for (const i of hop) {
          const f = (t * 0.55 + i / 4) % 1, p = f < 0.6 ? go(BS, IRS, f / 0.6) : go(IRS, UE, (f - 0.6) / 0.4);
          beam.put("s" + i, () => ball([0, 0, 0], 3, "sun"), k.translateAlong(P, p));
          beam.put("x" + i, () => ball([0, 0, 0], 2.4, "red"), k.translateAlong(P, go([BS[0], BS[1], 50], [-46, -10, 34], f)), 1 - f);
        }
        beam.end();
        cells("t", -149, M.channel); cells("e", -79, now);
        if (mode === "multi") { // 兩種大小的視窗掃過整張圖
          const s = Math.floor(t * 5) % 16, c = s % 4, r = Math.floor(s / 4);
          screen.path("w1", face(-79 + c * 10, -64 + c * 10, 48 - r * 10, 63 - r * 10), "sc-win");
          screen.path("w2", face(-79 + (c % 2) * 25, -54 + (c % 2) * 25, 38 - (r % 2) * 25, 63 - (r % 2) * 25), "sc-win big");
        }
        if (mode === "global") { // 每一格都接到 [CLS]
          const r = Math.floor(t * 7) % 10;
          screen.path("c", range(0, 9, 1).map((i) => line3([[-76.5 + i * 5, Y, 60.5 - r * 5], [-54, 109, 78]])).join(""), "sc-cls");
          screen.put("cube", () => S(box(-59, 104, 10, 10, 72, 10, 1.4, 0.5), "sc-gold", { tone: "hi" }));
        }
        screen.end();
      },
      note: () => ({ ls: "左邊是真實通道，右邊是初估：每一格各自估，雜訊很明顯。", multi: "右邊用大小兩種視窗一起看，鄰近的格子互相幫忙，雜訊變少。", global: "所有格子匯整到 [CLS]，再修正整張圖，和左邊最接近。" })[mode],
    };
  },
});

/* ---------- 3. 停車場：三種框法 ---------- */
Scenes.add("parking", {
  ask: "切換框法",
  label: "立體戶外停車場：兩排斜停的車緊鄰彼此。偵測框會先出現候選，再依規則刪除，最後標出漏掉的車。",
  modes: [["hbb", "水平框＋NMS", "框太大，容易誤刪"], ["obb", "旋轉框＋NMS", "擠在一起仍會漏"], ["one", "本論文做法", "一輛車對一個框"]],
  source: "示意動畫，重疊門檻設為 0.2。論文模擬結果：召回率從 78.5% 提高到 95.1%。",
  warm: 6.4,
  fit: (k) => [...k.boxCorners({ x: -172, y: -112, w: 344, d: 224 }, -17, 0), [-160, -100, 62]],
  build({ P, k, M, S, box, paint, quad, range, pane, base, obox, tree, planter, camera, poly, still, live }) {
    const lot = M.parking(k.iso, P), [LEN, WID] = M.CAR, T = M.HEADING, cos = Math.cos(T), sin = Math.sin(T);
    const off = (c, a, b) => [c.x + a * cos - b * sin, c.y + a * sin + b * cos];
    const car = (c) => {
      const part = (a, l, w, z, h, r = 1.6) => { const [x, y] = off(c, a, 0); return obox(x, y, l, w, T, z, h, r); };
      const lamp = (b) => k.pointsAt([[...off(c, LEN / 2 - 0.4, b), 6]], P).map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.3"/>`).join("");
      return `<g class="rd-car t${c.tint}">${poly([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [...off(c, a * 18, b * 9), 0]), "rd-shadow")}${S(part(0, 30, 15.4, 0, 3), "rd-tyre")}${S(part(0, LEN, WID, 2.4, 6.4, 2), "rd-body", { tone: "hi" })}${S(part(-2, 20, 14, 8.8, 5.2, 2.4), "rd-window")}${S(part(-2.6, 15.6, 13, 14, 1.2, 2.4), "rd-body")}</g>`;
    };
    const pole = (x, y, h) => S(k.cylinder(x, y, 4, 0, 1.4, P, 20)) + S(k.cylinder(x, y, 1.3, 1.4, h, P, 12), "rd-steel");
    const stalls = (y) => range(0, 14, 1).map((i) => { const x = -146 + i * 20.4, c = { x, y }; return paint([off(c, -19, -0.5), off(c, 19, -0.5), off(c, 19, 0.5), off(c, -19, 0.5)], 0, "rd-white"); }).join("");
    still(base({ x: -172, y: -112, w: 344, d: 224, r: 8 }) + paint(quad(-166, -84, 166, 106), 0, "rd-asphalt") + stalls(-50) + stalls(44) +
      [-90, 0, 90].map((x) => paint([[x - 12, -4], [x + 4, -4], [x + 4, -8], [x + 13, -3], [x + 4, 2], [x + 4, -2], [x - 12, -2]], 0, "rd-white")).join("") +
      planter(-160, -104, 90, 10) + planter(-50, -104, 90, 10) + planter(60, -104, 96, 10) + tree(-164, -92, 13) + tree(-58, -98, 13) + tree(50, -98, 13) + tree(162, -96, 13) + pole(-160, -76, 34) + camera(-153, -76, 35.4) +
      [...lot.cars].sort((a, b) => a.x + a.y - b.x - b.y).map(car).join("") + pole(-160, 98, 30) + S(box(-170, 96, 20, 4, 31, 2, 0.6), "rd-head") +
      S(box(130, 86, 18, 16, 0, 2, 1)) + S(box(132, 88, 14, 12, 2, 15, 1, 0.5), "rd-wall-c", { tone: "hi" }) + pane("y", 100, 134.5, 143.5, 8, 14, "rd-glass") + pane("x", 146, 90, 98, 8, 14, "rd-glass") + S(box(130.6, 86.6, 17, 15, 17, 1.6, 1), "rd-awning") +
      S(box(153, 92, 4, 4, 0, 10, 0.6), "rd-siren") + S(box(154, 68, 2, 26, 9, 1.6, 0.4), "sc-white"));
    const over = live();
    const plans = { hbb: M.nms(lot.hbb, M.NMS_LIMIT), obb: M.nms(lot.obb, M.NMS_LIMIT), one: lot.one.map((keep) => ({ keep, gone: [] })) };
    const d = (b) => k.pathOf(b.poly, true);
    let mode = "hbb", t = 0, steps = [], found, APPEAR = 1.4, GAP = 0.16;
    const settled = () => APPEAR + steps.length * GAP;
    return {
      reset(m) { mode = m; t = 0; steps = plans[m]; found = new Set(steps.map((s) => s.keep.car)); APPEAR = m === "one" ? 0.2 : 1.4; GAP = 3 / steps.length; },
      step(dt) { t += dt; if (t > settled() + 4) t = 0; },
      draw() {
        const at = (t - APPEAR) / GAP;
        steps.forEach((s, i) => {
          if (at < i) { if (mode !== "one") [s.keep, ...s.gone].forEach((b, j) => over.path(`c${i}-${j}`, d(b), "det cand", Math.min(1, Math.max(0, (t - (i / steps.length) * 0.9) * 3)))); return; }
          s.gone.forEach((b, j) => { const a = 1 - (at - i) / 4; if (a > 0) over.path(`c${i}-${j}`, d(b), b.car === s.keep.car ? "det cand" : "det gone", a); });
          over.path(`k${i}`, d(s.keep), "det keep");
        });
        if (t > settled()) lot.cars.forEach((c, i) => {
          if (found.has(i)) return;
          const [x, y] = k.iso([c.x, c.y, 34 + 2 * Math.sin(t * 5)], P);
          over.put("m" + i, '<path class="sc-miss" d="M0 14L-7 3A8.6 8.6 0 1 1 7 3Z"/><path class="sc-miss-mark" d="M0 -9V-2M0 1.6V2"/>', `translate(${x.toFixed(1)} ${y.toFixed(1)})`, Math.min(1, (t - settled()) * 3));
        });
        over.end();
      },
      note() {
        const all = lot.cars.length;
        if (t < APPEAR) return mode === "one" ? "每個查詢只負責一輛車。" : "每輛車先得到三個候選框。";
        if (t < settled()) return mode === "one" ? "一輛車配一個框，不用再刪。" : "留下分數最高的框，刪掉和它重疊太多的框。";
        return found.size === all ? `${all} 輛車全部找到。` : `${all} 輛車只找到 ${found.size} 輛，漏掉 ${all - found.size} 輛。`;
      },
    };
  },
});

/* ---------- 4. Swin：視窗切斷長物件，位移後接回來 ---------- */
Scenes.add("swin", {
  ask: "切換注意力方式",
  label: "立體港口：衛星由上往下掃描，地面分成一格一格的視窗。貨船、火車和公車會被視窗邊界切斷。",
  modes: [["fixed", "固定視窗", "長物件被切斷"], ["swin", "加上位移視窗", "跨過邊界接起來"], ["all", "標準 ViT", "每一格看全部"]],
  source: "示意動畫，畫面分成 16×16 格。論文模擬結果：mAP 在 DOTA 為 78.4%、DIOR 為 74.2%。",
  warm: 6.6,
  elevation: 40,
  fit: (k) => [...k.boxCorners({ x: -156, y: -156, w: 312, d: 312 }, -17, 0), [-128, -128, 132], [-60, -110, 128]],
  build({ P, k, M, S, L, box, paint, quad, range, base, building, tree, vehicle, line3, move, still, live }) {
    const C = 18, g = (i) => -144 + i * C, span = (x0, x1, y0, y1) => { const out = []; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) out.push([x, y]); return out; };
    const items = [span(1, 8, 1, 2), span(11, 11, 6, 14), span(7, 8, 9, 9), span(2, 2, 9, 9), span(14, 14, 9, 9), span(13, 13, 6, 6), span(14, 14, 7, 7), span(13, 13, 11, 11), span(13, 13, 2, 2)];
    const crate = (x, y, z, i) => S(box(x, y, 15, 7, z, 6.4, 0.3), `rd-car t${i % 5} sc-crate`);
    const ship = () => { // 船頭朝 -x
      const o = [S(k.extrude([[g(1) + 2, -108], [g(1) + 24, -123], [g(9) - 4, -123], [g(9) - 4, -93], [g(1) + 24, -93]], 0, 9, P, { convex: true }), "sc-hull", { tone: "hi", inner: "" })];
      for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) for (let z = 0; z < ((i + j) % 3) + 1; z++) o.push(crate(g(1) + 28 + i * 16, -121 + j * 8.6, 9 + z * 6.4, i + j * 2 + z));
      o.push(S(box(g(9) - 26, -121, 13, 26, 9, 26, 1, 0.5), "sc-white", { tone: "hi" }), S(box(g(9) - 27, -123, 15, 30, 31, 2, 0.6), "sc-white"), S(k.cylinder(g(9) - 9, -108, 3, 9, 20, P, 16), "rd-siren"));
      return o.join("");
    };
    const wagon = (y, i) => S(box(g(11) + 3, y, 12, 36, 1.4, 3, 0.6), "rd-tyre") + S(box(g(11) + 2, y - 1, 14, 38, 4.4, i ? 8 : 11, 1, 0.5), `rd-car t${[2, 3, 1, 4][i]} sc-crate`, { tone: "hi" });
    const tank = (x, y) => S(k.cylinder(g(x) + 9, g(y) + 9, 8, 0, 11, P, 28), "sc-white", { tone: "hi", inner: L(k.sideArc(g(x) + 9, g(y) + 9, 8, 4, P) + k.sideArc(g(x) + 9, g(y) + 9, 8, 8, P), "lo") }) + L(k.ring(g(x) + 9, g(y) + 9, 5, 11, P, 24), "lo");
    const auto = (kind, x, y, tint) => `<g class="rd-car t${tint}" transform="${move([x, y, 0])}">${vehicle(kind, 0)}</g>`;
    const track = [0, 1].map((i) => paint(quad(g(11) + 4 + i * 9, g(5.4), g(11) + 5 + i * 9, g(15.6)), 0, "rd-shadow")).join("") + range(g(5.6), g(15.4), 7).map((y) => paint(quad(g(11) + 1.5, y, g(11) + 16.5, y + 2), 0, "sc-soil")).join("");
    still(base({ x: -156, y: -156, w: 312, d: 312, r: 8 }, "sc-lawn") + paint(quad(-154, -154, 154, g(4)), 0, "sc-sea") + [[-60, -140], [40, -136], [90, -112], [-130, -80], [110, -84]].map(([x, y]) => L(k.lineOnTop([x, y], [x + 26, y], 0, P) + k.lineOnTop([x + 8, y + 5], [x + 24, y + 5], 0, P), "faint", "sc-foam")).join("") +
      S(box(-154, g(4), 308, 5, 0, 2.2, 0.4), "sc-kerb") + paint(quad(-154, g(9) - 3, 154, g(10) + 3), 0, "rd-asphalt") + range(-150, 140, 20).map((x) => paint(quad(x, g(9) + 8.4, x + 10, g(9) + 9.6), 0, "rd-white")).join("") + track);
    const floor = live();
    const tug = S(k.extrude([[g(13), g(2) + 9], [g(13) + 5, g(2) + 3], [g(13) + 18, g(2) + 3], [g(13) + 18, g(2) + 15], [g(13) + 5, g(2) + 15]], 0, 4, P, { convex: true }), "rd-siren", { tone: "hi" }) + S(box(g(13) + 7, g(2) + 5, 7, 8, 4, 6, 0.6), "sc-white", { tone: "hi" }) + S(k.cylinder(g(13) + 15.5, g(2) + 9, 1.4, 4, 7, P, 12), "sc-dark");
    const buoys = [[60, -142], [128, -84]].map(([x, y]) => S(k.cylinder(x, y, 2.6, 0, 3, P, 16), "rd-siren") + S(k.cylinder(x, y, 0.8, 3, 5, P, 8), "sc-white")).join("");
    still(ship() + tug + buoys + [0, 1, 2, 3, 4, 5].map((i) => crate(g(2) + i * 17, g(5) - 1, 0, i) + (i % 2 ? "" : crate(g(2) + i * 17, g(5) - 1, 6.4, i + 2))).join("") + tank(13, 6) + tank(14, 7) + wagon(g(6) + 2, 0) + wagon(g(8) + 6, 1) + auto("car", g(2) + 9, g(9) + 13, 0) + auto("bus", g(8), g(9) + 13, 4) + auto("car", g(14) + 9, g(9) + 13, 2) + wagon(g(10) + 10, 2) + wagon(g(12) + 14, 3) +
      building({ x: g(1), y: g(11) + 4, w: 60, d: 52, floors: 2, cls: "rd-wall-a", bays: 4, side: 3 }) + building({ x: g(6), y: g(11) + 4, w: 62, d: 50, floors: 1, cls: "rd-wall-b", bays: 4, side: 3 }) + tank(13, 11) + tree(g(13), g(14), 12) + tree(g(14) + 8, g(15), 12) + tree(g(5) - 4, g(15), 11));
    const air = live();
    const satellite = () => S(box(-104, -99, 34, 14, 116, 1, 0.4), "rd-solar") + S(box(-68, -98, 12, 12, 110, 13, 1.4, 0.6), "sc-gold", { tone: "hi" }) + S(k.cylinder(-62, -92, 4, 123, 3, P, 18), "sc-white") + S(box(-54, -99, 34, 14, 116, 1, 0.4), "rd-solar");
    const rim = (cells, pad = 1) => { const xs = cells.map((c) => c[0]), ys = cells.map((c) => c[1]); return quad(g(Math.min(...xs)) - pad, g(Math.min(...ys)) - pad, g(Math.max(...xs) + 1) + pad, g(Math.max(...ys) + 1) + pad); };
    const cut = items.map((c) => M.pieces(c, 4, [0])), joined = items.map((c) => M.pieces(c, 4, [0, 2]));
    const order = (cells, s, side) => Math.max(...cells.map(([x, y]) => Math.floor((y + s) / 4) * side + Math.floor((x + s) / 4)));
    let mode = "fixed", t = 0, drift = 0; const ONE = 0.2, TWO = 0.16;
    const length = () => (mode === "all" ? 4 : mode === "swin" ? 16 * ONE + 25 * TWO : 16 * ONE) + 3.6;
    const show = (key, cells, cls, a) => floor.path(key, k.onTop(rim(cells), 0.2, P, true), `sc-found ${cls}`, a);
    return {
      reset(m) { mode = m; t = 0; },
      step(dt) { drift += dt; t += dt; if (t > length()) t = 0; },
      draw() {
        const rise = Math.sin(drift * 1.6) * 2.4;
        let win = null, s = 0;
        const a = Math.floor(t / ONE), b = Math.floor((t - 16 * ONE) / TWO);
        const lines = (shift) => range(0, 16, 4).map((i) => { const v = Math.max(0, Math.min(16, i - shift)); return line3([[g(v), g(0), 0.2], [g(v), g(16), 0.2]]) + line3([[g(0), g(v), 0.2], [g(16), g(v), 0.2]]); }).join("") + (shift ? line3([[g(14), g(0), 0.2], [g(14), g(16), 0.2]]) + line3([[g(0), g(14), 0.2], [g(16), g(14), 0.2]]) : "");
        if (mode === "all") {
          const i = Math.min(255, Math.floor((t / 4) * 256)), x = (i * 7) % 16, y = i >> 4;
          floor.path("grid", range(0, 16, 1).map((v) => line3([[g(v), g(0), 0.2], [g(v), g(16), 0.2]]) + line3([[g(0), g(v), 0.2], [g(16), g(v), 0.2]])).join(""), "sc-grid thin");
          if (t < 4) { win = [x, y, x + 1, y + 1]; floor.path("rays", range(0, 63, 1).map((j) => line3([[g(x) + 9, g(y) + 9, 0.3], [g((j % 8) * 2) + 18, g((j >> 3) * 2) + 18, 0.3]])).join(""), "sc-cls"); }
          else items.forEach((c, n) => show("o" + n, c, "ok", 1));
        } else {
          const second = mode === "swin" && t > 16 * ONE;
          s = second ? 2 : 0;
          floor.path("grid", lines(s), "sc-grid");
          if (!second && a < 16) win = [(a % 4) * 4, (a >> 2) * 4, (a % 4) * 4 + 4, (a >> 2) * 4 + 4];
          if (second && b < 25) win = [(b % 5) * 4 - 2, Math.floor(b / 5) * 4 - 2, (b % 5) * 4 + 2, Math.floor(b / 5) * 4 + 2].map((v) => Math.max(0, Math.min(16, v)));
          items.forEach((c, n) => {
            if (second && b >= order(c, 2, 5)) joined[n].forEach((p, i) => show(`o${n}-${i}`, p, "ok", 1));
            else cut[n].forEach((p, i) => { if (a >= order(p, 0, 4)) show(`o${n}-${i}`, p, cut[n].length > 1 ? "bad" : "ok", 1); });
          });
        }
        if (win) {
          const [x0, y0, x1, y1] = win.map(g), top = [-62, -92, 110 + rise], q = [[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]];
          floor.path("win", line3(q) + "Z", "sc-scan");
          air.path("ray", q.map((p, i) => line3([top, p, q[(i + 1) % 4]]) + "Z").join(""), "sc-light");
        }
        air.put("sat", satellite, move([0, 0, rise]));
        floor.end(); air.end();
      },
      note() {
        if (mode === "all") return t < 4 ? "每一格都要和全部 256 格比較，共 65,536 次。" : "看得完整，但要 65,536 次比較；4×4 視窗每層只要 4,096 次。";
        if (mode === "fixed") return t < 16 * ONE ? "只比較同一個視窗裡的格子，每層 4,096 次。" : `貨船被切成 ${cut[0].length} 段，火車 ${cut[1].length} 段，公車 ${cut[2].length} 段。`;
        return t < 16 * ONE ? "第一層：固定視窗，長物件先被切斷。" : t < 16 * ONE + 25 * TWO ? "第二層：視窗位移半格寬度，跨過原本的邊界。" : "貨船、火車、公車都接回一個完整的物件。";
      },
    };
  },
});

/* ---------- 5. 紅綠燈論文：雨夜裡的小波處理 ---------- */
Scenes.add("wave", {
  ask: "切換影像處理步驟",
  label: "立體雨夜道路：車輛來往，後方大螢幕顯示攝影機看到的畫面。車子下方的框表示有沒有被偵測到。",
  modes: [["raw", "原始畫面", "雨夜雜訊蓋過暗車"], ["bands", "小波分解", "分成低頻和邊緣"], ["clean", "去雜訊後偵測", "暗車也找得到"]],
  source: "示意動畫：螢幕畫面即時用 Haar 小波計算，不是論文的影像。",
  warm: 3,
  night: true,
  fit: (k) => [...k.boxCorners({ x: -175, y: -108, w: 350, d: 208 }, -17, 0), [-146, -86, 112]],
  build({ P, k, M, S, box, paint, quad, range, base, tree, planter, camera, vehicle, heat, line3, move, still, live }) {
    const COLS = 96, ROWS = 32, C = 2.9, X0 = -139.2, Y0 = -46.4, Z1 = 106, F = -84.2, BIG = 1.45;
    const lamp = (x, y, s) => S(k.cylinder(x, y, 3.4, 0, 1.4, P, 18)) + S(k.cylinder(x, y, 1.1, 1.4, 46, P, 10), "rd-steel") + S(box(x - 1.6, Math.min(y, y + s * 18), 3.2, 18, 47, 1.8, 0.5), "rd-steel") + S(box(x - 2.4, y + s * 14 - 4, 4.8, 8, 45.4, 1.8, 0.6), "sc-gold");
    still(base({ x: -175, y: -108, w: 350, d: 208, r: 8 }) + paint(quad(-174, -50, 174, 50), 0, "rd-asphalt") + [-1, 1].map((y) => paint(quad(-174, y - 0.5, 174, y + 0.5), 0, "rd-yellow")).join("") + [-23, 23].map((y) => range(-168, 160, 22).map((x) => paint(quad(x, y - 0.6, x + 11, y + 0.6), 0, "rd-white")).join("")).join("") +
      [-49, 48].map((y) => paint(quad(-174, y, 174, y + 1), 0, "rd-white")).join("") + tree(-162, -88, 13) + tree(162, -88, 13) +
      [-120, 0, 120].map((x) => S(box(x - 3, -92, 6, 5, 0, 14, 0.6), "rd-steel")).join("") + S(box(-144, -92, 288, 7.6, 10, 100, 1.4, 0.6), "rd-head", { tone: "hi" }) + `<path class="heat h0" d="${line3([[X0, F, Z1], [-X0, F, Z1], [-X0, F, Z1 - ROWS * C], [X0, F, Z1 - ROWS * C]])}Z"/>`);
    const film = live(), road = live(), autos = live();
    still(range(-160, 160, 40).map((x) => S(box(x - 1, 58, 2, 2, 0, 8, 0.3), "rd-steel")).join("") + S(box(-168, 57.6, 336, 1.6, 6, 3, 0.4), "rd-steel") + lamp(-110, 74, -1) + S(k.cylinder(104, 80, 3.6, 0, 1.4, P, 18)) + S(k.cylinder(104, 80, 1.3, 1.4, 38, P, 12), "rd-steel") + camera(111, 80, 38) + planter(-60, 80, 40, 9) + tree(140, 82, 12) + tree(-150, 84, 12));
    const rain = live(), rand = M.random(9);
    // 對比：車和路面在雨夜畫面上的亮度差（示意）
    const cars = [["car", 0, 12, 0, 0.55, 3, "淺色車"], ["scooter", 0, 36, 90, 0.5, 2, "機車"], ["car", 0, 36, 205, 0.27, "d", "深色車"], ["truck", 1, -36, 40, 0.6, 0, "貨車"], ["car", 1, -12, 130, 0.27, "d", "深色車"], ["car", 1, -36, 215, 0.55, 4, "淺色車"], ["bus", 0, 12, 160, 0.6, 1, "公車"]].map(([kind, way, y, s, light, tint, name], id) => ({ id, kind, way, y, s, light, tint, name, seen: 0, x: 0 }));
    const SIZE = { car: [10, 5], scooter: [6, 3], truck: [13, 5], bus: [16, 5] };
    const drops = [...Array(190)].map(() => [rand() * 350 - 175, rand() * 200 - 100, rand()]);
    let mode = "raw", wait = 0, picture = [];
    const spot = (c) => { const [w, h] = SIZE[c.kind]; return [Math.round((c.x - X0) / C - w / 2), Math.round((c.y - Y0) / C - h / 2), w, h]; };
    const inside = (c) => Math.abs(c.x) < 116;
    function shoot() {
      const img = [...Array(COLS * ROWS)].map(() => 0.1 + 0.16 * rand.normal()), own = new Uint8Array(COLS * ROWS);
      for (const c of cars) { const [x, y, w, h] = spot(c); for (let j = -1; j <= h; j++) for (let i = -1; i <= w; i++) { const px = x + i, n = (y + j) * COLS + px; if (px < 0 || px >= COLS) continue; own[n] = 1; if (i >= 0 && j >= 0 && i < w && j < h) img[n] += c.light; } }
      const clean = mode === "clean" ? M.denoise(img, COLS, ROWS) : img;
      let view = clean;
      if (mode === "bands") { const b = M.haar(img, COLS, ROWS), w = COLS / 2; view = img.map((_, n) => { const x = n % COLS, y = Math.floor(n / COLS), i = (y % 16) * w + (x % w); return y < 16 ? (x < w ? b.ll[i] / 2 : Math.abs(b.lh[i]) * 1.5) : Math.abs(x < w ? b.hl[i] : b.hh[i]) * 1.5; }); }
      picture = heat("y", F, X0, Z1, C, COLS, view, 1);
      const bg = clean.filter((_, n) => !own[n]), mean = bg.reduce((a, b) => a + b, 0) / bg.length, sd = Math.sqrt(bg.reduce((a, b) => a + (b - mean) ** 2, 0) / bg.length), line = mean + 2.3 * sd;
      for (const c of cars) { const [x, y, w, h] = spot(c); let hit = 0; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (clean[(y + j) * COLS + x + i] > line) hit++; c.seen = c.seen * 0.6 + (hit / (w * h) > 0.5 ? 0.4 : 0); }
    }
    return {
      reset(m) { mode = m; wait = 0; cars.forEach((c) => { c.seen = 0; }); },
      step(dt) {
        wait -= dt;
        for (const c of cars) { c.s = (c.s + 24 * dt) % 340; c.x = (c.way ? -1 : 1) * (c.s - 170); }
        for (const d of drops) d[2] = (d[2] + dt * 1.7) % 1;
        if (wait <= 0) { wait = 0.2; shoot(); }
      },
      draw() {
        picture.forEach((d, i) => { if (i) film.path("f" + i, d, `heat h${i}`); });
        if (mode === "bands") film.path("x", line3([[0, F, Z1], [0, F, Z1 - ROWS * C]]) + line3([[X0, F, Z1 - 16 * C], [-X0, F, Z1 - 16 * C]]), "sc-win big");
        film.end();
        for (const c of [...cars].sort((a, b) => a.x + a.y - b.x - b.y)) {
          const a = Math.max(0, Math.min(1, (170 - Math.abs(c.x)) / 22)), dir = c.way ? -1 : 1, [w, h] = SIZE[c.kind].map((v) => (v * C) / 2 + 3);
          const reach = Math.min(62, 172 - c.x * dir); // 車燈照到底板邊緣為止
          if (reach > 16) road.path("l" + c.id, k.onTop([[c.x + dir * 14, c.y - 5], [c.x + dir * reach, c.y - 5 - reach / 8], [c.x + dir * reach, c.y + 5 + reach / 8], [c.x + dir * 14, c.y + 5]], 0, P, true), "sc-headbeam", a);
          if (mode !== "bands" && inside(c)) road.path("b" + c.id, k.onTop(quad(c.x - w, c.y - h, c.x + w, c.y + h), 0.2, P, true), `sc-found ${c.seen > 0.5 ? "ok" : "bad"}`, a);
          const [ox, oy] = k.iso([0, 0, 0], P);
          autos.put("c" + c.id, () => `<g class="rd-car t${c.tint}" transform="translate(${ox} ${oy}) scale(${BIG}) translate(${-ox} ${-oy})">${vehicle(c.kind, c.way)}</g>`, move([c.x, c.y, 0]), a);
        }
        road.end(); autos.end();
        rain.path("r", drops.map(([x, y, f]) => { const z = 112 * (1 - f); return line3([[x, y, z], [x + 1.4, y + 1.4, z - 9]]); }).join(""), "sc-rain");
        rain.end();
      },
      note() {
        if (mode === "bands") return "左上是低頻的輪廓，其他三格是不同方向的邊緣和雜訊。";
        const on = cars.filter(inside), miss = on.filter((c) => c.seen <= 0.5);
        return `畫面內 ${on.length} 輛，找到 ${on.length - miss.length} 輛${miss.length ? `，漏掉${[...new Set(miss.map((c) => c.name))].join("、")}` : ""}。`;
      },
    };
  },
});

/* ---------- 6. 6G 通道估測：行人移動，反射面板跟著調整 ---------- */
Scenes.add("irs", {
  ask: "切換估測方式",
  label: "立體街道：行人沿人行道來回走，牆上的反射面板改變每一塊的相位，把訊號轉向行人。",
  modes: [["none", "每次重新估", "雜訊讓光束亂跳"], ["gru", "加上 GRU 記憶", "參考前面的狀態"]],
  source: "示意動畫。論文模擬結果：和 LSTM-Transformer 相比，NMSE 最多改善 15%，殘差最多改善 11%。",
  keys: [["k-deep", "保留的舊狀態"], ["k-gold", "採用的新量測"]],
  warm: 5,
  fit: (k) => [...k.boxCorners({ x: -170, y: -115, w: 340, d: 225 }, -17, 0), [-95, -108, 68], [-146, -50, 82]],
  build({ P, k, M, S, L, box, paint, quad, range, base, building, tree, planter, bench, tower, ball, person, heat, line3, move, still, live }) {
    const BS = [-146, -50, 62], Y = 66, CX = 0, F = -59.4, COLS = 16, rand = M.random(21);
    still(base({ x: -170, y: -115, w: 340, d: 225, r: 8 }) + S(k.slabOf({ x: -166, y: -111, w: 332, d: 88, r: 6 }, 0, 2.6, P, 6, 0.6), "rd-walk") + S(k.slabOf({ x: -166, y: 40, w: 332, d: 66, r: 6 }, 0, 2.6, P, 6, 0.6), "rd-walk") + paint(quad(-169, -22, 169, 39), 0, "rd-asphalt") + range(-160, 150, 24).map((x) => paint(quad(x, 8, x + 12, 9.4), 0, "rd-white")).join("") +
      range(-150, 150, 20).map((x) => L(k.lineOnTop([x, 40.8], [x, 105.2], 2.6, P), "faint")).join("") + building({ x: -95, y: -108, w: 190, d: 46, floors: 3, cls: "rd-wall-c", bays: 9, side: 3, tank: true }) + S(box(-51, -62, 102, 2.4, 13, 40, 0.8), "rd-steel", { tone: "hi" }) + tower(BS[0], BS[1], 2.6, 58) + tree(124, -90) + tree(148, -52, 12) + tree(-150, -96, 13));
    const wall = live(), ground = live();
    const people = live();
    still(planter(-60, 92, 50, 8) + bench(20, 93) + tree(-20, 96, 11) + tree(70, 96, 11) + tree(140, 96, 12) + S(box(-158, 78, 30, 22, 2.6, 4, 1.4, 0.5), "rd-head", { tone: "hi" }));
    const memory = live();
    let mode = "none", x = -60, v = 9, est = { h: -60, z: 1 }, seen = [], wait = 0, t = 0, power = 0, spot = -60;
    return {
      reset(m) { mode = m; est = { h: x, z: 1 }; seen = []; wait = 0; },
      step(dt) {
        t += dt; wait -= dt; x += v * dt; if (Math.abs(x) > 118) { v = -v; x = Math.sign(x) * 118; }
        if (wait <= 0) { wait = 0.2; const s = x + 26 * rand.normal(); est = mode === "gru" ? M.gru(est, s) : { h: s, z: 1 }; seen = [...seen.slice(-9), s]; }
        spot += (est.h - spot) * Math.min(1, dt * 14);
        power += (Math.exp(-(((spot - x) / 22) ** 2) / 2) - power) * Math.min(1, dt * 5);
      },
      draw() {
        // 每一行要補的相位：讓各行反射到目標的路徑同相
        const phase = [...Array(COLS * 6)].map((_, i) => { const cx = -48 + (i % COLS) * 6, d = Math.hypot(spot - cx, Y - F) + Math.hypot(BS[0] - cx, BS[1] - F); return (((d / 9) % 1) + 1) % 1; });
        heat("y", F, -48, 51, 6, COLS, phase, 0).forEach((d, i) => wall.path("p" + i, d, `phase q${i}`));
        for (let i = 0; i < 4; i++) { const f = (t * 0.7 + i / 4) % 1; wall.put("s" + i, () => ball([0, 0, 0], 3, "sun"), move([BS[0] + (CX - BS[0]) * f, BS[1] + (F - BS[1]) * f, BS[2] + (33 - BS[2]) * f])); }
        wall.path("in", line3([BS, [CX, F, 33]]), "sc-ray"); wall.end();
        ground.path("light", line3([[-48, F, 33], [spot - 13, Y, 2.8], [spot + 13, Y, 2.8], [48, F, 33]]) + "Z", "sc-light strong");
        ground.path("spot", k.ring(spot, Y, 14, 2.8, P, 32), "sc-spot");
        ground.path("dots", seen.map((s) => k.ring(Math.max(-160, Math.min(160, s)), Y + 20, 2, 2.8, P, 12)).join(""), "sc-pilot"); ground.end();
        people.put("me", () => person(0, 0, 0, "t2", true), move([x, Y, 2.6 + Math.abs(Math.sin(t * 6)) * 0.8]));
        for (let i = 0; i < 4; i++) people.path("bar" + i, (() => { const [px, py] = k.iso([x, Y, 34], P), h = 5 + i * 4; return `M${(px - 12 + i * 7).toFixed(1)} ${py.toFixed(1)}v${-h}h5v${h}Z`; })(), `sc-bar ${power > i * 0.24 + 0.08 ? "on" : ""}`);
        people.end();
        const z = mode === "gru" ? est.z : 1, H = 44, top = 6.6 + H * (1 - z);
        if (z < 1) memory.put("old" + Math.round(z * 20), () => S(box(-152, 82, 18, 14, 6.6, H * (1 - Math.round(z * 20) / 20), 1.2), "sc-deep", { tone: "hi" }));
        memory.put("new" + Math.round(z * 20), () => S(box(-152, 82, 18, 14, 6.6 + H * (1 - Math.round(z * 20) / 20), Math.max(1, (H * Math.round(z * 20)) / 20), 1.2), "sc-gold", { tone: "hi" })); memory.end();
      },
      note() { const bars = [0, 1, 2, 3].filter((i) => power > i * 0.24 + 0.08).length; return mode === "gru" ? `閘門只採用 ${Math.round(est.z * 100)}% 的新量測，光束跟得穩。訊號 ${bars} 格。` : `每次只看當下的量測，光束忽左忽右。訊號 ${bars} 格。`; },
    };
  },
});

/* ---------- 7. 鳳梨：品種、病害、嚴重度互相修正 ---------- */
Scenes.add("pine", {
  ask: "切換判斷方式",
  label: "立體鳳梨田：攝影機輪流檢查每一株，右側八根柱子是八種可能的答案，最高的就是系統的判斷，小旗子是正確答案。",
  modes: [["solo", "只看嚴重度分支", "相似的類別會搞混"], ["fuse", "三個分支互相修正", "加回品種和病害"]],
  source: "示意動畫：機率是為了說明原理而設計，不是實驗數據。論文審稿中。",
  keys: [["k-deep", "嚴重度"], ["k-pink", "病害"], ["k-gold", "品種"]],
  warm: 2.6,
  fit: (k) => [...k.boxCorners({ x: -178, y: -112, w: 356, d: 224 }, -17, 0), [-166, -100, 70], [132, -96, 88]],
  build({ P, k, M, S, L, box, paint, quad, range, base, tree, camera, poly, line3, still, live }) {
    const spots = [[-12, -16], [-104, -70], [34, 44], [-58, 44], [-58, -70]]; // 要檢查的五株
    function plant(x, y, sick) {
      const leaf = (a, r, z, w, up) => { const c = Math.cos(a), s = Math.sin(a), at = (d, side, h) => [x + c * d - s * side, y + s * d + c * side, 3 + h]; return [c + s, poly([at(1, -w * 0.6, z), at(r * 0.55, -w, z + up), at(r, 0, z + up * 0.35), at(r * 0.55, w, z + up), at(1, w * 0.6, z)], `sc-leaf ${sick && (a * 7) % 3 < 1.6 ? "sick" : ""} ${c + s > 0 ? "lit" : ""}`)]; };
      const tier = (n, r, z, w, up, o) => range(0, n - 1, 1).map((i) => leaf((i / n) * Math.PI * 2 + o, r, z, w, up)).sort((a, b) => a[0] - b[0]).map((a) => a[1]).join("");
      const hatch = [k.sideArc(x, y, 5.8, 18, P), k.sideArc(x, y, 6.4, 22, P), k.sideArc(x, y, 5.8, 26, P)].join("");
      return paint([...Array(20)].map((_, i) => [x + 13 * Math.cos((i * Math.PI) / 10), y + 13 * Math.sin((i * Math.PI) / 10)]), 3, "rd-shadow") + tier(9, 19, 1, 2.6, 9, 0.2) + tier(7, 13, 5, 2.4, 10, 0.6) +
        S(k.cylinder(x, y, 5.6, 14, 3, P, 18), "sc-pine") + S(k.cylinder(x, y, 6.4, 17, 9, P, 18), "sc-pine", { inner: L(hatch, "mid") }) + S(k.cylinder(x, y, 5.2, 26, 2.6, P, 18), "sc-pine") + tier(6, 7, 26, 1.6, 7, 0.4) + tier(4, 3.4, 29, 1.2, 9, 0.9);
    }
    const beds = [-70, -16, 44].map((y) => S(box(-170, y - 19, 226, 38, 0, 3, 5, 0.6), "sc-soilbed")).join("");
    const list = [-70, -16, 44].flatMap((y) => range(-150, 40, 46).map((x) => [x, y]));
    still(base({ x: -178, y: -112, w: 356, d: 224, r: 8 }, "sc-lawn") + S(k.cylinder(-166, -98, 4, 0, 1.6, P, 20)) + S(k.cylinder(-166, -98, 1.4, 1.6, 48, P, 12), "rd-steel") + S(box(-178, -104, 24, 14, 50, 1.4, 0.4), "rd-solar") + camera(-159, -98, 38) + tree(-110, -101, 12) + tree(-40, -102, 12) + tree(30, -100, 13) + beds);
    const ground = live();
    still(list.sort((a, b) => a[0] + a[1] - b[0] - b[1]).map(([x, y]) => plant(x, y, spots.some((s) => s[0] === x && s[1] === y))).join("") + S(box(98, -98, 52, 196, 0, 6, 4, 0.8), "rd-walk", { tone: "hi" }));
    const bars = live(), BX = 116, BY = (i) => -88 + i * 23;
    let mode = "solo", t = 0, n = 0;
    const CYCLE = 4.2, grow = (from) => Math.max(0, Math.min(1, (t - from) / 0.7)), H = 34;
    const answer = () => { const e = M.PLANTS[n]; return M.best(mode === "fuse" ? M.compensate(e.px, e.py, e.pz).map((s) => s.sum) : e.pz); };
    const block = (i, z, h, cls) => S(box(BX, BY(i), 15, 15, z, h, 1), cls, { tone: "hi" });
    return {
      reset(m) { mode = m; t = 0; n = 0; },
      step(dt) { t += dt; if (t > CYCLE) { t = 0; n = (n + 1) % M.PLANTS.length; } },
      draw() {
        const [x, y] = spots[n], e = M.PLANTS[n], parts = M.compensate(e.px, e.py, e.pz), win = answer(), ready = t > (mode === "fuse" ? 2.4 : 1.2);
        ground.path("box", k.onTop(quad(x - 21, y - 17, x + 21, y + 17), 3.2, P, true), "sc-found ok");
        ground.path("ray", line3([[-159, -95, 46], [x - 21, y + 17, 3.2], [x - 21, y - 17, 3.2], [x + 21, y - 17, 3.2]]) + "Z", "sc-light strong", 0.75 + 0.25 * Math.sin(t * 5)); ground.end();
        parts.forEach((p, i) => {
          if (ready && i === win) bars.path("win", k.onTop(quad(BX - 6, BY(i) - 3.6, BX + 27, BY(i) + 18.6), 6.2, P, true), `sc-found ${win === e.truth ? "ok" : "bad"}`, 0.72 + 0.28 * Math.cos(t * 6));
          let z = 6; const add = (key, v, from, cls) => { const h = Math.round(v * grow(from) * H * (key === "z" ? 1.6 : 1) * 4) / 4; if (h < 0.5) return; bars.put(`${key}${i}-${n}-${h}-${z}`, () => block(i, z, h, cls)); z += h; };
          add("z", p.z, 0.4, "sc-deep");
          if (mode === "fuse") { add("y", p.y, 1.1, "sc-pinkb"); add("x", p.x, 1.7, "sc-gold"); }
          if (i === e.truth) bars.put(`flag${n}-${z}`, () => S(k.cylinder(BX + 7.5, BY(i) + 7.5, 0.7, z, 22, P, 8), "rd-steel") + poly([[BX + 7.5, BY(i) + 7.5, z + 22], [BX + 24, BY(i) + 7.5, z + 17], [BX + 7.5, BY(i) + 7.5, z + 12]], "sc-flag"));
        });
        bars.end();
      },
      note() {
        const e = M.PLANTS[n], win = answer();
        if (t < (mode === "fuse" ? 2.4 : 1.2)) return "先框出一株，再算出八種答案的分數。";
        return win === e.truth ? `判斷：${M.CLASSES[win]}。答對。` : `判斷：${M.CLASSES[win]}。答錯，應該是${M.CLASSES[e.truth]}。`;
      },
    };
  },
});
