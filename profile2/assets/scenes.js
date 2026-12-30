/* 立體動畫的播放器。頁面上放 <div class="scene" data-scene="名稱" data-live></div>，
   場景本身寫在 scenes-papers.js 和 scenes-works.js，用 Scenes.add 登記。
   場景要提供 build(ctx)，回傳 { reset(mode), step(dt), draw(), note() }。
   wide：模式放在右側的大場景；panel：放在按鈕下方的額外內容。 */
const Scenes = (() => {
  const W = 780, H = 480, defs = {}, NS = "http://www.w3.org/2000/svg";
  const calm = matchMedia("(prefers-reduced-motion: reduce)");

  // 會動的圖層：同一個 key 只建立一次，之後只改位置；這一格沒用到的就移除
  function live(svg) {
    const nodes = new Map();
    let used = new Set(), n = 0;
    const place = (key, tag, fill) => {
      let el = nodes.get(key);
      if (!el) { el = document.createElementNS(NS, tag); fill?.(el); nodes.set(key, el); }
      used.add(key);
      if (svg.children[n] !== el) svg.insertBefore(el, svg.children[n] || null);
      n++;
      return el;
    };
    const set = (el, name, value) => { if (el[`_${name}`] !== value) { el[`_${name}`] = value; el.setAttribute(name, value); } };
    return {
      put(key, html, move = "", alpha = 1) {
        const el = place(key, "g", (g) => { g.innerHTML = typeof html === "function" ? html() : html; });
        set(el, "transform", move); set(el, "opacity", alpha.toFixed(2));
      },
      path(key, d, cls, alpha = 1) { const el = place(key, "path"); set(el, "d", d); set(el, "class", cls); set(el, "opacity", alpha.toFixed(2)); },
      end() { for (const [key, el] of nodes) if (!used.has(key)) { el.remove(); nodes.delete(key); } used = new Set(); n = 0; },
    };
  }

  function mount(host) {
    const id = host.dataset.scene, def = defs[id];
    host.classList.toggle("wide", !!def.wide);
    const modes = def.modes.map(([value, name, hint], i) => `<label><input type="radio" name="scene-${id}" value="${value}"${i ? "" : " checked"}><span><b>${name}</b><small>${hint}</small></span></label>`).join("");
    const s = def.slider;
    host.innerHTML = `<div class="scene-stage" role="img" aria-label="${def.label}"></div>
      <fieldset class="modes ${def.wide ? "" : "in-row"}"><legend class="${def.wide ? "" : "hide"}">${def.ask}</legend>${modes}</fieldset>
      ${s ? `<label class="slider">${s.name}<input type="range" min="${s.min}" max="${s.max}" value="${s.value}"><output></output></label>` : ""}
      <div class="scene-foot"><p class="scene-note"></p><button class="btn small" type="button"></button></div>
      ${def.panel || ""}
      ${def.keys ? `<p class="scene-keys">${def.keys.map(([cls, name]) => `<span class="${cls}">${name}</span>`).join("")}</p>` : ""}
      <p class="note">${def.source}</p>`;
    const stage = host.querySelector(".scene-stage"), note = host.querySelector(".scene-note"), button = host.querySelector(".scene-foot button"), slider = host.querySelector(".slider input");
    let scene = null, playing = !calm.matches, visible = false, frame = 0, last = 0;
    const say = (el, text) => { if (el.textContent !== text) el.textContent = text; };
    const label = () => say(button, playing ? "暫停" : "播放");
    const show = () => { scene.draw(); say(note, scene.note()); };
    const mode = () => host.querySelector("input[type=radio]:checked").value;
    const restart = () => {
      scene.reset(mode(), slider ? Number(slider.value) : 0);
      for (let t = 0; t < (def.warm || 0); t += 1 / 30) scene.step(1 / 30); // 靜止時也有內容可看
      show();
    };
    function build() {
      const P = IsoKit.fitProjection(def.fit(IsoKit), W, H, { pad: 6, azimuth: 45, elevation: def.elevation || 35 });
      const layer = () => { stage.insertAdjacentHTML("beforeend", `<svg class="iso-svg" viewBox="0 0 ${W} ${H}" aria-hidden="true"></svg>`); return stage.lastElementChild; };
      if (def.night) stage.classList.add("night");
      scene = def.build({ P, k: IsoKit, M: SceneModels, ...IsoParts(P), host, stage, still: (html) => { const el = layer(); el.innerHTML = html; return el; }, live: () => live(layer()), move: (at) => IsoKit.translateAlong(P, at) });
      if (slider) say(host.querySelector("output"), slider.value + s.unit);
      restart();
    }
    function tick(now) {
      let dt = last ? Math.min((now - last) / 1000, 0.1) : 1 / 60;
      last = now;
      for (; dt > 1e-4; dt -= 1 / 30) scene.step(Math.min(dt, 1 / 30));
      show();
      frame = playing && visible ? requestAnimationFrame(tick) : 0;
    }
    const run = () => { if (!frame && playing && visible) { last = 0; frame = requestAnimationFrame(tick); } };
    button.addEventListener("click", () => { playing = !playing; label(); run(); });
    host.querySelector("fieldset").addEventListener("change", () => { if (!scene) build(); restart(); run(); });
    slider?.addEventListener("input", () => { if (!scene) build(); say(host.querySelector("output"), slider.value + s.unit); restart(); run(); });
    calm.addEventListener("change", () => { if (calm.matches) { playing = false; label(); } });
    // 快捲到時才畫，畫面上看得到才播放
    new IntersectionObserver((list, me) => { if (list.some((e) => e.isIntersecting)) { me.disconnect(); if (!scene) build(); } }, { rootMargin: "700px 0px" }).observe(stage);
    new IntersectionObserver((list) => { visible = list[list.length - 1].isIntersecting; if (visible && !scene) build(); run(); }, { threshold: 0.15 }).observe(stage);
    label();
  }

  return { add: (id, def) => { defs[id] = def; }, start: () => document.querySelectorAll("[data-scene]").forEach(mount) };
})();
