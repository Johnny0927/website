/* 路口模擬：純計算，不碰畫面。規則來源寫在各段註解，數字不要憑感覺改。
   長度單位＝模型上的 1 格，時間單位＝秒。 */
(function (root) {
  const HALF_X = 200, HALF_Y = 150;          // 模型底板的一半
  const MAIN_W = 32, SIDE_W = 20;            // 主線、支線道路的半寬
  const CRUISE = 34, ACCEL = 14, BRAKE = 40, GAP = 5;

  // 四個方向：0、1 是主線，2、3 是支線（靠右行駛）
  const WAYS = [
    { zone: 0, half: HALF_X, stop: -(SIDE_W + 16), clear: SIDE_W, lanes: [8.5, 23.5], at: (s, l) => [s, l], dir: [1, 0] },
    { zone: 0, half: HALF_X, stop: -(SIDE_W + 16), clear: SIDE_W, lanes: [8.5, 23.5], at: (s, l) => [-s, -l], dir: [-1, 0] },
    { zone: 1, half: HALF_Y, stop: -(MAIN_W + 16), clear: MAIN_W, lanes: [10], at: (s, l) => [-l, s], dir: [0, 1] },
    { zone: 1, half: HALF_Y, stop: -(MAIN_W + 16), clear: MAIN_W, lanes: [10], at: (s, l) => [l, -s], dir: [0, -1] },
  ];
  const KINDS = {
    car: { len: 20, wid: 9.4 }, scooter: { len: 10, wid: 4 }, truck: { len: 26, wid: 10.5 },
    bus: { len: 32, wid: 10.5 }, ambulance: { len: 23, wid: 10 },
  };
  // 每秒進場的車輛數（主線、支線），示意用，不是實測車流
  const FLOW = { peak: [1.25, 0.26], night: [0.07, 0.07], rescue: [0.6, 0.16] };

  // 出處：專題程式 path.py 的壅塞判斷
  const status = (n) => (n < 6 ? "順暢" : n < 16 ? "普通" : "壅塞");
  const greenFor = (n) => (n < 6 ? 10 : n < 16 ? 25 : 50);
  const YELLOW = 3;
  // 出處：專題程式 night.py（綠燈 8 秒、黃燈 2 秒）
  const NIGHT_GREEN = 8, NIGHT_YELLOW = 2;

  function createSim(mode, seed = 7) {
    let r = seed >>> 0;
    const rand = () => { r = (r + 0x6d2b79f5) >>> 0; let t = Math.imul(r ^ (r >>> 15), 1 | r); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const sim = {
      mode, time: 0, cars: [], counts: [0, 0], nextId: 1, passed: 0,
      zone: mode === "night" ? -1 : 0,        // 目前放行的分區；-1＝兩邊都紅燈
      light: mode === "night" ? "red" : "green",
      since: 0, wanted: null, rescue: null, nextRescue: 5,
    };

    const lightOf = (way) => {
      if (sim.rescue) return way === sim.rescue.way ? "green" : "red";
      return WAYS[way].zone === sim.zone ? sim.light : "red";
    };

    function add(way, kind) {
      const W = WAYS[way], k = KINDS[kind], s = -W.half - k.len / 2;
      const lane = W.lanes[Math.floor(rand() * W.lanes.length)];
      if (sim.cars.some((c) => c.way === way && c.lane === lane && c.s - c.len / 2 < s + k.len / 2 + GAP)) return null;
      const car = { id: sim.nextId++, way, lane, kind, len: k.len, wid: k.wid, s, v: CRUISE * 0.8, tint: Math.floor(rand() * 5) };
      sim.cars.push(car);
      return car;
    }

    const inBox = (c) => c.s + c.len / 2 > WAYS[c.way].stop + 1 && c.s - c.len / 2 < WAYS[c.way].clear;

    function signals() {
      const [main, side] = sim.counts, held = sim.time - sim.since;
      const go = (zone, light) => { sim.zone = zone; sim.light = light; sim.since = sim.time; };

      if (mode === "rescue") {
        // 出處：ICCT-Pacific 2026 論文 IV-D：救護車方向放行，其餘方向全部紅燈，離開後恢復
        if (!sim.rescue && sim.time >= sim.nextRescue) {
          const car = add(2, "ambulance");
          if (car) sim.rescue = { id: car.id, way: 2 };
        }
        if (sim.rescue) {
          const car = sim.cars.find((c) => c.id === sim.rescue.id);
          if (car && car.s - car.len / 2 < WAYS[car.way].clear + 14) return;
          sim.rescue = null;
          sim.nextRescue = sim.time + 32;
          return go(1, "yellow");
        }
      }
      if (mode === "night") {
        // 哪邊有車就放行哪邊；兩邊都有車時先放行車多的，相同時主線優先；都沒車就全部紅燈
        const pick = main === 0 && side === 0 ? -1 : side > main ? 1 : 0;
        if (sim.light === "yellow") { if (held >= NIGHT_YELLOW) go(pick, pick < 0 ? "red" : "green"); return; }
        if (sim.zone < 0) { if (pick >= 0) go(pick, "green"); return; }
        if (pick !== sim.zone && (sim.counts[sim.zone] === 0 || held >= NIGHT_GREEN)) go(sim.zone, "yellow");
        return;
      }
      // 尖峰：綠燈長度隨分區內的車輛數即時調整
      if (sim.light === "green" && held >= greenFor(sim.counts[sim.zone])) go(sim.zone, "yellow");
      else if (sim.light === "yellow" && held >= YELLOW) go(1 - sim.zone, "green");
    }

    function drive(dt) {
      const busy = [0, 1].map((zone) => sim.cars.some((c) => WAYS[c.way].zone === zone && inBox(c)));
      const next = sim.cars.map((c) => {
        const W = WAYS[c.way], front = c.s + c.len / 2, toLine = W.stop - front;
        let cap = c.kind === "ambulance" ? CRUISE * 1.35 : CRUISE;
        for (const o of sim.cars) {
          if (o === c || o.way !== c.way || o.lane !== c.lane || o.s <= c.s) continue;
          const room = o.s - o.len / 2 - front - GAP;
          cap = Math.min(cap, room <= 0 ? 0 : Math.sqrt(o.v * o.v + 2 * BRAKE * room));
        }
        // 停止線：紅、黃燈，或路口裡還有橫向的車，就停；變燈那一刻已經煞不住的照常通過
        const wait = lightOf(c.way) !== "green" || busy[1 - W.zone];
        if (wait && c.free && toLine < (c.v * c.v) / (2 * BRAKE)) c.commit = true;
        c.free = !wait;
        if (toLine >= -0.5 && wait && !c.commit) cap = Math.min(cap, Math.sqrt(2 * BRAKE * Math.max(0, toLine)));
        const v = Math.max(0, Math.min(cap, c.v + ACCEL * dt));
        return [c.s + v * dt, v];
      });
      sim.cars.forEach((c, i) => { [c.s, c.v] = next[i]; });
      const before = sim.cars.length;
      sim.cars = sim.cars.filter((c) => c.s - c.len / 2 < WAYS[c.way].half);
      sim.passed += before - sim.cars.length;
    }

    sim.step = (dt) => {
      sim.time += dt;
      FLOW[mode].forEach((rate, zone) => {
        if (rand() >= rate * dt) return;
        const x = rand();
        add(zone * 2 + (rand() < 0.5 ? 0 : 1), x < 0.66 ? "car" : x < 0.88 ? "scooter" : x < 0.95 ? "truck" : "bus");
      });
      sim.counts = [0, 0];
      for (const c of sim.cars) if (c.s + c.len / 2 <= WAYS[c.way].stop + 1) sim.counts[WAYS[c.way].zone]++;
      signals();
      drive(dt);
    };
    sim.lightOf = lightOf;
    return sim;
  }

  root.RoadSim = { createSim, status, greenFor, WAYS, HALF_X, HALF_Y, MAIN_W, SIDE_W };
})(typeof window === "undefined" ? globalThis : window);
