/* 碩士論文的動畫。選埠和速率由 thesis-model.js 即時計算，其餘資料是論文程式的輸出（thesis-data.js）。 */
(() => {
  const D = ThesisData, T = ThesisModel, UNIT = "bps/Hz";
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
  const mix = (a, b, f) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * f) : a + (b - a) * f);
  const sum = (list) => list.reduce((a, b) => a + b, 0), mean = (list) => sum(list) / list.length;
  const col = (p) => p >> 3, row = (p) => p & 7; // 埠編號 → 第幾行、第幾列（由下往上）
  const once = (make) => { let v; return () => (v ??= make()); }; // 捲到才算，不拖慢開啟
  const PORTS = [...Array(64)].map((_, p) => p);
  const inFace = (v) => PORTS.map((n) => v[(n % 8) * 8 + 7 - (n >> 3)]); // 換成 heat() 由左上開始的順序

  // 這組動畫共用的零件
  function tools({ P, S, box, line3, heat, ball, k }) {
    // 直立的 8×8 面板（面向畫面左下）。at(p) 是第 p 個埠的位置
    const face = (x0, y, z0, cell) => {
      const at = (p, out = 0) => [x0 + (col(p) + 0.5) * cell, y + out, z0 + (row(p) + 0.5) * cell], w = cell * 8;
      const cellOf = (p) => { const x = x0 + col(p) * cell, z = z0 + row(p) * cell; return line3([[x, y, z], [x + cell, y, z], [x + cell, y, z + cell], [x, y, z + cell]]) + "Z"; };
      return {
        at, cellOf, w,
        edge: line3([[x0 - 2, y, z0 - 2], [x0 + w + 2, y, z0 - 2], [x0 + w + 2, y, z0 + w + 2], [x0 - 2, y, z0 + w + 2]]) + "Z",
        board: (cls = "rd-head", foot = 2.6) => S(box(x0 + 6, y - 5, 4, 4, foot, z0 - foot, 0.5), "rd-steel") + S(box(x0 + w - 10, y - 5, 4, 4, foot, z0 - foot, 0.5), "rd-steel") + S(box(x0 - 4, y - 6.4, w + 8, 6, z0 - 4, w + 8, 1.2, 0.5), cls, { tone: "hi" }),
        holes: () => `<path class="th-holes" d="${PORTS.map((p) => k.sideRing(at(p), cell * 0.2, "y", P)).join("")}"/>`,
        paint: (layer, key, values, step = 0) => heat("y", y, x0, z0 + w, cell, 8, inFace(values), step).forEach((d, i) => layer.path(key + i, d, `heat h${i}`)),
        ring: (p, r = 0.3) => k.sideRing(at(p, 0.4), cell * r, "y", P),
      };
    };
    // 會變高的柱子：只更新三個面的路徑
    const bar = (layer, key, x, y, w, z, h, cls, alpha = 1, d = w) => {
      const a = x + w, b = y + d, t = z + Math.max(0.4, h);
      layer.path(key + "l", line3([[x, b, z], [a, b, z], [a, b, t], [x, b, t]]) + "Z", `b3 l ${cls}`, alpha);
      layer.path(key + "r", line3([[a, y, z], [a, b, z], [a, b, t], [a, y, t]]) + "Z", `b3 r ${cls}`, alpha);
      layer.path(key + "t", line3([[x, y, t], [a, y, t], [a, b, t], [x, b, t]]) + "Z", `b3 t ${cls}`, alpha);
    };
    const tile = (x, y, w, z, d = w) => line3([[x, y, z], [x + w, y, z], [x + w, y + d, z], [x, y + d, z]]) + "Z";
    const plaza = (x, y, w, d, r = 6) => S(k.slabOf({ x, y, w, d, r }, 0, 2.6, P, 6, 0.6), "rd-walk");
    return { face, bar, tile, plaza };
  }

  /* ---------- 主場景：基地台怎麼從 64 個位置挑 8 個 ---------- */
  const CENTRE = [...Array(8)].map((_, i) => [3.5 + ((i >> 2) - 0.5) * 0.875, 3.5 + ((i & 3) - 1.5) * 0.875]); // 半波長間距；格距是 4/7 個波長
  const streets = once(() => D.street.map((s) => {
    const h = T.unpack(s.h), order = T.greedy(h), log = [{ ports: order }];
    for (let i = 0; i < 3; i++) { const r = T.swapRound(h, log[log.length - 1].ports); if (!r.pick) break; log.push({ ports: r.ports, ...r.pick }); }
    const strong = T.strongest(h), e = T.energy(h), top = Math.max(...e), ours = log[log.length - 1].ports;
    return { h, order, log, strong, heat: e.map((v) => Math.sqrt(v / top) * 0.98), ours, rates: { fixed: T.rate(T.unpack(s.fixed), PORTS.slice(0, 8), 8), energy: T.rate(h, strong), ours: T.rate(h, ours) } };
  }));
  const ROWS = [["fixed", "固定陣列"], ["energy", "只挑最強的埠"], ["ours", "本研究"], ["you", "你選的"]];
  Scenes.add("fas", {
    wide: true,
    ask: "切換選埠方式",
    label: "立體街道：基地台的大面板上有 64 個可以發射的位置，前方有四位拿手機的行人。發亮的是正在使用的 8 個位置，行人旁邊的柱子是各自的速率。",
    modes: [["fixed", "固定陣列", "8 根天線不能動"], ["energy", "只挑最強的埠", "哪裡強就用哪裡"], ["ours", "本研究", "看整組搭配，再逐一換好"], ["you", "換你選", "點 8 個位置，和我比"]],
    source: "3GPP 街道的模擬通道，速率由論文的方法即時計算；示範的 6 個通道挑接近平均的，行人位置是示意。論文模擬 2,000 個通道的平均（表 5.14）：中央固定陣列 15.30、分散固定陣列 17.41、只挑最強 15.68、本研究 24.82 bps/Hz。",
    keys: [["k-dark", "訊號弱"], ["k-pale", "訊號強"], ["k-gold", "啟動中的位置"], ["k-ok", "用戶速率達 4 以上"], ["k-bad", "低於 4，服務中斷"]],
    warm: 3.4,
    panel: `<div class="fas-panel">
      <div class="fas-pick" hidden><p></p><div class="fas-grid" role="group" aria-label="8 乘 8 的埠面板，方向鍵移動，空白鍵選取">${PORTS.map((n) => { const p = (n % 8) * 8 + 7 - (n >> 3); return `<button type="button" data-port="${p}" aria-pressed="false" aria-label="第 ${(n >> 3) + 1} 列第 ${(n % 8) + 1} 行" tabindex="${n ? -1 : 0}"></button>`; }).join("")}</div>
      <div class="fas-acts"><button type="button" class="btn small" data-do="next">換一個通道</button><button type="button" class="btn small" data-do="clear">清除</button></div></div>
      <table class="bars fas-bars"><caption>這個瞬間的總和速率（${UNIT}），越長越好</caption><tbody>${ROWS.map(([id, name]) => `<tr data-row="${id}"><th scope="row">${name}</th><td><span class="bar"></span><span class="num"></span></td></tr>`).join("")}</tbody></table></div>`,
    fit: (k) => [...k.boxCorners({ x: -184, y: -122, w: 368, d: 244 }, -17, 0), [-30, -64, 142], [-176, -116, 66]],
    build(c) {
      const { P, k, S, L, box, paint, quad, range, base, building, tree, planter, bench, ball, person, line3, move, still, live, host } = c, { face, bar, plaza } = tools(c);
      const F = face(-52, -52, 24, 13.4), USERS = [[-140, 62], [-62, 92], [26, 58], [112, 88]], CAB = [80, -62];
      still(base({ x: -184, y: -122, w: 368, d: 244, r: 8 }) + plaza(-180, -118, 360, 92) + plaza(-180, 34, 360, 84) + paint(quad(-183, -25, 183, 33), 0, "rd-asphalt") + range(-172, 160, 24).map((x) => paint(quad(x, 3, x + 12, 4.4), 0, "rd-white")).join("") +
        building({ x: -176, y: -114, w: 96, d: 46, floors: 3, cls: "rd-wall-b", bays: 5, side: 3, tank: true }) + building({ x: 92, y: -114, w: 80, d: 38, floors: 2, cls: "rd-wall-a", bays: 4, side: 2 }) + tree(-66, -100, 14) + tree(76, -104, 13) +
        S(box(-60, -70, 124, 24, 2.6, 7, 2, 0.6)) + F.board("rd-head", 9.6) +
        S(box(CAB[0], CAB[1], 26, 16, 2.6, 30, 1, 0.5), "rd-steel", { tone: "hi" }) + L(k.sideSeam({ x: CAB[0], y: CAB[1], w: 26, d: 16, r: 1 }, 24, P, 2), "lo") + `<path class="rd-cable c-red" d="${line3([[CAB[0], -50, 12], [70, -48, 9.8], [58, -49, 9.8]])}"/>` + tree(-166, -40, 12) + tree(150, -40, 13));
      const wall = live(), lamps = live(), beams = live();
      still(planter(-176, 100, 44, 8) + tree(-100, 104, 11) + bench(-14, 100) + tree(64, 108, 11) + tree(166, 106, 12));
      const people = live();
      const pick = host.querySelector(".fas-pick"), cells = [...host.querySelectorAll(".fas-grid button")], say = (el, text) => { if (el.textContent !== text) el.textContent = text; };
      let mode = "fixed", n = 0, t = 0, clock = 0, mine = [], shown = [0, 0, 0, 0], rate = null;
      const now = () => streets()[n];
      const you = () => (mine.length ? T.rate(now().h, mine) : { rate: 0, users: [0, 0, 0, 0] });
      function bars() {
        for (const [id] of ROWS) {
          const tr = host.querySelector(`[data-row=${id}]`), v = id === "you" ? you().rate : now().rates[id].rate;
          tr.hidden = id === "you" && mode !== "you"; tr.classList.toggle("ours", id === mode);
          tr.querySelector(".bar").style.setProperty("--v", (v / 28) * 15.4); say(tr.querySelector(".num"), v.toFixed(1));
        }
        pick.hidden = mode !== "you";
        cells.forEach((b) => { const p = Number(b.dataset.port); b.dataset.level = Math.min(7, Math.floor(now().heat[p] * 8)); b.setAttribute("aria-pressed", mine.includes(p)); });
        say(pick.querySelector("p"), mine.length < 8 ? `再點 ${8 - mine.length} 個格子，顏色越淺代表訊號越強。` : `你選出 ${you().rate.toFixed(1)}，本研究 ${now().rates.ours.rate.toFixed(1)}。點選好的格子可以取消，再換別的。`);
      }
      const next = () => { n = (n + 1) % streets().length; t = 0; mine = []; bars(); };
      function toggle(p) { if (mode !== "you") return; mine = mine.includes(p) ? mine.filter((q) => q !== p) : mine.length < 8 ? [...mine, p] : mine; bars(); refresh(); }
      const refresh = () => { shown = you().users; api.draw(); say(host.querySelector(".scene-note"), api.note()); };
      host.querySelector(".fas-grid").addEventListener("click", (e) => { const b = e.target.closest("[data-port]"); if (b) toggle(Number(b.dataset.port)); });
      host.querySelector(".fas-grid").addEventListener("keydown", (e) => {
        const i = cells.indexOf(e.target), go = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 8, ArrowUp: -8 }[e.key]; if (i < 0 || !go) return;
        const j = i + go; e.preventDefault(); if (j < 0 || j > 63 || (Math.abs(go) === 1 && j >> 3 !== i >> 3)) return;
        cells[i].tabIndex = -1; cells[j].tabIndex = 0; cells[j].focus();
      });
      host.querySelector("[data-do=next]").addEventListener("click", () => { next(); refresh(); });
      host.querySelector("[data-do=clear]").addEventListener("click", () => { mine = []; bars(); refresh(); });
      // 直接點立體面板也可以選
      const hit = still(PORTS.map((p) => `<path class="th-hit" data-port="${p}" d="${F.cellOf(p)}"/>`).join("")); hit.classList.add("th-hits");
      hit.addEventListener("click", (e) => { if (e.target.dataset.port) toggle(Number(e.target.dataset.port)); });

      const ADD = 0.24, SWAP = 1.1, HOLD = 3.2;
      const length = () => (mode === "ours" ? ADD * 8 + SWAP * (now().log.length - 1) + HOLD : 4.4);
      // 目前啟動的埠，和正在搬動的埠
      function state() {
        const s = now();
        if (mode === "you") return { ports: mine, send: mine.length > 0 };
        if (mode === "energy") return { ports: s.strong, send: t > 0.5 };
        if (t < ADD * 8) return { ports: s.order.slice(0, Math.floor(t / ADD) + 1), adding: true, send: false };
        const u = (t - ADD * 8) / SWAP, i = Math.floor(u), last = s.log.length - 1;
        if (i >= last) return { ports: s.ours, send: true, swaps: last };
        return { ports: s.log[i].ports, swap: s.log[i + 1], f: u - i, swaps: i, send: false };
      }
      const api = {
        reset(m) { mode = m; t = 0; mine = []; hit.classList.toggle("on", m === "you"); bars(); },
        step(dt) {
          t += dt; clock += dt; if (mode !== "you" && t > length()) next();
          const s = mode === "fixed" ? { send: true } : state();
          rate = mode === "fixed" ? now().rates.fixed : mode === "you" ? you() : s.send ? now().rates[mode] : T.rate(now().h, s.ports);
          shown = shown.map((v, i) => v + (rate.users[i] - v) * Math.min(1, dt * 6));
        },
        draw() {
          const s = mode === "fixed" ? { send: true } : state(), dots = [];
          F.paint(wall, "h", now().heat); wall.path("holes", PORTS.map((p) => F.ring(p, 0.16)).join(""), "th-hole");
          if (mode === "fixed") wall.path("fix", CENTRE.map(([a, b]) => { const x = -52 + (a + 0.5) * 13.4, z = 24 + (b + 0.5) * 13.4, r = 3.6; return line3([[x - r, -51.8, z - r], [x + r, -51.8, z - r], [x + r, -51.8, z + r], [x - r, -51.8, z + r]]) + "Z"; }).join(""), "th-fixed");
          else for (const p of s.ports) if (!(s.swap && p === s.swap.from)) dots.push(F.at(p, 1));
          if (s.swap) { const f = ease((s.f - 0.25) / 0.5), a = F.at(s.swap.from, 1), b = F.at(s.swap.to, 1); wall.path("jump", line3([a, b]), "th-jump"); wall.path("to", F.ring(s.swap.to, 0.42), "th-target"); dots.push([mix(a[0], b[0], f), a[1] + Math.sin(f * Math.PI) * 26, mix(a[2], b[2], f)]); }
          dots.forEach((at, i) => wall.put("p" + i, () => ball([0, 0, 0], 4.6, "sun"), move(at))); wall.end();
          const on = mode === "fixed" ? 8 : s.ports.length; // 8 條射頻鏈，用了幾條就亮幾顆
          for (let i = 0; i < 8; i++) lamps.path("l" + i, k.sideRing([CAB[0] + 5 + (i & 3) * 5.4, CAB[1] + 16.2, 21 - (i >> 2) * 6], 1.7, "y", P), `th-lamp ${i < on ? "on" : ""}`); lamps.end();
          USERS.forEach(([x, y], i) => {
            const good = shown[i] >= 4, head = [x + 3, y - 1, 17], from = mode === "fixed" || !dots.length ? [1.6, -51, 77] : [mean(dots.map((d) => d[0])), -51, mean(dots.map((d) => d[2]))];
            if (s.send) {
              const a = k.iso(from, P), b = k.iso(head, P), len = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (a[1] - b[1]) / len, ny = (b[0] - a[0]) / len, w = 4 + shown[i] * 1.9;
              beams.path("b" + i, k.pathOf([[a[0] + nx * w, a[1] + ny * w], [a[0] - nx * w, a[1] - ny * w], [b[0] - nx * 3, b[1] - ny * 3], [b[0] + nx * 3, b[1] + ny * 3]], true), `th-beam u${i} ${good ? "" : "weak"}`);
              for (let j = 0; j < 3; j++) { const f = (clock * (0.25 + shown[i] * 0.07) + j / 3) % 1; beams.put(`s${i}${j}`, () => ball([0, 0, 0], 2.1, `u${i}`), move(mix(from, head, f)), shown[i] > 0.4 ? 1 : 0); }
            }
          });
          beams.end();
          USERS.map((u, i) => [u, i]).sort((a, b) => a[0][0] + a[0][1] - b[0][0] - b[0][1]).forEach(([[x, y], i]) => {
            const good = shown[i] >= 4; bar(people, "r" + i, x + 14, y - 5, 9, 2.6, shown[i] * 4.4, good ? "sc-ok" : "sc-bad");
            people.path("lv" + i, line3([[x + 14, y + 4, 2.6 + 17.6], [x + 23, y + 4, 2.6 + 17.6], [x + 23, y - 5, 2.6 + 17.6]]), "th-level");
            people.put("u" + i, () => person(0, 0, 0, `u${i}`, true), move([x, y, 2.6 + Math.abs(Math.sin(clock * 2.2 + i)) * 0.5]));
          });
          people.end();
        },
        note() {
          const s = now(), r = s.rates, f = (v) => v.toFixed(1), low = (list) => list.filter((v) => v < 4).length;
          if (mode === "fixed") return low(r.fixed.users) ? `位置固定，剛好訊號差也沒辦法。${low(r.fixed.users)} 位用戶低於 4。` : `位置固定，這個瞬間總速率 ${f(r.fixed.rate)}。`;
          if (mode === "energy") return `挑了最強的 8 個，總速率 ${f(r.energy.rate)}：位置太像，用戶互相干擾。`;
          if (mode === "you") { const v = you().rate; return mine.length < 8 ? `已選 ${mine.length} 個，總速率 ${f(v)}。目標：本研究的 ${f(r.ours.rate)}。` : v >= r.ours.rate - 0.05 ? `你選出 ${f(v)}，追平或超過本研究了！` : `你選出 ${f(v)}，本研究 ${f(r.ours.rate)}。差 ${f(r.ours.rate - v)}。`; }
          const p = state();
          if (p.adding) return `貪婪選埠：第 ${p.ports.length} 個，每次加入最有幫助的。`;
          if (p.swap) return `換埠精煉第 ${p.swaps + 1} 輪：448 種換法裡，這一種最好。`;
          return `總速率 ${f(r.ours.rate)}，比固定陣列高 ${Math.round((r.ours.rate / r.fixed.rate - 1) * 100)}%。`;
        },
      };
      bars();
      return api;
    },
  });

  /* ---------- 換埠精煉：像下棋一樣，一次換一顆 ---------- */
  const board = { h: T.unpack(D.swap.h) }; board.energy = T.energy(board.h);
  const START = { random: D.swap.random, energy: T.strongest(board.h), greedy: T.greedy(board.h) };
  function game(from) { // 換到沒有更好的換法為止
    const log = [{ ports: START[from], rate: T.rate(board.h, START[from]).rate }];
    for (let i = 0; i < 8; i++) { const r = T.swapRound(board.h, log[i].ports); if (!r.pick) break; log.push({ ports: r.ports, pick: r.pick, tried: r.tried, rate: T.rate(board.h, r.ports).rate }); }
    return log;
  }
  Scenes.add("swap", {
    ask: "切換起點",
    label: "立體棋盤：8 顆棋子放在 8 乘 8 的格子上，代表啟動的埠。每一輪試過所有單顆換法，把一顆移到最好的位置，右側的柱子是總和速率。",
    modes: [["random", "隨機起點", "一開始很差"], ["energy", "挑最強的", "中等"], ["greedy", "貪婪選埠", "本研究的起點"]],
    source: "論文的模擬通道，挑接近平均的一個，每一步由論文的方法即時計算。論文模擬結果（表 5.2，2,000 個通道平均）：換 3 輪後，隨機由 21.63 升到 25.78、最強由 24.47 升到 27.02、貪婪由 26.95 升到 27.17 bps/Hz。",
    warm: 3.4,
    fit: (k) => [...k.boxCorners({ x: -150, y: -108, w: 300, d: 216 }, -17, 0), [120, -60, 84]],
    build(c) {
      const { P, k, S, L, box, base, ball, line3, move, still, live } = c, { bar, tile, plaza } = tools(c), X = -128, Y = -84, C = 21, Z = 8, top = Math.max(...board.energy);
      const spot = (p) => [X + (col(p) + 0.5) * C, Y + (7 - row(p) + 0.5) * C, Z];
      still(base({ x: -150, y: -108, w: 300, d: 216, r: 8 }) + S(box(X - 9, Y - 9, C * 8 + 18, C * 8 + 18, 0, Z - 0.6, 3, 0.8), "rd-wood", { tone: "hi" }) +
        PORTS.map((p) => `<path class="heat th-sq h${Math.min(7, Math.floor(Math.sqrt(board.energy[p] / top) * 7.9))}" d="${tile(X + col(p) * C, Y + (7 - row(p)) * C, C, Z)}"/>`).join("") + S(k.cylinder(112, -20, 24, 0, 5, P, 40), "rd-head", { tone: "hi" }) + plaza(66, 44, 72, 44));
      const play = live(), games = { random: game("random"), energy: game("energy"), greedy: game("greedy") }, best = Math.max(...Object.values(games).map((g) => g[g.length - 1].rate)), SCALE = 2.6;
      const pawn = () => S(k.cylinder(0, 0, 7, 0, 2.4, P, 22), "sc-gold", { tone: "hi" }) + S(k.cylinder(0, 0, 4, 2.4, 8, P, 18), "sc-gold") + ball([0, 0, 14], 4.6, "sun");
      let mode = "random", t = 0, i = 0, shown = 0;
      const ROUND = 1.9, log = () => games[mode], done = () => i >= log().length - 1;
      return {
        reset(m) { mode = m; t = 0; i = 0; shown = log()[0].rate; },
        step(dt) { t += dt; if (!done() && t > ROUND) { t = 0; i++; } else if (done() && t > 3.4) { t = 0; i = 0; shown = log()[0].rate; } shown += (log()[i].rate - shown) * Math.min(1, dt * 5); },
        draw() {
          const now = log()[i].ports, step = done() ? null : log()[i + 1], f = ease((t - 1.1) / 0.6);
          if (step && t < 1.1) { const n = Math.floor(t * 26); play.path("try", [0, 1, 2, 3, 4].map((j) => { const s = step.tried[(n * 37 + j * 91) % step.tried.length]; return line3([spot(s.from), spot(s.to)]); }).join(""), "th-try"); }
          if (step && t >= 1.1) { play.path("goal", tile(X + col(step.pick.to) * C, Y + (7 - row(step.pick.to)) * C, C, Z), "th-goal"); play.path("way", line3([spot(step.pick.from), spot(step.pick.to)]), "th-jump"); }
          const list = now.map((p, j) => { const a = spot(p); if (step && p === step.pick.from) { const b = spot(step.pick.to); return [[mix(a[0], b[0], f), mix(a[1], b[1], f), Z + Math.sin(f * Math.PI) * 34], j]; } return [a, j]; });
          list.sort((a, b) => a[0][0] + a[0][1] - b[0][0] - b[0][1]).forEach(([at, j]) => { play.path("sh" + j, k.ring(at[0], at[1], 7.4, Z, P, 20), "rd-shadow"); play.put("p" + j, pawn, move(at)); });
          bar(play, "rate", 102, -30, 20, 5, shown * SCALE, "sc-deep");
          play.path("best", line3([[98, -6, 5 + best * SCALE], [126, -6, 5 + best * SCALE], [126, -34, 5 + best * SCALE]]), "th-level");
          for (let j = 0; j < 8; j++) play.path("n" + j, k.ring(76 + (j % 4) * 17, 56 + (j >> 2) * 20, 5, 2.8, P, 20), `th-lamp ${j < i ? "on" : ""}`);
          play.end();
        },
        note() { const r = log()[i].rate.toFixed(1); return done() ? `沒有更好的換法了，停在 ${r}。三種起點都差不多。` : t < 1.1 ? `第 ${i + 1} 輪：試 448 種換法。目前 ${r}。` : `第 ${i + 1} 輪：把一顆換到綠色格子，${r} → ${log()[i + 1].rate.toFixed(1)}。`; },
      };
    },
  });

  /* ---------- 注意力：64 份資料被壓成 1 份 ---------- */
  const source = once(() => { // 用模擬通道做查詢與鍵值；縮減以平均代替卷積
    const h = streets()[0].h, f = PORTS.map((p) => { const v = []; for (let u = 0; u < 4; u++) v.push(h[2 * (u * 64 + p)], h[2 * (u * 64 + p) + 1]); return v; });
    const len = Math.sqrt(mean(f.map((v) => sum(v.map((x) => x * x))))), q = f.map((v) => v.map((x) => (x / len) * 4.2)), v = streets()[0].heat;
    const pool = (n) => { const g = 8 / n, out = []; for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { const ids = PORTS.filter((p) => Math.floor(col(p) / g) === a && Math.floor(row(p) / g) === b); out.push({ key: q[0].map((_, i) => mean(ids.map((p) => q[p][i]))), value: mean(ids.map((p) => v[p])) }); } return out; };
    return [1, 2, 8].map((n) => { const kv = pool(n), w = q.map((x) => T.attention(x, kv.map((o) => o.key))); return { n, kv, w, out: w.map((r) => sum(r.map((a, i) => a * kv[i].value))) }; });
  });
  Scenes.add("attention", {
    ask: "切換注意力設定",
    label: "立體示意：左邊 64 個小方塊是 64 個埠的提問，中間的機器把資料壓縮成幾份，右邊是每個埠得到的答案，高低不同代表分得出差別。",
    modes: [["one", "預設縮減", "64 份壓成 1 份"], ["four", "放寬縮減", "壓成 4 份"], ["full", "完整注意力", "64 份都留著"]],
    source: "示意動畫：以論文的模擬通道計算第一階段的注意力，縮減用平均代替卷積。論文模擬結果（表 5.4）：預設 24.77、放寬 24.76、完整 26.09 bps/Hz，運算量只由 0.114 增為 0.119 GFLOPs。",
    warm: 5.6,
    fit: (k) => [...k.boxCorners({ x: -186, y: -78, w: 372, d: 156 }, -17, 0), [-20, -30, 74]],
    build(c) {
      const { P, k, S, L, box, base, line3, still, live, move } = c, { bar, tile } = tools(c), C = 11.5, Y = -46, QX = -172, OX = 80;
      still(base({ x: -186, y: -78, w: 372, d: 156, r: 8 }) + [QX, OX].map((x) => S(box(x - 6, Y - 6, 104, 104, 0, 4, 3, 0.8), "rd-head", { tone: "hi" })).join("") + S(box(-46, -40, 80, 80, 0, 5, 3, 0.8), "rd-steel", { tone: "hi" }) +
        S(box(-44, -38, 6, 6, 5, 52, 0.8), "rd-steel") + S(box(26, -38, 6, 6, 5, 52, 0.8), "rd-steel"));
      const mid = live(), press = live(), rays = live(), outs = live();
      const heat = streets()[0].heat, [one, four, full] = source(), setOf = { one, four, full }, lo = Math.min(...full.out), hi = Math.max(...full.out);
      const height = (v) => 3 + ((v - lo) / (hi - lo)) * 24, tint = (v) => ["sc-deep", "sc-sky", "sc-gold"][Math.min(2, Math.floor(((v - lo) / (hi - lo)) * 2.99))];
      const q = (p) => [QX + (col(p) + 0.5) * C, Y + (7 - row(p) + 0.5) * C, 9], o = (p) => [OX + col(p) * C, Y + (7 - row(p)) * C];
      const kvAt = (s, i) => { const g = 64 / s.n; return [-38 + (Math.floor(i / s.n) + 0.5) * g, -32 + (s.n - 1 - (i % s.n) + 0.5) * g]; };
      let mode = "one", t = 0;
      return {
        reset(m) { mode = m; t = 0; },
        step(dt) { t += dt; if (t > 8.4) t = 0; },
        draw() {
          const s = setOf[mode], squash = mode === "full" ? 0 : ease(t / 0.8) * (1 - ease((t - 1.1) / 0.6)), ready = t > 1, g = 64 / s.n, seen = clamp((t - 1.7) / 3.6) * 64, now = Math.min(63, Math.floor(seen));
          PORTS.forEach((p) => { const a = q(p); mid.path("q" + p, tile(a[0] - C / 2 + 1, a[1] - C / 2 + 1, C - 2, 4.4), `heat h${Math.min(7, Math.floor(heat[p] * 8))}`); });
          if (ready) s.kv.map((kv, i) => [kvAt(s, i), i]).sort((a, b) => a[0][0] + a[0][1] - b[0][0] - b[0][1]).forEach(([[x, y], i]) => bar(mid, "k" + i, x - g * 0.4, y - g * 0.4, g * 0.8, 5, s.n === 8 ? 5 : 9, "sc-pinkb"));
          else PORTS.forEach((p) => { const [x, y] = kvAt(full, p); mid.path("k0" + p, tile(x - 3, y - 3, 6, 5.2), "sc-kv"); });
          mid.end();
          press.put("head", () => S(box(-42, -36, 72, 72, 0, 7, 2, 0.6), "rd-head", { tone: "hi", lit: true }) + S(k.cylinder(-6, 0, 9, 7, 12, P, 24), "rd-steel"), move([0, 0, 52 - squash * 37]), 0.94 - 0.8 * ease((t - (mode === "full" ? 0.4 : 1.5)) / 0.5));
          press.end();
          if (t > 1.7 && seen < 64) { const a = q(now); s.w[now].forEach((w, i) => { if (w < 0.02) return; const [x, y] = kvAt(s, i); rays.path("r" + i, line3([a, [x, y, 15]]), "th-look", clamp(0.25 + w * 1.4)); }); const b = o(now); rays.path("go", line3([[-6, 0, 15], [b[0] + C / 2, b[1] + C / 2, 12]]), "th-look out"); rays.path("me", tile(a[0] - C / 2, a[1] - C / 2, C, 5), "th-goal"); }
          rays.end();
          PORTS.map((p) => [o(p), p]).sort((a, b) => a[0][0] + a[0][1] - b[0][0] - b[0][1]).forEach(([[x, y], p]) => { const on = p < seen, v = s.out[p]; bar(outs, "o" + p, x + 0.8, y + 0.8, C - 1.6, 4, on ? height(v) : 0.4, on ? tint(v) : "rd-steel"); });
          if (seen >= 64) outs.path("mark", tile(OX - 6, Y - 6, 104, 4.2), `sc-found line ${mode === "full" ? "ok" : "bad"}`, 0.6 + 0.4 * Math.cos(t * 5)); // 結果：分得出高低才算好
          outs.end();
        },
        note: () => (t < 1.7 ? { one: "機器把 64 份資料壓成 1 份……", four: "機器把 64 份資料壓成 4 份……", full: "不壓縮，64 份全部留著。" }[mode] : { one: "只剩 1 份可看，每個埠得到一樣的答案，全部一樣高。", four: "有 4 份可看，答案開始有差別，但實際訓練後成績沒有進步。", full: "每個埠看到的重點不同，答案有高有低，才分得出好壞。" }[mode]),
      };
    },
  });

  /* ---------- 通道重建：只量一半，推出另一半 ---------- */
  const R = D.rebuild, seenPorts = new Set(R.ports), SLOTS = [0, 1, 2, 3].map((i) => R.ports.filter((_, j) => j % 4 === i)); // 每個導頻時槽量 8 個
  const PLACES = [["clarke", "四面八方都有散射", [19.62, 20.23, 20.19]], ["rician10", "有一條強的直視路徑", [17.89, 4.45, 20.09]], ["umi", "3GPP 街道", [17.78, 4.73, 20.15]]];
  Scenes.add("rebuild", {
    ask: "切換重建方式",
    label: "立體示意：三塊 8 乘 8 的面板依序是真實通道、量到的一半、推算的結果。前方的小模型表示目前的環境，右側柱子是總和速率。",
    modes: [["raw", "不推算", "只用量過的位置"], ["fixed", "假設一種環境", "猜錯環境就失靈"], ["ours", "本研究", "從資料判斷環境"]],
    source: "通道和重建結果都是論文程式的輸出，挑接近平均的一位用戶。說明裡的速率是論文模擬 500 個通道的平均：量 32 個埠、誤差變異數 0.10（表 5.8、5.10）。",
    keys: [["k-dark", "訊號弱"], ["k-pale", "訊號強"], ["k-steel", "沒有量"]],
    warm: 4.4,
    fit: (k) => [...k.boxCorners({ x: -186, y: -70, w: 372, d: 166 }, -17, 0), [-180, -46, 108], [114, -46, 108]],
    build(c) {
      const { P, k, S, L, box, paint, quad, base, tree, ball, person, line3, move, still, live } = c, { face, bar, plaza } = tools(c), Y = -36;
      const A = face(-176, Y, 14, 10.4), B = face(-75, Y, 14, 10.4), C = face(26, Y, 14, 10.4), HUB = [-60, 44];
      still(base({ x: -186, y: -70, w: 372, d: 166, r: 8 }) + plaza(-182, -66, 364, 158) + S(k.cylinder(HUB[0], HUB[1], 46, 2.6, 3, P, 64), "sc-lawn", { tone: "hi" }) + S(k.cylinder(148, 34, 22, 2.6, 4, P, 40), "rd-head", { tone: "hi" }) + [A, B, C].map((f) => f.board()).join(""));
      const walls = live(), place = live(), side = live();
      // 前方的小模型：環境的樣子
      const dir = (a, r) => [HUB[0] + r * Math.cos(a), HUB[1] + r * Math.sin(a)], hut = (x, y, w, d, h, cls) => S(box(x, y, w, d, 5.6, h, 0.6), cls, { tone: "hi" }) + L(k.sideSeam({ x, y, w, d, r: 0.6 }, 5.6 + h / 2, P, 2), "lo");
      const mast = (x, y) => S(k.cylinder(x, y, 2.4, 5.6, 1.6, P, 16)) + S(k.cylinder(x, y, 0.9, 7.2, 17, P, 10), "rd-steel") + S(box(x - 2.6, y - 1, 5.2, 2, 20, 8, 0.4), "sc-white", { tone: "hi" });
      const MODEL = {
        clarke: { back: () => [3.4, 4.1, 4.8, 5.5].map((a) => tree(...dir(a, 38), 11)).join(""), front: () => [0.1, 0.9, 1.6, 2.4].map((a) => tree(...dir(a, 38), 11)).join(""), rays: [...Array(8)].map((_, i) => [dir((i * Math.PI) / 4 + 0.3, 40), dir(0, 0)]) },
        rician10: { back: () => mast(HUB[0] - 32, HUB[1] - 14), front: () => "", rays: [[[HUB[0] - 32, HUB[1] - 14], [HUB[0], HUB[1]]]] },
        umi: { back: () => mast(HUB[0] - 34, HUB[1]) + hut(HUB[0] - 22, HUB[1] - 34, 40, 13, 19, "rd-wall-a"), front: () => hut(HUB[0] - 22, HUB[1] + 21, 40, 12, 12, "rd-wall-b"), rays: [[[HUB[0] - 34, HUB[1]], [HUB[0], HUB[1]]], [[HUB[0] - 34, HUB[1]], [HUB[0] - 14, HUB[1] - 20], [HUB[0], HUB[1]]], [[HUB[0] - 34, HUB[1]], [HUB[0] - 16, HUB[1] + 20], [HUB[0], HUB[1]]]] },
      };
      let mode = "raw", t = 0, n = 0;
      const LEN = 6.4, NEED = { raw: 0, fixed: 1, ours: 2 };
      return {
        reset(m) { mode = m; t = 0; if (m !== "raw") n = 2; else n = 0; },
        step(dt) { t += dt; if (t > LEN) { t = 0; n = (n + 1) % 3; } },
        draw() {
          const [id, , rates] = PLACES[n], d = R[id], top = Math.max(...d.true) * 1.02, scale = (v) => clamp(v / top) * 0.98, slot = Math.floor(t / 0.42), shown = new Set(SLOTS.slice(0, slot + 1).flat());
          A.paint(walls, "a", d.true.map(scale));
          const partial = (f, key, set) => { f.paint(walls, key, PORTS.map((p) => (set.has(p) ? scale(d.seen[p]) : -1)), 0); walls.path(key + "no", PORTS.filter((p) => !set.has(p)).map(f.cellOf).join(""), "th-none"); };
          partial(B, "b", shown);
          if (slot < 4) walls.path("scan", SLOTS[slot].map((p) => B.ring(p, 0.44)).join(""), "sc-win");
          const go = (t - 1.9) / 1.3, est = mode === "raw" ? null : mode === "fixed" ? d.clarke : d.ours;
          if (go <= 0) partial(C, "c", new Set());
          else if (!est) partial(C, "c", seenPorts);
          else { const upto = new Set(PORTS.filter((p) => col(p) < go * 8)); C.paint(walls, "c", PORTS.map((p) => (upto.has(p) ? scale(est[p]) : -1)), 0); walls.path("cno", PORTS.filter((p) => !upto.has(p)).map(C.cellOf).join(""), "th-none"); }
          const rate = rates[NEED[mode]], ok = Math.max(...rates) - rate < 1;
          if (go > 1) walls.path("mark", C.edge, `sc-found ${ok ? "ok" : "bad"} line`);
          walls.end();
          const M = MODEL[id]; place.put("back" + id, M.back, "");
          M.rays.forEach((r, i) => { place.path("ray" + i, line3(r.map(([x, y]) => [x, y, 18])), "sc-ray"); const f = (t * 0.6 + i * 0.37) % 1, m = r.length - 1, j = Math.min(m - 1, Math.floor(f * m)); place.put("dot" + i, () => ball([0, 0, 0], 2, "sun"), move([...mix(r[j], r[j + 1], f * m - j), 18])); });
          place.put("me", () => person(HUB[0], HUB[1], 5.6, "t2", true), ""); place.put("front" + id, M.front, ""); place.end();
          bar(side, "r", 138, 24, 20, 6.6, ease((t - 3) / 0.7) * rate * 2.7, ok ? "sc-ok" : "sc-bad"); const z = 6.6 + Math.max(...rates) * 2.7; side.path("best", line3([[134, 48, z], [162, 48, z], [162, 20, z]]), "th-level"); side.end();
        },
        note() {
          const [, name, rates] = PLACES[n], rate = rates[NEED[mode]];
          if (t < 1.7) return `環境：${name}。分 4 次量完 32 個位置。`;
          if (t < 3.2) return mode === "raw" ? "剩下的 32 個位置不用。" : mode === "fixed" ? "不管哪種環境，都假設四面散射。" : "從量到的資料判斷環境，再推算其餘位置。";
          return `${name}：平均 ${rate.toFixed(2)}${Math.max(...rates) - rate > 5 ? "，猜錯環境，大幅落後。" : ` ${UNIT}。`}`;
        },
      };
    },
  });

  /* ---------- 埠加權：沒把握的位置先打折 ---------- */
  Scenes.add("weight", {
    ask: "切換選埠作法",
    label: "立體柱狀圖：64 根柱子排成 8 乘 8，高度是估計的訊號強度，藍色是量過的，黃色是推算的。上面有圓球的是被選中的 8 個，最後柱子會變成真實的高度，紅色部分是當初推算的誤差。",
    modes: [["average", "一視同仁", "不管準不準，照樣選"], ["weighted", "本研究：打折", "誤差越大，縮得越短"]],
    source: "論文的模擬通道，挑接近平均的一個，由論文程式算出。論文模擬結果（表 5.8，500 個通道平均）：量 24 個埠、誤差變異數 0.01 時，一視同仁 22.87、打折 24.47 bps/Hz；選中的埠平均有 4.2 個與 7.6 個量過。",
    keys: [["k-deep", "量過的位置"], ["k-gold", "推算的位置"], ["k-bad", "推算的誤差"]],
    warm: 4.6,
    fit: (k) => [...k.boxCorners({ x: -126, y: -106, w: 252, d: 212 }, -17, 0), [-90, -90, 58]],
    build(c) {
      const { P, k, S, box, base, ball, line3, move, still, live } = c, { bar } = tools(c), W = D.weight, C = 22, X = -108, Y = -88, known = new Set(W.ports), top = Math.max(...W.true, ...W.guess), H = 46;
      still(base({ x: -126, y: -106, w: 252, d: 212, r: 8 }) + S(box(X - 8, Y - 8, C * 8 + 12, C * 8 + 12, 0, 5, 3, 0.8), "rd-head", { tone: "hi" }) + S(k.cylinder(100, 40, 20, 0, 5, P, 36), "rd-head", { tone: "hi" }));
      const field = live(), side = live(), order = PORTS.slice().sort((a, b) => col(a) + 7 - row(a) - (col(b) + 7 - row(b)));
      let mode = "average", t = 0;
      const set = () => new Set(W[mode]), times = { average: { pick: 1.4, truth: 2.9 }, weighted: { pick: 2.8, truth: 4.2 } };
      return {
        reset(m) { mode = m; t = 0; },
        step(dt) { t += dt; if (t > times[mode].truth + 4.4) t = 0; },
        draw() {
          const { pick, truth } = times[mode], chosen = set(), up = ease(t / 0.9), cut = mode === "weighted" ? ease((t - 1.2) / 1.1) : 0, real = ease((t - truth) / 0.8);
          for (const p of order) {
            const est = (W.guess[p] / top) * H * mix(1, W.shrink[p], cut), h = mix(est * up, (W.true[p] / top) * H, real), x = X + col(p) * C, y = Y + (7 - row(p)) * C, on = chosen.has(p) && t > pick + (W[mode].indexOf(p) * 0.1);
            bar(field, "b" + p, x, y, C - 6, 5, h, `${known.has(p) ? "sc-deep" : "sc-gold"} ${on || t < pick ? "" : "dim"}`);
            const off = on ? (W.miss[p] / top) * H * real : 0; // 選中的埠：估計和真實差多少
            if (off > 0.4) bar(field, "e" + p, x, y, C - 6, 5 + h, off, "sc-bad");
            if (on) field.put("m" + p, () => ball([0, 0, 0], 5, "ok"), move([x + 8, y + 8, 12.6 + h + off + Math.sin(t * 4 + p) * 0.9]));
          }
          field.end();
          const rate = W.rates[mode === "average" ? 0 : 1]; bar(side, "r", 90, 30, 20, 5, real * rate * 2.4, "sc-ok"); side.path("lv", line3([[86, 54, 5 + W.rates[1] * 2.4], [114, 54, 5 + W.rates[1] * 2.4], [114, 26, 5 + W.rates[1] * 2.4]]), "th-level"); side.end();
        },
        note() {
          const { pick, truth } = times[mode], n = W[mode].filter((p) => known.has(p)).length;
          if (t < 1.2) return "量 24 個，其餘 40 個用推算的。";
          if (t < pick) return "誤差大的位置先打折，黃柱縮得比較多。";
          if (t < truth) return `挑出的 8 個裡，有 ${n} 個是量過的。`;
          return mode === "average" ? `揭曉：有幾個猜錯很多，總和速率 ${W.rates[0].toFixed(1)}。` : `揭曉：選中的都很準，總和速率 ${W.rates[1].toFixed(1)}。`;
        },
      };
    },
  });

  /* ---------- 移動速度：同調時間裡能傳多少資料 ---------- */
  Scenes.add("speed", {
    ask: "切換移動速度",
    label: "立體示意：四條軌道分別代表量 24、32、48、64 個位置，每條軌道依序是量測、運算、傳資料。透明的牆代表通道過期的時間，移動越快，牆越靠左。",
    modes: [["walk", "走路", "時速 3 公里"], ["ride", "慢騎", "時速 10 公里"], ["drive", "開車", "時速 30 公里"]],
    source: "長度照論文的時間換算：3GPP 通道、誤差變異數 0.10，運算時間是筆電 4 個執行緒的中位數。右側柱子是扣掉量測和運算後的淨速率（表 5.18）。",
    keys: [["k-gold", "量測"], ["k-deep", "運算"], ["k-ok", "傳資料"]],
    warm: 3.4,
    fit: (k) => [...k.boxCorners({ x: -184, y: -104, w: 368, d: 212 }, -17, 0), [-150, -88, 36]],
    build(c) {
      const { P, k, S, box, paint, quad, range, base, tree, person, vehicle, line3, move, still, live } = c, { bar, plaza } = tools(c), V = D.speed, X = -166, MS = 52, ROW = (i) => -14 + i * 29;
      still(base({ x: -184, y: -104, w: 368, d: 212, r: 8 }) + plaza(-180, -100, 360, 22, 4) + paint(quad(-183, -76, 183, -36), 0, "rd-asphalt") + range(-172, 160, 24).map((x) => paint(quad(x, -57, x + 12, -55.6), 0, "rd-white")).join("") + plaza(-180, -34, 360, 138) +
        range(-150, 170, 64).map((x) => tree(x, -90, 11)).join("") + V.ports.map((_, i) => S(box(X - 5, ROW(i) - 2, 5.44 * MS + 10, 18, 2.6, 2.4, 2, 0.4), "rd-head", { tone: "hi" }) + S(box(134, ROW(i) - 2, 22, 18, 2.6, 2.4, 2, 0.4), "rd-steel", { tone: "hi" }) +
        range(1, V.ports[i] / 8, 1).map((j) => S(k.cylinder(X - 9.5 + ((j - 1) % 2) * 4.4, ROW(i) + 1 + ((j - 1) >> 1) * 4.6, 1.8, 2.6, 2.4, P, 12), "sc-gold")).join("")).join(""));
      const road = live(), rows = live(), nets = live();
      const KMH = { walk: 3, ride: 10, drive: 30 };
      let mode = "walk", t = 0, go = -120, wall = 5.44;
      const LEN = 5.2, limit = () => T.coherence(KMH[mode]), net = (i) => T.net(V.rate[i], V.ports[i], V.compute[i], KMH[mode]);
      const best = () => { const list = V.ports.map((_, i) => net(i)), top = Math.max(...list); return top > 0 ? list.indexOf(top) : -1; };
      return {
        reset(m) { mode = m; t = 0; },
        step(dt) { t += dt; if (t > LEN) t = 0; go += dt * KMH[mode] * 3; if (go > 160) go = -160; wall += (limit() - wall) * Math.min(1, dt * 5); },
        draw() {
          const x = go, bob = Math.abs(Math.sin(x * 0.35)) * 0.8;
          if (mode === "walk") road.put("me", () => person(0, 0, 0, "t2", true), move([x, -46, 0.4 + bob])); else road.put(mode, () => `<g class="rd-car t${mode === "ride" ? 1 : 3}">${vehicle(mode === "ride" ? "scooter" : "car", 0)}</g>`, move([x, -46, 0]));
          road.end();
          const head = clamp(t / 2.2) * wall, top = best();
          V.ports.forEach((q, i) => {
            const parts = [["sc-gold", T.pilots(q)], ["sc-deep", V.compute[i]], ["sc-ok", 99]]; let a = 0;
            parts.forEach(([cls, len], j) => { const b = Math.min(a + len, head); if (b > a + 0.004) bar(rows, `s${i}${j}`, X + a * MS, ROW(i), (b - a) * MS, 5, 9, cls, 1, 14); a += len; });
            if (t > 2.2 && !net(i)) { const p = k.iso([X + wall * MS + 12, ROW(i) + 7, 12], P); rows.path("no" + i, `M${p[0] - 6} ${p[1] - 6}l12 12m0 -12l-12 12`, "th-cross"); }
          });
          const g = X + wall * MS; rows.path("gate", line3([[g, -20, 2.6], [g, 100, 2.6], [g, 100, 34], [g, -20, 34]]) + "Z", "th-gate"); rows.end();
          V.ports.forEach((_, i) => bar(nets, "n" + i, 137, ROW(i), 14, 5, ease((t - 2.2) / 0.7) * net(i) * 2, i === top ? "sc-ok" : "rd-steel")); nets.end();
        },
        note() {
          const i = best(), ms = limit().toFixed(2);
          if (t < 2.4) return `通道 ${ms} 毫秒後過期，量測和運算要在這之前做完。`;
          return i < 0 ? `只有 ${ms} 毫秒，這台筆電來不及算完，沒有時間傳資料。` : `量 ${V.ports[i]} 個最划算，淨速率 ${net(i).toFixed(2)} ${UNIT}。`;
        },
      };
    },
  });

  /* ---------- 寬頻：所有子載波共用一組埠 ---------- */
  Scenes.add("band", {
    ask: "切換選埠範圍",
    label: "立體示意：後方是 8 乘 8 的埠面板，前方 16 根柱子是頻帶裡 16 個不同頻率的速率。掃描框移動時，面板顯示那個頻率使用的埠。",
    modes: [["centre", "只看中間頻率", "其他頻率不一定適合"], ["shared", "本研究", "看整個頻帶"], ["own", "各選各的", "開關做不到，當對照"]],
    source: "3GPP 模擬通道，頻寬 400 MHz，挑接近平均的一個。論文模擬 2,000 個通道的平均（表 5.23）：只看中間 20.64、看整個頻帶 21.87、各選各的 23.75、分散固定陣列 16.42 bps/Hz。",
    keys: [["k-deep", "各頻率的速率"], ["k-gold", "選埠時參考的頻率"], ["k-bad", "紅虛線：平均"]],
    warm: 2.4,
    fit: (k) => [...k.boxCorners({ x: -176, y: -84, w: 352, d: 158 }, -17, 0), [-60, -58, 92], [150, 10, 70]],
    build(c) {
      const { P, k, S, box, base, ball, line3, move, still, live } = c, { face, bar, plaza } = tools(c), F = face(-52, -52, 14, 9.6), B = D.band, X = (i) => -160 + i * 20.2, Y = 22, H = 2.3;
      still(base({ x: -176, y: -84, w: 352, d: 158, r: 8 }) + plaza(-172, -80, 344, 150) + F.board() + F.holes() + S(box(-170, Y - 7, 340, 28, 2.6, 3, 2, 0.6), "rd-head", { tone: "hi" }));
      const wall = live(), rows = live();
      let mode = "centre", t = 0, shown = B.centre.rates.map(() => 0);
      const at = () => Math.floor(t * 2.2) % 16, portsNow = () => (mode === "own" ? B.own.ports[at()] : B[mode].ports);
      return {
        reset(m) { mode = m; t = 0; },
        step(dt) { t += dt; shown = shown.map((v, i) => v + (B[mode].rates[i] - v) * Math.min(1, dt * 4)); },
        draw() {
          const i = at(), avg = mean(shown);
          portsNow().forEach((p, j) => wall.put("p" + j, () => ball([0, 0, 0], 4, "sun"), move(F.at(p, 1))));
          wall.path("wire", line3([[-13, -50, 12], [-13, Y - 14, 3], [X(i) + 7, Y - 14, 3], [X(i) + 7, Y, 5.6]]), "sc-ray"); wall.end();
          shown.forEach((v, j) => { bar(rows, "b" + j, X(j), Y, 14, 5.6, v * H, mode === "shared" || (mode === "centre" && (j === 7 || j === 8)) || (mode === "own" && j === i) ? "sc-gold" : "sc-deep"); });
          rows.path("avg", line3([[X(0) - 4, Y + 14, 5.6 + avg * H], [X(15) + 18, Y + 14, 5.6 + avg * H]]), "th-level strong");
          rows.path("me", line3([[X(i) - 2, Y + 14.4, 5.6], [X(i) + 16, Y + 14.4, 5.6], [X(i) + 16, Y + 14.4, 9 + shown[i] * H], [X(i) - 2, Y + 14.4, 9 + shown[i] * H]]) + "Z", "sc-win"); rows.end();
        },
        note() { const a = mean(B[mode].rates).toFixed(1); return { centre: `只照中間頻率選，其他頻率不一定適合。平均 ${a}。`, shared: `16 個頻率一起考慮，選出折衷的一組。平均 ${a}。`, own: `每個頻率換一組埠最好，平均 ${a}，但開關做不到。` }[mode]; },
      };
    },
  });

  /* ---------- 三份公開的實測資料 ---------- */
  const FIELD = { room: { name: "會議室", fixed: 16.75, ours: 23.84, gain: 2.38 }, street: { name: "室外街道", fixed: 19.71, ours: 22.76, gain: 1.05 }, blocked: { name: "被遮住的房間", fixed: 20.49, ours: 24.27, gain: 0.24 } };
  Scenes.add("field", {
    ask: "切換實測地點",
    label: "立體示意：依序是會議室、室外街道、直視路徑被金屬板擋住的房間。右側兩根柱子比較固定陣列和本研究的總和速率。",
    modes: [["room", "會議室", "28 GHz"], ["street", "室外街道", "1.272 GHz"], ["blocked", "被遮住的房間", "1.272 GHz"]],
    source: "場景是示意，數字是論文用公開實測資料算出的結果（表 5.22）。固定陣列取孔徑中央和分散兩種排法中較好的一種；通道誤差大是指誤差變異數 0.10、量測全部的埠。",
    keys: [["k-steel", "較好的固定陣列"], ["k-ok", "本研究"]],
    warm: 1.6,
    fit: (k) => [...k.boxCorners({ x: -170, y: -110, w: 340, d: 220 }, -17, 0), [-160, -100, 62], [-20, -104, 58]],
    build(c) {
      const { P, k, S, L, box, paint, quad, range, pane, base, building, tree, bench, planter, ball, person, line3, move, still, live } = c, { bar, plaza } = tools(c);
      still(base({ x: -170, y: -110, w: 340, d: 220, r: 8 }) + plaza(96, -40, 66, 84));
      const scene = live(), top = live();
      const panel = (x, y, z, cols = 8, rows = 8) => S(box(x + cols * 2, y - 3, 4, 3, 2.6, z - 2.6, 0.5), "rd-steel") + S(box(x - 2, y - 4, cols * 4.4 + 4, 4, z - 2, rows * 4.4 + 4, 0.8, 0.4), "rd-head", { tone: "hi" }) + `<path class="th-gold" d="${range(0, cols * rows - 1, 1).map((i) => k.sideRing([x + 2.2 + (i % cols) * 4.4, y + 0.2, z + 2.2 + Math.floor(i / cols) * 4.4], 1.3, "y", P)).join("")}"/>`;
      const chair = (x, y, back) => { const seat = S(box(x, y, 11, 11, 2.6, 8, 1.4, 0.4), "sc-dark"), rest = S(box(x, back > 0 ? y + 9 : y, 11, 2.4, 10.6, 11, 0.8), "sc-dark"); return back > 0 ? seat + rest : rest + seat; };
      const floor = (cls = "jp-floor") => S(k.slabOf({ x: -162, y: -102, w: 244, d: 204, r: 5 }, 0, 2.6, P, 6, 0.6), cls);
      const SET = {
        room: { tx: [-112, -62, 34], users: [[-60, -30], [6, -30], [-38, 60], [28, 60]], back: () => floor() + S(box(-158, -100, 236, 4, 2.6, 52, 0.6), "rd-wall-c", { tone: "hi" }) + S(box(-34, -96, 98, 2, 17, 34, 0.8), "rd-head", { tone: "hi" }) + pane("y", -93.8, -31, 61, 20, 48, "th-screen") + panel(-130, -62, 16), mid: () => chair(-66, -36, -1) + chair(0, -36, -1), front: () => [[-78, 0], [46, 0], [-78, 28], [46, 28]].map(([x, y]) => S(box(x, y, 4, 4, 2.6, 8.4, 0.5), "rd-steel")).join("") + S(box(-86, -8, 146, 44, 11, 3.4, 5, 0.6), "rd-wood", { tone: "hi" }) + S(box(-50, 6, 16, 11, 14.4, 1, 0.8), "rd-head") + S(box(8, 12, 16, 11, 14.4, 1, 0.8), "rd-head"), after: () => chair(-44, 54, 1) + chair(22, 54, 1) },
        street: { tx: [-101, -54, 44], users: [[-118, 74], [-52, 62], [10, 80], [58, 58]], back: () => floor("rd-walk") + paint(quad(-162, -22, 82, 36), 2.7, "rd-asphalt") + range(-154, 60, 24).map((x) => paint(quad(x, 6, x + 12, 7.4), 2.8, "rd-white")).join("") + building({ x: -64, y: -98, w: 92, d: 44, floors: 3, cls: "rd-wall-a", bays: 5, side: 3, tank: true }) + tree(-150, -84, 14) + tree(52, -80, 14) + panel(-122, -54, 34, 8, 4), mid: () => "", front: () => "", after: () => bench(-20, 92) + tree(-150, 88, 11) },
        blocked: { tx: [-101, -62, 26], bounce: [-10, -94, 26], users: [[-96, 78], [-44, 60], [12, 76], [54, 44]], back: () => floor() + S(box(-158, -100, 236, 4, 2.6, 52, 0.6), "rd-wall-b", { tone: "hi" }) + panel(-122, -62, 16, 8, 4), mid: () => S(box(-144, -14, 84, 4, 2.6, 46, 0.6), "rd-steel", { tone: "hi", lit: true }) + L(k.segment([-116, -9.8, 4], [-116, -9.8, 48], P) + k.segment([-88, -9.8, 4], [-88, -9.8, 48], P), "mid"), front: () => "", after: () => planter(-20, 88, 40, 8) },
      };
      let mode = "room", t = 0, shown = [0, 0];
      return {
        reset(m) { mode = m; t = 0; shown = [0, 0]; },
        step(dt) { t += dt; const f = FIELD[mode]; shown = [f.fixed, f.ours].map((v, i) => shown[i] + (v - shown[i]) * Math.min(1, dt * 3.4)); },
        draw() {
          const s = SET[mode]; for (const part of ["back", "mid", "front"]) scene.put(part + mode, s[part], "");
          s.users.map((u, i) => [u, i]).sort((a, b) => a[0][0] + a[0][1] - b[0][0] - b[0][1]).forEach(([[x, y], i]) => scene.put("u" + i, () => person(0, 0, 0, `u${i}`, true), move([x, y, 2.6]))); scene.put("after" + mode, s.after, ""); scene.end();
          s.users.forEach(([x, y], i) => { const way = [s.tx, ...(s.bounce ? [s.bounce] : []), [x, y, 22]], m = way.length - 1; top.path("w" + i, line3(way), `th-way u${i}`); for (let j = 0; j < 3; j++) { const f = ((t * 0.45 + j / 3 + i * 0.13) % 1) * m, a = Math.min(m - 1, Math.floor(f)); top.put(`d${i}${j}`, () => ball([0, 0, 0], 2.2, `u${i}`), move(mix(way[a], way[a + 1], f - a))); } });
          bar(top, "a", 106, -8, 18, 2.6, shown[0] * 2.4, "rd-steel"); bar(top, "b", 132, -8, 18, 2.6, shown[1] * 2.4, "sc-ok"); top.end();
        },
        note() { const f = FIELD[mode], up = ((f.ours / f.fixed - 1) * 100).toFixed(1); return t % 9 < 5 ? `${f.name}：固定陣列 ${f.fixed}，本研究 ${f.ours}，高 ${up}%。` : `通道誤差大時，推算通道能再加 ${f.gain} ${UNIT}。`; },
      };
    },
  });

  /* ---------- 需要神經網路嗎：同樣的時間能做幾次 ---------- */
  const RACE = { plain: [26.95, 26.09], other: [24.52, 18.74], swap: [27.17, 27.15] }, TIME = [0.31, 10.2];
  Scenes.add("ai", {
    ask: "切換比較條件",
    label: "立體示意：左邊小機器是貪婪選埠，右邊大機器是神經網路。每完成一次選埠就疊上一片面板，旁邊的柱子是總和速率。",
    modes: [["plain", "只選一次", "都不換埠"], ["other", "換到新環境", "網路沒看過的街道"], ["swap", "都加上換埠", "差距幾乎消失"]],
    source: "疊放的速度照論文量到的時間：含換埠的完整流程 0.31 毫秒對 10.2 毫秒，約 33 倍（表 5.16 與內文），畫面放慢播放。速率為論文模擬結果（表 5.3、5.14），網路是完整注意力的 PVT，只用 Clarke 通道訓練。",
    keys: [["k-ok", "貪婪選埠"], ["k-pink", "神經網路"]],
    warm: 2.6,
    fit: (k) => [...k.boxCorners({ x: -176, y: -92, w: 352, d: 184 }, -17, 0), [30, -70, 78]],
    build(c) {
      const { P, k, S, L, box, base, line3, move, still, live } = c, { bar, plaza } = tools(c);
      const plate = () => S(box(0, 0, 34, 34, 0, 1.3, 2), "sc-sky", { tone: "hi" });
      const layers = [[62, 0], [50, 13], [38, 26], [26, 39]].map(([w, z]) => S(box(64 - w / 2, -46 - w / 2, w, w, 6 + z, 9, 2, 0.6), "sc-pinkb", { tone: "hi", inner: L(k.sideSeam({ x: 64 - w / 2, y: -46 - w / 2, w, d: w, r: 2 }, 10 + z, P, 4), "mid") })).join("");
      still(base({ x: -176, y: -92, w: 352, d: 184, r: 8 }) + plaza(-170, -86, 158, 172) + plaza(8, -86, 162, 172) + S(box(26, -84, 76, 76, 2.6, 3.4, 3, 0.6), "rd-head", { tone: "hi" }) + layers +
        S(box(-122, -62, 34, 34, 2.6, 5, 2, 0.6), "rd-head", { tone: "hi" }) + S(box(-117, -57, 24, 24, 7.6, 7, 2, 0.6), "sc-ok", { tone: "hi" }) + [-128, 42].map((x) => S(box(x - 5, 21, 44, 44, 2.6, 3, 3, 0.6), "rd-steel", { tone: "hi" })).join(""));
      const work = live(), SLOW = 4.4 / TIME[1]; // 網路做一次用 4.4 秒播放
      let mode = "plain", t = 0, shown = [0, 0];
      const LEN = 4.4 + 2.4, count = (i) => Math.min(i ? 1 : 32, Math.floor(Math.min(t, 4.4) / (TIME[i] * SLOW) + 1e-6));
      return {
        reset(m) { mode = m; t = 0; shown = [0, 0]; },
        step(dt) { t += dt; if (t > LEN) t = 0; shown = RACE[mode].map((v, i) => shown[i] + (v - shown[i]) * Math.min(1, dt * 3)); },
        draw() {
          bar(work, "a", -50, -62, 20, 2.6, shown[0] * 2.5, "sc-ok"); bar(work, "b", 134, -44, 20, 2.6, shown[1] * 2.5, "sc-pinkb");
          const f = clamp(t / 4.4), z = 2.6 + 3 + f * 52; if (f < 1) work.path("beam", line3([[31, -13, z], [97, -13, z], [97, -79, z]]), "th-scan");
          const part = (Math.min(t, 4.4) / (TIME[0] * SLOW)) % 1;
          if (f < 1) { work.path("pulse", k.ring(-105, -45, 4 + part * 9, 14.8, P, 28), "th-target", 1 - part); work.put("fly", plate, move([-128, mix(-30, 26, ease(part)), 5.6 + count(0) * 1.6 + Math.sin(part * Math.PI) * 14]), part > 0.1 ? 1 : 0); }
          [-128, 42].forEach((x, i) => { for (let j = 0; j < count(i); j++) work.put(`p${i}-${j}`, plate, move([x, 26, 5.6 + j * 1.6])); });
           work.end();
        },
        note() { const [a, b] = RACE[mode]; return t < 4.4 ? `網路算 1 次的時間，貪婪加換埠可以做 ${Math.floor(TIME[1] / TIME[0] + 0.1)} 次。` : { plain: `貪婪選埠 ${a}，神經網路 ${b}。簡單的方法比較好。`, other: `換到沒看過的街道，網路只剩 ${b}，貪婪選埠 ${a}。`, swap: `都換 3 輪之後，${a} 對 ${b}，幾乎一樣。` }[mode]; },
      };
    },
  });
})();
