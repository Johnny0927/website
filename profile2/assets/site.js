/* 啟動立體動畫、章節標籤、文字編輯工具（網址加 ?edit 才出現） */
(() => {
  Scenes.start();

  /* ---------- 章節標籤 ---------- */
  const tabs = [...document.querySelectorAll(".tabs a")];
  const sheets = tabs.map((tab) => document.querySelector(tab.getAttribute("href")));
  const mark = () => {
    const line = innerHeight * 0.4;
    let on = sheets.findLastIndex((sheet) => sheet.getBoundingClientRect().top <= line);
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) on = sheets.length - 1;
    tabs.forEach((tab, i) => (i === Math.max(0, on) ? tab.setAttribute("aria-current", "true") : tab.removeAttribute("aria-current")));
  };
  addEventListener("scroll", mark, { passive: true });
  addEventListener("resize", mark);
  mark();

  /* ---------- 文字編輯 ---------- */
  class InlineEditor {
    constructor() {
      this.storageKey = "hcc_resume_edits_v3";
      this.isActive = false;
      this.editables = [...document.querySelectorAll("[data-editable]")];
      this.originals = this.editables.map((el) => el.innerHTML);
      this.hotzone = document.querySelector(".edit-hotzone");
      this.bar = document.getElementById("editBar");
      this.toggle = document.getElementById("editToggle");
      this.toast = document.getElementById("editToast");
      this.restore();
      this.bind();
      this.bar.classList.add("show");
    }

    say(message) {
      this.toast.textContent = message;
      this.toast.classList.add("visible");
      clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => this.toast.classList.remove("visible"), 2600);
    }

    bind() {
      this.toggle.addEventListener("click", () => this.switchMode());
      this.hotzone.addEventListener("mouseenter", () => this.bar.classList.add("show"));
      document.addEventListener("keydown", (e) => {
        const typing = e.target.closest?.('[contenteditable="true"], input');
        if (e.key.toLowerCase() === "e" && !typing && !e.ctrlKey && !e.metaKey) { e.preventDefault(); this.switchMode(); }
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s" && this.isActive) { e.preventDefault(); this.exportHtml(); }
      });
      this.editables.forEach((el) => {
        el.addEventListener("input", () => this.save());
        if (el.tagName === "A") el.addEventListener("click", (e) => { if (this.isActive) e.preventDefault(); });
      });
      document.getElementById("saveHtmlBtn").addEventListener("click", () => this.exportHtml());
      document.getElementById("resetEditBtn").addEventListener("click", () => this.reset());
    }

    switchMode() {
      this.isActive = !this.isActive;
      document.body.classList.toggle("is-editing", this.isActive);
      this.toggle.classList.toggle("active", this.isActive);
      this.toggle.textContent = this.isActive ? "完成編輯 (E)" : "編輯文字 (E)";
      this.editables.forEach((el) => el.setAttribute("contenteditable", String(this.isActive)));
      this.say(this.isActive ? "可以直接改文字了，會自動暫存；按 Ctrl+S 匯出檔案" : "已結束編輯");
    }

    save() {
      try { localStorage.setItem(this.storageKey, JSON.stringify(this.editables.map((el) => el.innerHTML))); }
      catch { this.say("瀏覽器無法暫存，請按 Ctrl+S 匯出檔案，以免遺失"); }
    }

    restore() {
      try {
        const saved = JSON.parse(localStorage.getItem(this.storageKey));
        if (Array.isArray(saved) && saved.length === this.editables.length) this.editables.forEach((el, i) => { el.innerHTML = saved[i]; });
      } catch { /* 暫存內容壞掉就用原本的文字 */ }
    }

    reset() {
      localStorage.removeItem(this.storageKey);
      this.editables.forEach((el, i) => { el.innerHTML = this.originals[i]; });
      this.say("已還原成檔案裡的內容");
    }

    exportHtml() {
      const clone = document.documentElement.cloneNode(true);
      clone.querySelector("body").classList.remove("is-editing");
      clone.querySelectorAll("[contenteditable]").forEach((el) => el.removeAttribute("contenteditable"));
      clone.querySelectorAll("[data-live]").forEach((el) => { el.innerHTML = ""; el.removeAttribute("data-light"); });
      clone.querySelector("#editBar").classList.remove("show");
      clone.querySelector("#editToggle").classList.remove("active");
      clone.querySelector("#editToggle").textContent = "編輯文字 (E)";
      clone.querySelector("#editToast").classList.remove("visible");
      clone.querySelector("#editToast").textContent = "";
      const url = URL.createObjectURL(new Blob(["<!DOCTYPE html>\n" + clone.outerHTML + "\n"], { type: "text/html;charset=utf-8" }));
      const a = Object.assign(document.createElement("a"), { href: url, download: "index.html" });
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      this.say("已下載 index.html，蓋掉資料夾裡的同名檔就會更新");
    }
  }

  if (new URLSearchParams(location.search).has("edit")) new InlineEditor();
  else document.querySelectorAll(".edit-hotzone, #editBar, #editToast").forEach((el) => el.remove());
})();
