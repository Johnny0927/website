/* 各動畫背後的計算，不碰畫面，tests/check.mjs 會測。
   這些是縮小的示範，用來說明原理；論文的數字只寫在各場景的出處那一行。 */
(function (root) {
  const random = (seed) => {
    let r = seed >>> 0;
    const next = () => { r = (r + 0x6d2b79f5) >>> 0; let t = Math.imul(r ^ (r >>> 15), 1 | r); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    next.normal = () => Math.sqrt(-2 * Math.log(next() + 1e-12)) * Math.cos(2 * Math.PI * next());
    return next;
  };

  /* ---------- Star Transformer：連線數 ---------- */
  const fullLinks = (n) => { const out = []; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) out.push([i, j]); return out; };
  // 左右鄰居 n 條，加上中央節點 n 條（-1 代表中央節點）
  const starLinks = (n) => [...Array(n)].map((_, i) => [i, (i + 1) % n]).concat([...Array(n)].map((_, i) => [i, -1]));

  /* ---------- 停車場：重疊比例與 NMS ---------- */
  const area = (p) => p.reduce((s, [x, y], i) => { const [a, b] = p[(i + 1) % p.length]; return s + x * b - a * y; }, 0) / 2;
  const ccw = (p) => (area(p) < 0 ? [...p].reverse() : p);
  function overlap(p, q) { // 兩個凸多邊形的交集面積
    let out = ccw(p); const c = ccw(q);
    for (let i = 0; i < c.length && out.length; i++) {
      const [ax, ay] = c[i], [bx, by] = c[(i + 1) % c.length], side = ([x, y]) => (bx - ax) * (y - ay) - (by - ay) * (x - ax), cut = [];
      out.forEach((a, j) => {
        const b = out[(j + 1) % out.length], sa = side(a), sb = side(b);
        if (sa >= 0) cut.push(a);
        if (sa >= 0 !== sb >= 0) { const t = sa / (sa - sb); cut.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
      });
      out = cut;
    }
    return out.length < 3 ? 0 : Math.abs(area(out));
  }
  const iou = (p, q) => { const i = overlap(p, q); return i / (Math.abs(area(p)) + Math.abs(area(q)) - i); };
  // 從分數最高的框開始，刪掉和它重疊超過門檻的框
  function nms(boxes, limit) {
    const left = [...boxes].sort((a, b) => b.score - a.score), steps = [];
    while (left.length) {
      const keep = left.shift(), gone = [];
      for (let i = left.length - 1; i >= 0; i--) if (iou(keep.poly, left[i].poly) > limit) gone.push(...left.splice(i, 1));
      steps.push({ keep, gone });
    }
    return steps;
  }

  // 停車場的車位和三種框。框是照鏡頭畫面算的：斜著看，相鄰的車本來就會疊在一起
  const CAR = [34, 16, 15], HEADING = (-75 * Math.PI) / 180;
  function parking(iso, P) {
    const rand = random(11), cars = [];
    for (const [y, x0, skip, tight] of [[-50, -128, [5], [8, 9, 10]], [44, -134, [3, 11], [6, 7]]]) {
      for (let i = 0, x = x0; i < 14; i++) { if (!skip.includes(i)) cars.push({ x, y, tint: Math.floor(rand() * 5) }); x += tight.includes(i) ? 18 : 20.4; }
    }
    const cos = Math.cos(HEADING), sin = Math.sin(HEADING), o = iso([0, 0, 0], P), h = iso([cos, sin, 0], P), tilt = Math.atan2(h[1] - o[1], h[0] - o[0]);
    const rect = (car, ang, grow) => {
      const pts = [0, CAR[2]].flatMap((z) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => iso([car.x + (a * CAR[0] * cos - b * CAR[1] * sin) / 2, car.y + (a * CAR[0] * sin + b * CAR[1] * cos) / 2, z], P)));
      const u = [Math.cos(ang), Math.sin(ang)], v = [-u[1], u[0]], on = (w) => pts.map((p) => p[0] * w[0] + p[1] * w[1]);
      const [a0, a1, b0, b1] = [Math.min(...on(u)) - grow, Math.max(...on(u)) + grow, Math.min(...on(v)) - grow, Math.max(...on(v)) + grow];
      return [[a0, b0], [a1, b0], [a1, b1], [a0, b1]].map(([s, t]) => [u[0] * s + v[0] * t, u[1] * s + v[1] * t]);
    };
    const make = (ang, copies) => cars.flatMap((car, i) => [...Array(copies)].map((_, j) => ({ car: i, score: 0.95 - j * 0.12 - rand() * 0.1, poly: rect(car, ang, j * 1.6) })));
    return { cars, hbb: make(0, 3), obb: make(tilt, 3), one: make(tilt, 1) };
  }
  const NMS_LIMIT = 0.2;

  /* ---------- Swin：一個物件被視窗切成幾段 ---------- */
  // cells：物件佔用的格子；shifts：每一層視窗的位移；同一個視窗裡的格子可以互相看到
  function pieces(cells, size, shifts) {
    const up = cells.map((_, i) => i), find = (i) => (up[i] === i ? i : (up[i] = find(up[i])));
    for (const s of shifts) {
      const first = new Map();
      cells.forEach(([x, y], i) => { const key = `${Math.floor((x + s) / size)},${Math.floor((y + s) / size)}`; if (first.has(key)) up[find(i)] = find(first.get(key)); else first.set(key, i); });
    }
    const groups = new Map();
    cells.forEach((c, i) => { const g = find(i); if (!groups.has(g)) groups.set(g, []); groups.get(g).push(c); });
    return [...groups.values()];
  }

  /* ---------- 小波：一層 Haar 分解、軟門檻、還原 ---------- */
  function haar(img, w, h) {
    const W = w / 2, H = h / 2, ll = [], lh = [], hl = [], hh = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = 2 * y * w + 2 * x, a = img[i], b = img[i + 1], c = img[i + w], d = img[i + w + 1];
      ll.push((a + b + c + d) / 2); lh.push((a - b + c - d) / 2); hl.push((a + b - c - d) / 2); hh.push((a - b - c + d) / 2);
    }
    return { ll, lh, hl, hh };
  }
  function unhaar({ ll, lh, hl, hh }, w, h) {
    const W = w / 2, out = Array(w * h);
    ll.forEach((l, n) => {
      const x = n % W, y = Math.floor(n / W), i = 2 * y * w + 2 * x, a = lh[n], b = hl[n], c = hh[n];
      out[i] = (l + a + b + c) / 2; out[i + 1] = (l - a + b - c) / 2; out[i + w] = (l + a - b - c) / 2; out[i + w + 1] = (l - a - b + c) / 2;
    });
    return out;
  }
  const soft = (list, t) => list.map((v) => Math.sign(v) * Math.max(0, Math.abs(v) - t));
  function denoise(img, w, h, levels = 2) {
    const c = haar(img, w, h), sorted = c.hh.map(Math.abs).sort((a, b) => a - b);
    const t = (sorted[sorted.length >> 1] / 0.6745) * Math.sqrt(2 * Math.log(img.length)); // 通用門檻
    const ll = levels > 1 ? denoise(c.ll, w / 2, h / 2, levels - 1) : c.ll;
    return unhaar({ ll, lh: soft(c.lh, t), hl: soft(c.hl, t), hh: soft(c.hh, t) }, w, h);
  }

  /* ---------- 通道圖：LS 初估 → 多尺度 → 全域修正 ---------- */
  const N = 10;
  const wave = (f, x) => Math.cos((Math.PI * f * (2 * x + 1)) / (2 * N));
  const channel = [...Array(N * N)].map((_, i) => { const r = Math.floor(i / N), c = i % N; return 0.5 + 0.3 * wave(1, r) * wave(2, c) + 0.22 * wave(3, r) * wave(1, c); });
  const noisy = (rand, sigma = 0.3) => channel.map((v) => v + sigma * rand.normal());
  function blur(m, reach) {
    return m.map((_, i) => { const r = Math.floor(i / N), c = i % N; let s = 0, n = 0; for (let y = Math.max(0, r - reach); y <= Math.min(N - 1, r + reach); y++) for (let x = Math.max(0, c - reach); x <= Math.min(N - 1, c + reach); x++) { s += m[y * N + x]; n++; } return s / n; });
  }
  const multiScale = (m) => { const a = blur(m, 1), b = blur(m, 2); return m.map((v, i) => 0.15 * v + 0.65 * a[i] + 0.2 * b[i]); };
  // 用整張圖一起找出最主要的幾個變化（二維餘弦轉換），再還原
  const COS = [...Array(N)].map((_, f) => [...Array(N)].map((_, x) => wave(f, x) * Math.sqrt((f ? 2 : 1) / N)));
  function globalFix(m, keep = 3) {
    const f = [];
    for (let u = 0; u < N; u++) for (let v = 0; v < N; v++) { let s = 0; for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) s += m[r * N + c] * COS[u][r] * COS[v][c]; f.push([Math.abs(s), s, u, v]); }
    const top = f.sort((a, b) => b[0] - a[0]).slice(0, keep);
    return m.map((_, i) => top.reduce((s, [, g, u, v]) => s + g * COS[u][Math.floor(i / N)] * COS[v][i % N], 0));
  }
  const nmse = (m) => m.reduce((s, v, i) => s + (v - channel[i]) ** 2, 0) / channel.reduce((s, v) => s + v * v, 0);

  /* ---------- GRU：閘門決定保留多少舊狀態（論文式 3 到 6 的一維版本） ---------- */
  function gru(state, seen) {
    const gap = Math.abs(seen - state.h) / 26, z = 1 / (1 + Math.exp(1.9 - 0.5 * gap)); // 更新閘門
    return { h: (1 - z) * state.h + z * seen, z };
  }

  /* ---------- 鳳梨：把品種、病害的機率加回嚴重度 ---------- */
  // 類別順序：品種 2 × 病害 2 × 嚴重度 2
  const compensate = (px, py, pz, a = 1, b = 1) => pz.map((p, i) => ({ z: p, y: b * py[i >> 1], x: a * px[i >> 2], sum: p + b * py[i >> 1] + a * px[i >> 2] }));
  // 五株示範：truth 是正確類別；機率是為了說明而設計的，不是論文數據
  const PLANTS = [
    { truth: 3, px: [0.86, 0.14], py: [0.07, 0.72, 0.05, 0.16], pz: [0.03, 0.04, 0.1, 0.27, 0.03, 0.05, 0.14, 0.34] },
    { truth: 0, px: [0.9, 0.1], py: [0.7, 0.16, 0.08, 0.06], pz: [0.36, 0.2, 0.1, 0.08, 0.1, 0.06, 0.06, 0.04] },
    { truth: 5, px: [0.12, 0.88], py: [0.14, 0.05, 0.7, 0.11], pz: [0.05, 0.33, 0.04, 0.06, 0.12, 0.3, 0.05, 0.05] },
    { truth: 6, px: [0.15, 0.85], py: [0.05, 0.1, 0.12, 0.73], pz: [0.04, 0.05, 0.06, 0.08, 0.07, 0.06, 0.37, 0.27] },
    { truth: 2, px: [0.8, 0.2], py: [0.1, 0.68, 0.04, 0.18], pz: [0.06, 0.04, 0.3, 0.16, 0.05, 0.04, 0.33, 0.02] },
  ];
  const CLASSES = ["台農 17 號", "台農 20 號"].flatMap((x) => ["心腐病", "日燒"].flatMap((y) => ["輕", "重"].map((z) => `${x}、${y}、${z}`)));
  const best = (list) => list.indexOf(Math.max(...list));

  /* ---------- 開合跳：手肘高過肩膀，再放下來，才算一次 ---------- */
  function jumpCounter() { let up = false, count = 0; return { see(elbow, shoulder) { if (elbow > shoulder) up = true; else if (up && elbow < shoulder - 4) { up = false; count++; } return count; }, get up() { return up; }, get count() { return count; } }; }

  /* ---------- 點餐：小計與會員折扣（價格為示意） ---------- */
  const bill = (prices, member) => { const sum = prices.reduce((a, b) => a + b, 0); return { sum, pay: member ? Math.round(sum * 0.9) : sum }; };

  /* ---------- 跟車：依超音波量到的距離調整車速 ---------- */
  const KEEP = 34; // 目標車距（模型上的格數）
  function followCar(mode) {
    const s = { t: 0, lead: 74, leadV: 40, me: 0, v: 40, lane: 0, aim: 0, gap: KEEP, pass: 0 };
    s.step = (dt) => {
      s.t += dt;
      const slow = mode === "pass" ? 16 : 40 + 22 * Math.sin(s.t * 0.9) - (s.t % 11 > 8.6 ? 26 : 0);
      s.leadV += Math.max(-60 * dt, Math.min(40 * dt, slow - s.leadV));
      s.gap = s.lead - s.me - 40; // 兩車車身中心差減去車長
      const same = Math.abs(s.lane) < 0.6, ahead = s.gap > -40;
      if (mode === "pass") {
        if (s.aim === 0 && ahead && s.gap < 40) s.aim = 1;                 // 前車太慢：換到旁邊車道
        else if (s.aim === 1 && s.lead - s.me < -64) s.aim = 0;            // 超過去了：換回來
      }
      const want = same && ahead ? s.leadV + (s.gap - KEEP) * 1.6 : 52;
      s.v += Math.max(-90 * dt, Math.min(50 * dt, Math.max(0, Math.min(70, want)) - s.v));
      s.lane += Math.max(-1.1 * dt, Math.min(1.1 * dt, s.aim - s.lane));
      s.lead += s.leadV * dt; s.me += s.v * dt;
      if (mode === "pass" && s.aim === 0 && s.lane === 0 && s.lead - s.me < -120) { s.lead = s.me + 170; s.pass++; } // 前面又遇到下一台
    };
    return s;
  }

  /* ---------- PCB：六種瑕疵（專題資料集的類別） ---------- */
  const DEFECTS = [["missing_hole", "缺孔"], ["mouse_bite", "鼠咬"], ["open_circuit", "斷路"], ["short", "短路"], ["spur", "毛刺"], ["spurious_copper", "殘銅"]];

  root.SceneModels = { random, parking, NMS_LIMIT, CAR, HEADING, PLANTS, CLASSES, fullLinks, starLinks, overlap, iou, nms, pieces, haar, unhaar, denoise, channel, noisy, multiScale, globalFix, nmse, gru, compensate, best, jumpCounter, bill, followCar, KEEP, DEFECTS };
})(typeof window === "undefined" ? globalThis : window);
