/* 碩士論文的選埠與波束計算（論文第四章第二、五節），不碰畫面。
   和論文程式 fast_core.py 逐一核對過，見 tests/check.mjs。
   通道 h 是 K×N 的複數矩陣，存成 [實部, 虛部, …]；埠的編號 = 行 × 8 + 列。 */
(function (root) {
  const K = 4, N = 64, M = 8, S2 = 10 ** -1.5; // 4 位用戶、64 個候選埠、啟動 8 個、訊雜比 15 dB
  const unpack = (list) => Float64Array.from(list, (v) => v / 1e4);
  const zeros = () => ({ r: new Float64Array(K * K), i: new Float64Array(K * K) });

  // Gram 矩陣 Q = Hs·Hsᴴ；一組埠的好壞只和它有關
  function add(Q, h, n, port, sign) {
    for (let a = 0; a < K; a++) for (let b = 0; b < K; b++) {
      const p = 2 * (a * n + port), q = 2 * (b * n + port), ar = h[p], ai = h[p + 1], br = h[q], bi = h[q + 1];
      Q.r[a * K + b] += sign * (ar * br + ai * bi); Q.i[a * K + b] += sign * (ai * br - ar * bi);
    }
    return Q;
  }
  const gram = (h, ports, n = N) => ports.reduce((Q, p) => add(Q, h, n, p, 1), zeros());
  const copy = (A) => ({ r: A.r.slice(), i: A.i.slice() });
  function inverse(A) { // 小型正定矩陣，高斯消去
    const { r, i } = copy(A);
    for (let p = 0; p < K; p++) {
      const d = 1 / r[p * K + p]; r[p * K + p] = 1; i[p * K + p] = 0;
      for (let l = 0; l < K; l++) { r[p * K + l] *= d; i[p * K + l] *= d; }
      for (let a = 0; a < K; a++) if (a !== p) {
        const fr = r[a * K + p], fi = i[a * K + p]; r[a * K + p] = 0; i[a * K + p] = 0;
        for (let l = 0; l < K; l++) { const x = r[p * K + l], y = i[p * K + l]; r[a * K + l] -= fr * x - fi * y; i[a * K + l] -= fr * y + fi * x; }
      }
    }
    return { r, i };
  }
  const ridge = (Q, v) => { const A = copy(Q); for (let k = 0; k < K; k++) A.r[k * K + k] += v; return A; };

  // WMMSE（式 10 到 12）：回傳最高的總和速率和各用戶的速率
  function wmmse(Q, iters = 25, s2 = S2) {
    let X = inverse(ridge(Q, K * s2)), best = { rate: -1, users: null };
    for (let t = 0; ; t++) {
      const G = zeros(); let pw = 0;
      for (let a = 0; a < K; a++) for (let b = 0; b < K; b++) {
        let x = 0, y = 0;
        for (let l = 0; l < K; l++) { const p = a * K + l, q = l * K + b; x += Q.r[p] * X.r[q] - Q.i[p] * X.i[q]; y += Q.r[p] * X.i[q] + Q.i[p] * X.r[q]; }
        G.r[a * K + b] = x; G.i[a * K + b] = y; pw += X.r[a * K + b] * x + X.i[a * K + b] * y;
      }
      const c2 = 1 / Math.max(pw, 1e-20), c = Math.sqrt(c2), users = [], d = [], er = [], ei = []; let mu = 0, rate = 0;
      for (let a = 0; a < K; a++) {
        let rx = s2;
        for (let b = 0; b < K; b++) rx += (G.r[a * K + b] ** 2 + G.i[a * K + b] ** 2) * c2;
        const gr = G.r[a * K + a] * c, gi = G.i[a * K + a] * c, g2 = gr * gr + gi * gi, mse = Math.max(1 - g2 / rx, 1e-7);
        users.push(-Math.log2(mse)); rate += users[a];
        er.push(gr / rx / mse); ei.push(gi / rx / mse); d.push(g2 / rx / rx / mse); mu += s2 * d[a];
      }
      if (rate > best.rate) best = { rate, users };
      if (t === iters) return best;
      const q = d.map(Math.sqrt), D = zeros();
      for (let a = 0; a < K; a++) for (let b = 0; b < K; b++) { D.r[a * K + b] = q[a] * Q.r[a * K + b] * q[b]; D.i[a * K + b] = q[a] * Q.i[a * K + b] * q[b]; }
      const B = inverse(ridge(D, mu)); X = zeros();
      for (let a = 0; a < K; a++) for (let b = 0; b < K; b++) { const s = q[a] / q[b], x = B.r[a * K + b] * s, y = B.i[a * K + b] * s; X.r[a * K + b] = x * er[b] - y * ei[b]; X.i[a * K + b] = x * ei[b] + y * er[b]; }
    }
  }
  const rate = (h, ports, n = N) => wmmse(gram(h, ports, n));

  const energy = (h) => [...Array(N)].map((_, p) => { let s = 0; for (let k = 0; k < K; k++) s += h[2 * (k * N + p)] ** 2 + h[2 * (k * N + p) + 1] ** 2; return s; });
  // 能量選埠：只挑通道總能量最大的 8 個
  const strongest = (h) => { const e = energy(h); return e.map((_, p) => p).sort((a, b) => e[b] - e[a]).slice(0, M).sort((a, b) => a - b); };

  // A·h（第 p 個埠），和 hᴴ·A·h
  function mul(A, h, p) {
    const vr = [], vi = []; let g = 0;
    for (let a = 0; a < K; a++) {
      let x = 0, y = 0;
      for (let b = 0; b < K; b++) { const q = 2 * (b * N + p), m = a * K + b; x += A.r[m] * h[q] - A.i[m] * h[q + 1]; y += A.r[m] * h[q + 1] + A.i[m] * h[q]; }
      vr.push(x); vi.push(y); g += h[2 * (a * N + p)] * x + h[2 * (a * N + p) + 1] * y;
    }
    return { vr, vi, g };
  }
  const update = (A, v, f) => { const B = copy(A); for (let a = 0; a < K; a++) for (let b = 0; b < K; b++) { B.r[a * K + b] += f * (v.vr[a] * v.vr[b] + v.vi[a] * v.vi[b]); B.i[a * K + b] += f * (v.vi[a] * v.vr[b] - v.vr[a] * v.vi[b]); } return B; };

  // 貪婪選埠：每次加入讓容量行列式增加最多的埠。回傳加入的順序
  function greedy(h) {
    let A = ridge(zeros(), 1); const out = [];
    for (let m = 0; m < M; m++) {
      let best = null, port = -1;
      for (let p = 0; p < N; p++) if (!out.includes(p)) { const v = mul(A, h, p); if (!best || v.g > best.g) { best = v; port = p; } }
      out.push(port); A = update(A, best, -1 / (K * S2 + best.g));
    }
    return out;
  }

  // RZF 的總和速率（式 20），只需要 A 的對角線和各列的長度
  function rzf(A) {
    const kap = K * S2; let tr = 0, tr2 = 0, sum = 0; const row = [];
    for (let k = 0; k < K; k++) { let t = 0; for (let l = 0; l < K; l++) t += A.r[k * K + l] ** 2 + A.i[k * K + l] ** 2; row.push(t); tr += A.r[k * K + k]; tr2 += t; }
    const pw = tr - kap * tr2; if (pw <= 1e-20) return 0;
    for (let k = 0; k < K; k++) { const a = A.r[k * K + k], sig = (1 - kap * a) ** 2, all = 1 - 2 * kap * a + kap * kap * row[k]; sum += Math.log2(1 + sig / (Math.max(all - sig, 0) + S2 * pw)); }
    return sum;
  }
  // 換埠精煉一輪（演算法 4.2）：448 種換法先用低秩公式評分，最高的 16 種再複算
  function swapRound(h, ports) {
    const Q = gram(h, ports), A = inverse(ridge(Q, K * S2)), list = [];
    ports.forEach((from, j) => {
      const v = mul(A, h, from), Aj = update(A, v, 1 / Math.max(1 - v.g, 1e-12));
      for (let to = 0; to < N; to++) if (!ports.includes(to)) { const w = mul(Aj, h, to); list.push({ j, from, to, score: rzf(update(Aj, w, -1 / (1 + w.g))) }); }
    });
    list.sort((a, b) => b.score - a.score);
    let top = wmmse(Q, 3).rate + 1e-6, pick = null;
    for (const s of list.slice(0, 16)) { const r = wmmse(add(add(copy(Q), h, N, s.from, -1), h, N, s.to, 1), 3).rate; if (r > top) { top = r; pick = s; } }
    return { tried: list, pick, ports: pick ? ports.map((p, j) => (j === pick.j ? pick.to : p)) : ports };
  }
  const refine = (h, ports, rounds = 3) => { for (let i = 0; i < rounds; i++) ports = swapRound(h, ports).ports; return ports; };

  // 扣掉導頻和運算時間後的淨速率（式 31）。時間單位毫秒，車速 km/h
  const SYMBOL = (1 + 144 / 2048) / 120;
  const coherence = (kmh) => (1e3 * 0.423) / ((kmh / 3.6) * (28e9 / 3e8));
  const pilots = (ports) => Math.ceil(ports / M) * K * SYMBOL;
  const net = (rateNow, ports, compute, kmh) => Math.max(0, 1 - (pilots(ports) + compute) / coherence(kmh)) * rateNow;

  // 注意力（式 16）：每個查詢對所有鍵值的權重
  const attention = (q, keys) => { const e = keys.map((k) => Math.exp(q.reduce((s, v, i) => s + v * k[i], 0) / Math.sqrt(q.length))), sum = e.reduce((a, b) => a + b, 0); return e.map((v) => v / sum); };

  root.ThesisModel = { K, N, M, unpack, energy, strongest, greedy, swapRound, refine, rate, coherence, pilots, net, attention };
})(typeof window === "undefined" ? globalThis : window);
