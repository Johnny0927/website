/* 立體路口：把 road-sim.js 的狀態畫出來。繪圖工具在 iso-kit.js，共用零件在 iso-parts.js。 */
(() => {
  const stage = document.getElementById("roadStage");
  if (!stage) return;
  const k = IsoKit, R = RoadSim, { HALF_X: HX, HALF_Y: HY, MAIN_W: MW, SIDE_W: SW } = R;
  const W = 780, H = 500, SPEED = 4;
  const PLATE = { x: -HX, y: -HY, w: HX * 2, d: HY * 2, r: 7 };
  const P = k.fitProjection([...k.boxCorners(PLATE, -17, 0), [-188, -139, 74], [-135, -126, 88]], W, H, { pad: 8, azimuth: 45, elevation: 35 });
  const { S, L, box, paint, quad, dots, range, base, building, tree, planter, camera, vehicle, bench } = IsoParts(P);

  /* ---------- 底座與路面 ---------- */
  function ground() {
    const o = [base(PLATE)];
    // 柏油路面
    o.push(paint(quad(-HX + 1, -MW, HX - 1, MW), 0, "rd-asphalt"), paint(quad(-SW, -HY + 1, SW, HY - 1), 0, "rd-asphalt"));
    // 標線：雙黃線、車道虛線、停止線、斑馬線
    for (const [a, b] of [[-HX + 1, -SW - 16], [SW + 16, HX - 1]]) {
      for (const y of [-0.9, 0.9]) o.push(paint(quad(a, y - 0.35, b, y + 0.35), 0, "rd-yellow"));
      for (const y of [-16, 16]) for (const x of range(a + 4, b - 12, 18)) o.push(paint(quad(x, y - 0.5, x + 9, y + 0.5), 0, "rd-white"));
    }
    for (const [a, b] of [[-HY + 1, -MW - 16], [MW + 16, HY - 1]]) for (const x of [-0.9, 0.9]) o.push(paint(quad(x - 0.35, a, x + 0.35, b), 0, "rd-yellow"));
    o.push(paint(quad(-SW - 16.5, 1.6, -SW - 14.5, MW - 1), 0, "rd-white"), paint(quad(SW + 14.5, -MW + 1, SW + 16.5, -1.6), 0, "rd-white"));
    o.push(paint(quad(-SW + 1, -MW - 16.5, -1.6, -MW - 14.5), 0, "rd-white"), paint(quad(1.6, MW + 14.5, SW - 1, MW + 16.5), 0, "rd-white"));
    for (const x0 of [-SW - 12, SW + 3]) for (const y of range(-MW + 3, MW - 5, 5.4)) o.push(paint(quad(x0, y, x0 + 9, y + 2.7), 0, "rd-white"));
    for (const y0 of [-MW - 12, MW + 3]) for (const x of range(-SW + 2.4, SW - 4, 5.4)) o.push(paint(quad(x, y0, x + 2.7, y0 + 9), 0, "rd-white"));
    // 直行箭頭
    const arrow = (cx, cy, dx, dy) => {
      const at = (f, s) => [cx + dx * f - dy * s, cy + dy * f + dx * s];
      return paint([at(-7, -0.6), at(2, -0.6), at(2, -2.4), at(7, 0), at(2, 2.4), at(2, 0.6), at(-7, 0.6)], 0, "rd-white");
    };
    for (const lane of [8.5, 23.5]) o.push(arrow(-58, lane, 1, 0), arrow(58, -lane, -1, 0));
    o.push(arrow(-10, -72, 0, 1), arrow(10, 72, 0, -1));
    // 人孔蓋
    for (const [x, y] of [[-112, 16], [96, -9], [3, 104]]) o.push(L(k.ring(x, y, 3.2, 0, P, 24), "lo"), L(k.ring(x, y, 2.1, 0, P, 20), "lo"));
    return o.join("");
  }

  /* ---------- 四個街角 ---------- */
  const GAPC = 1.5;
  const block = (sx, sy) => ({ x: sx < 0 ? -HX + 5 : SW + GAPC, y: sy < 0 ? -HY + 5 : MW + GAPC, w: HX - SW - GAPC - 5, d: HY - MW - GAPC - 5, r: 7 });
  function pavement(b) {
    const o = [S(k.slabOf(b, 0, 2.6, P, 6, 0.8), "rd-walk")];
    for (const x of range(b.x + 14, b.x + b.w - 8, 14)) o.push(L(k.lineOnTop([x, b.y + 0.8], [x, b.y + b.d - 0.8], 2.6, P), "faint"));
    for (const y of range(b.y + 14, b.y + b.d - 8, 14)) o.push(L(k.lineOnTop([b.x + 0.8, y], [b.x + b.w - 0.8, y], 2.6, P), "faint"));
    return o.join("");
  }
  /* 橫式號誌（台灣樣式，左紅、中黃、右綠） */
  const ARM_Z = 46;
  function pole(x, y) {
    return S(k.cylinder(x, y, 4, 2.6, 1.2, P, 20)) + dots([[x - 2.6, y, 3.8], [x + 2.6, y, 3.8], [x, y + 2.6, 3.8]], 0.5) +
      S(k.cylinder(x, y, 1.5, 3.8, ARM_Z + 1, P, 14), "rd-steel", { inner: L(k.sideArc(x, y, 1.5, 12, P) + k.sideArc(x, y, 1.5, 30, P), "lo") }) + S(k.cylinder(x, y, 2.1, ARM_Z + 4.8, 1, P, 14));
  }
  function signalHead(way, x, y, axis, reach) {
    // axis：橫桿延伸的方向；reach：伸出的長度（可為負）
    const o = [], lo = Math.min(0, reach), len = Math.abs(reach);
    o.push(axis === "y" ? S(box(x - 0.9, y + lo, 1.8, len, ARM_Z + 1, 1.8, 0.5), "rd-steel") : S(box(x + lo, y - 0.9, len, 1.8, ARM_Z + 1, 1.8, 0.5), "rd-steel"));
    const end = reach - Math.sign(reach) * 9, visible = way === 1 || way === 3;
    const c = axis === "y" ? [x, y + end] : [x + end, y];
    const plan = axis === "y" ? [c[0] - 2.2, c[1] - 10, 4.4, 20] : [c[0] - 10, c[1] - 2.2, 20, 4.4];
    o.push(S(box(...plan, ARM_Z - 3.4, 8, 1), "rd-head", { tone: "hi" }));
    // 看得到燈面的兩組畫三顆燈；背面的兩組畫螺絲，燈色改看路面分區框
    if (visible) ["green", "yellow", "red"].forEach((color, i) => {
      const off = (i - 1) * 6.2, face = axis === "y" ? [c[0] + 2.2, c[1] + off, ARM_Z + 0.6] : [c[0] - off, c[1] + 2.2, ARM_Z + 0.6];
      o.push(`<path class="rd-lamp" data-way="${way}" data-lamp="${color}" d="${k.sideRing(face, 2.5, axis === "y" ? "x" : "y", P)}"/>`);
    });
    return o.join("");
  }

  /* 近側街角的控制板：Arduino UNO */
  function board(x, y) {
    const z = 2.6, o = [];
    o.push(S(box(x - 5, y - 5, 58, 44, z, 2.4, 2, 0.6)));
    for (const [px, py] of [[x + 2, y + 2], [x + 46, y + 2], [x + 2, y + 32], [x + 46, y + 32]]) o.push(S(k.cylinder(px, py, 1.6, z + 2.4, 2, P, 12)));
    const t = z + 6;
    o.push(S(box(x, y, 48, 34, z + 4.4, 1.6, 1.4), "rd-pcb", { tone: "hi" }));
    o.push(S(box(x + 1, y + 6, 10, 9, t, 6, 0.4), "rd-steel"), L(k.sideSeam({ x: x + 1, y: y + 6, w: 10, d: 9, r: 0.4 }, t + 4.4, P, 2), "lo"));
    o.push(S(box(x + 1, y + 22, 9, 7, t, 5, 0.6), "rd-chip"));
    o.push(S(box(x + 14, y + 1.6, 30, 2.8, t, 4, 0.2), "rd-chip"));
    o.push(dots(range(x + 15.4, x + 43, 2.2).map((a) => [a, y + 3, t + 4]), 0.5, "hi"));
    o.push(S(box(x + 20, y + 18, 22, 5.4, t, 2.6, 0.3), "rd-chip"), L(k.ring(x + 22.4, y + 20.7, 0.8, t + 2.6, P, 10), "lo"));
    o.push(S(k.cylinder(x + 15.6, y + 11, 1.7, t, 3, P, 14), "rd-steel"), S(k.cylinder(x + 15.6, y + 15.4, 1.7, t, 3, P, 14), "rd-steel"));
    o.push(S(box(x + 18, y + 29.6, 26, 2.8, t, 4, 0.2), "rd-chip"));
    o.push(dots(range(x + 19.4, x + 43, 2.2).map((a) => [a, y + 31, t + 4]), 0.5, "hi"));
    ["red", "yellow", "green"].forEach((c, i) => o.push(`<path class="rd-lamp" data-led="${c}" d="${k.ring(x + 33 + i * 3.6, y + 10.5, 1.2, t, P, 12)}"/>`));
    return o.join("");
  }
  const cable = (points, cls) => `<path class="rd-cable ${cls}" d="${k.pathOf(points.map((p) => k.iso(p, P)))}"/>`;

  const parked = (x, y, tint) => `<g class="rd-car t${tint}" transform="${k.translateAlong(P, [x, y, 2.6])}">${vehicle("scooter", 2)}</g>`;
  function shelter(x, y) { // 公車亭
    const o = [S(box(x, y, 40, 13, 2.6, 0.8, 0.6))];
    for (const px of [x + 3, x + 37]) o.push(S(k.cylinder(px, y + 10, 0.8, 3.4, 15, P, 10), "rd-steel"));
    o.push(bench(x + 13, y + 6), S(box(x - 1, y - 1, 42, 15, 18.4, 1.4, 1), "rd-awning"));
    o.push(S(k.cylinder(x + 46, y + 4, 0.7, 2.6, 18, P, 10), "rd-steel"), S(box(x + 42.4, y + 3.4, 7.2, 1.2, 15.6, 7.2, 0.3), "rd-sign", { tone: "hi" }));
    return o.join("");
  }
  const far = block(-1, -1), right = block(1, -1), left = block(-1, 1), near = block(1, 1);
  const corner = {
    far: pavement(far) + building({ x: -188, y: -139, w: 66, d: 62, floors: 4, cls: "rd-wall-a", bays: 4, side: 4, tank: true }) + building({ x: -112, y: -139, w: 54, d: 56, floors: 3, cls: "rd-wall-b", bays: 3, side: 3 }) + tree(-44, -96) + tree(-44, -66, 13) + planter(-180, -56, 40, 8) + pole(-SW - 5, -MW - 5),
    right: pavement(right) + building({ x: 62, y: -139, w: 84, d: 50, floors: 2, cls: "rd-wall-c", bays: 5, side: 3, tank: true }) + camera(70, -92.6, 2.6 + 34) + tree(164, -104) + tree(185, -48, 13) + tree(40, -112, 13) + planter(70, -58, 46, 8) + bench(132, -58) + [0, 1, 2].map((i) => parked(150 + i * 9, -76, i)).join("") + pole(SW + 5, -MW - 5),
    left: pavement(left) + building({ x: -176, y: 72, w: 72, d: 60, floors: 2, cls: "rd-wall-b", bays: 4, side: 3, tank: true }) + tree(-84, 112) + tree(-62, 60, 12) + planter(-88, 128, 34, 8) + [0, 1, 2, 3].map((i) => parked(-92 + i * 9, 88, i + 1)).join("") + bench(-60, 78) + pole(-SW - 5, MW + 5),
    near: pavement(near) + pole(SW + 5, MW + 5) + planter(40, 124, 34, 8) +
      cable([[106, 77, 12.6], [106, 62, 4], [92, 48, 2.8], [30, 48, 2.8], [25, 41, 4]], "c-red") + cable([[110.4, 77, 12.6], [110.4, 60, 4], [94, 45.4, 2.8], [31, 45.4, 2.8], [25.6, 40.4, 5]], "c-yellow") +
      shelter(134, 40) + board(92, 74) + tree(176, 100, 12) + bench(60, 100),
  };
  const arms = signalHead(1, -SW - 5, -MW - 5, "y", 34) + signalHead(3, SW + 5, -MW - 5, "x", -22) + signalHead(2, -SW - 5, MW + 5, "x", 22) + signalHead(0, SW + 5, MW + 5, "y", -34);

  /* 分區框：和專題程式一樣，框線顏色就是目前的燈色 */
  const zones = [
    [0, quad(-HX + 6, 2.4, -SW - 18, MW - 1.4)], [1, quad(SW + 18, -MW + 1.4, HX - 6, -2.4)],
    [2, quad(-SW + 1.6, -HY + 6, -2.2, -MW - 18)], [3, quad(2.2, MW + 18, SW - 1.6, HY - 6)],
  ].map(([way, pts]) => paint(pts, 0, "rd-zone").replace("<path", `<path data-way="${way}"`)).join("");

  // 分層：不動的房屋和路面各自成一張圖，每一格只需要重畫兩層車子，才會順。
  // 遮擋順序固定：西臂、北臂的車在左右街角後面；路口中央、東臂、南臂的車在前面
  const layer = (body, extra = "") => `<svg class="iso-svg" viewBox="0 0 ${W} ${H}" aria-hidden="true"${extra}>${body}</svg>`;
  stage.setAttribute("role", "img");
  stage.setAttribute("aria-label", "立體路口模型：主線和支線交會，四個街角有房屋、行道樹和橫式號誌，屋頂的攝影機往路口拍，近側街角放著 Arduino 控制板。車道上的分區框會跟著燈號變色。");
  stage.innerHTML = layer(ground()) + layer(zones) + layer(corner.far) + layer("", ' data-arm="n"') + layer(corner.left + corner.right) + layer("", ' data-arm="s"') + layer(corner.near + arms);
  const layers = [stage.querySelector('[data-arm="n"]'), stage.querySelector('[data-arm="s"]')];
  const lamps = [...stage.querySelectorAll(".rd-lamp[data-way]")], leds = [...stage.querySelectorAll("[data-led]")], frames = [...stage.querySelectorAll(".rd-zone")];

  /* ---------- 畫面更新 ---------- */
  const ui = Object.fromEntries(["roadMain", "roadSide", "roadMainState", "roadSideState", "roadMainLight", "roadSideLight", "roadNote", "roadPlay"].map((id) => [id, document.getElementById(id)]));
  const say = (el, text) => { if (el.textContent !== text) el.textContent = text; };
  const NAMES = { green: "綠燈", yellow: "黃燈", red: "紅燈" };
  let sim, nodes = new Map(), shown = "";

  function draw() {
    const live = new Set();
    const order = [[], []];
    for (const c of sim.cars) {
      const way = R.WAYS[c.way], [x, y] = way.at(c.s, c.lane);
      let g = nodes.get(c.id);
      if (!g) {
        g = document.createElementNS("http://www.w3.org/2000/svg", "g");
        g.setAttribute("class", `rd-car t${c.tint}`);
        g.innerHTML = vehicle(c.kind, c.way);
        nodes.set(c.id, g);
      }
      live.add(c.id);
      g.setAttribute("transform", k.translateAlong(P, [x, y, 0]));
      // 模型邊緣淡入淡出，車子不會憑空出現
      const edge = way.half - Math.abs(c.s) - c.len / 2;
      g.style.opacity = Math.max(0, Math.min(1, (edge + 2) / 16)).toFixed(2);
      order[x < -SW || y < -MW ? 0 : 1].push([x + y, g]);
    }
    for (const [id, g] of nodes) if (!live.has(id)) { g.remove(); nodes.delete(id); }
    order.forEach((list, i) => {
      list.sort((a, b) => a[0] - b[0]);
      list.forEach(([, g], n) => { if (layers[i].children[n] !== g) layers[i].insertBefore(g, layers[i].children[n] || null); });
    });
    const lights = [0, 1, 2, 3].map(sim.lightOf);
    if (shown !== lights.join()) {
      shown = lights.join();
      for (const el of lamps) el.toggleAttribute("data-on", lights[el.dataset.way] === el.dataset.lamp);
      for (const el of leds) el.toggleAttribute("data-on", lights[0] === el.dataset.led);
      for (const el of frames) el.dataset.light = lights[el.dataset.way];
      ui.roadMainLight.dataset.light = lights[0]; ui.roadSideLight.dataset.light = lights[2];
    }
    readout(lights);
  }

  function readout(lights) {
    const [main, side] = sim.counts, mode = sim.mode;
    const left = (total) => `，剩 ${Math.max(0, Math.ceil(total - (sim.time - sim.since)))} 秒`;
    const lamp = (zone) => {
      const on = zone === 0 ? lights[0] : lights[2];
      const mine = sim.zone === zone && !sim.rescue;
      return NAMES[on] + (mine && mode !== "night" && on === "green" ? `${left(R.greenFor(sim.counts[zone]))}` : "");
    };
    say(ui.roadMain, String(main)); say(ui.roadSide, String(side));
    say(ui.roadMainState, R.status(main)); say(ui.roadSideState, R.status(side));
    say(ui.roadMainLight, lamp(0)); say(ui.roadSideLight, lamp(1));
    say(ui.roadNote, sim.rescue ? "偵測到救護車：它的方向放行，其他方向全部紅燈。"
      : mode === "rescue" ? "沒有救護車時，依車流正常運作。"
      : mode === "night" ? (main || side ? "偵測到車輛，放行有車的方向。" : "兩邊都沒有車，全部紅燈待命。")
      : sim.light === "yellow" ? "黃燈 3 秒，接著換另一個方向。"
      : `綠燈方向 ${sim.counts[sim.zone]} 輛，${R.status(sim.counts[sim.zone])}：綠燈 ${R.greenFor(sim.counts[sim.zone])} 秒。`);
  }

  function reset(mode) {
    nodes.forEach((g) => g.remove()); nodes.clear();
    sim = R.createSim(mode);
    const warm = mode === "rescue" ? 9.4 : mode === "night" ? 14 : 16; // 一開始就有車在路上
    while (sim.time < warm) sim.step(0.05);
    draw();
  }

  /* ---------- 播放控制 ---------- */
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  let playing = !calm.matches, visible = false, frame = 0, last = 0, carry = 0;
  function tick(now) {
    carry += (last ? Math.min((now - last) / 1000, 1 / 20) : 1 / 60) * SPEED;
    last = now;
    while (carry >= 0.05) { sim.step(0.05); carry -= 0.05; }
    draw();
    frame = playing && visible ? requestAnimationFrame(tick) : 0;
  }
  const run = () => { if (!frame && playing && visible) { last = 0; frame = requestAnimationFrame(tick); } };
  const label = () => { say(ui.roadPlay, playing ? "暫停" : "播放"); };
  ui.roadPlay.addEventListener("click", () => { playing = !playing; label(); run(); });
  document.querySelectorAll('input[name="roadMode"]').forEach((input) => input.addEventListener("change", () => { reset(input.value); run(); }));
  calm.addEventListener("change", () => { if (calm.matches) { playing = false; label(); } });
  new IntersectionObserver((entries) => { visible = entries[entries.length - 1].isIntersecting; run(); }, { rootMargin: "80px 0px" }).observe(stage);
  reset(document.querySelector('input[name="roadMode"]:checked')?.value || "peak");
  label();
})();
