/* ==========================================================================
   SAE Paper Guide — app.js
   Vanilla JS, no dependencies. All interactive "labs" are teaching
   simplifications unless explicitly labelled as paper data.
   ========================================================================== */
(function () {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const svgNS = "http://www.w3.org/2000/svg";

  const storage = {
    get(key, fallback) {
      try {
        const v = window.localStorage.getItem(key);
        return v === null ? fallback : v;
      } catch (e) { return fallback; }
    },
    set(key, value) {
      try { window.localStorage.setItem(key, String(value)); } catch (e) { /* ignore */ }
    }
  };

  function safe(name, fn) {
    try { fn(); } catch (err) { console.error("[SAE guide] " + name + " failed:", err); }
  }

  function setRangeFill(input) {
    if (!input) return;
    const min = Number(input.min || 0);
    const max = Number(input.max || 100);
    const val = Number(input.value);
    const pct = max === min ? 0 : ((val - min) / (max - min)) * 100;
    input.style.setProperty("--range-p", pct.toFixed(2) + "%");
  }

  /* ======================================================================
     1. Language mode & type scale
     ====================================================================== */
  function initLanguage() {
    const valid = ["bilingual", "zh", "en"];
    const stored = storage.get("sae-guide-lang", "bilingual");
    const mode0 = valid.includes(stored) ? stored : "bilingual";
    const buttons = $$("[data-lang-set]");
    const apply = (mode) => {
      if (!valid.includes(mode)) return;
      document.documentElement.setAttribute("data-lang", mode);
      buttons.forEach((b) => {
        const on = b.dataset.langSet === mode;
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-pressed", on ? "true" : "false");
      });
      window.dispatchEvent(new Event("resize"));
    };
    apply(mode0);
    buttons.forEach((b) => b.addEventListener("click", () => {
      const mode = b.dataset.langSet;
      apply(mode);
      storage.set("sae-guide-lang", mode);
      if (typeof updateScroll === "function") requestAnimationFrame(updateScroll);
    }));
  }

  function initTypeScale() {
    const root = document.documentElement;
    const minus = $("#fontMinus");
    const plus = $("#fontPlus");
    let scale = parseInt(storage.get("sae-guide-scale", "0"), 10);
    if (![0, 1, 2].includes(scale)) scale = 0;
    const apply = () => {
      root.setAttribute("data-scale", String(scale));
      if (minus) minus.disabled = scale === 0;
      if (plus) plus.disabled = scale === 2;
      storage.set("sae-guide-scale", scale);
    };
    apply();
    if (minus) minus.addEventListener("click", () => { if (scale > 0) { scale -= 1; apply(); requestAnimationFrame(updateScroll); } });
    if (plus) plus.addEventListener("click", () => { if (scale < 2) { scale += 1; apply(); requestAnimationFrame(updateScroll); } });
  }

  /* ======================================================================
     2. Mobile sidebar drawer
     ====================================================================== */
  function initDrawer() {
    const sidebar = $("#sidebar");
    const backdrop = $("#sidebarBackdrop");
    const btn = $("#menuBtn");
    if (!sidebar || !btn || !backdrop) return;
    const setOpen = (open) => {
      sidebar.classList.toggle("is-open", open);
      backdrop.hidden = !open;
      btn.setAttribute("aria-expanded", open ? "true" : "false");
      btn.setAttribute("aria-label", open ? "关闭章节导航" : "打开章节导航");
      document.body.classList.toggle("no-scroll", open);
      if (open) {
        const first = sidebar.querySelector(".nav-link");
        if (first) first.focus({ preventScroll: true });
      }
    };
    btn.addEventListener("click", () => setOpen(!sidebar.classList.contains("is-open")));
    backdrop.addEventListener("click", () => setOpen(false));
    $$(".nav-link", sidebar).forEach((a) => a.addEventListener("click", () => setOpen(false)));
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && sidebar.classList.contains("is-open")) { setOpen(false); btn.focus(); }
    });
    window.addEventListener("resize", () => {
      if (window.innerWidth > 1024 && sidebar.classList.contains("is-open")) setOpen(false);
    });
    // make sure hidden backdrop is really hidden on desktop
    if (window.innerWidth > 1024) backdrop.hidden = true;
  }

  /* ======================================================================
     3. Scroll progress + scroll spy
     ====================================================================== */
  let scrollTicking = false;
  function updateScroll() {
    const doc = document.documentElement;
    const max = Math.max(1, doc.scrollHeight - window.innerHeight);
    const y = window.scrollY || doc.scrollTop || 0;
    const pct = clamp(y / max, 0, 1);
    const pctRound = Math.round(pct * 100);
    const topProgress = $("#topProgress");
    const sideBar = $("#sideBar");
    const sidePct = $("#sidePct");
    if (topProgress) topProgress.style.width = (pct * 100).toFixed(2) + "%";
    if (sideBar) sideBar.style.width = (pct * 100).toFixed(2) + "%";
    if (sidePct) sidePct.textContent = pctRound + "%";

    const sections = $$("main section[data-nav]");
    if (!sections.length) return;
    const probe = y + Math.min(window.innerHeight * 0.34, 260);
    let current = sections[0];
    for (const sec of sections) {
      const top = sec.getBoundingClientRect().top + y;
      if (probe >= top) current = sec;
    }
    if (y > 0 && y + window.innerHeight >= doc.scrollHeight - 4) current = sections[sections.length - 1];
    $$(".nav-link").forEach((a) => {
      const active = a.getAttribute("href") === "#" + current.id;
      a.classList.toggle("is-active", active);
      if (active) a.setAttribute("aria-current", "location"); else a.removeAttribute("aria-current");
    });
    const label = $("#topSectionLabel");
    if (label) label.textContent = current.dataset.label || "";
  }
  function initScroll() {
    const onScroll = () => {
      if (scrollTicking) return;
      scrollTicking = true;
      requestAnimationFrame(() => { scrollTicking = false; updateScroll(); });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    window.addEventListener("load", onScroll);
    updateScroll();
  }

  /* ======================================================================
     4. Reveal on scroll
     ====================================================================== */
  function initReveal() {
    const els = $$(".reveal");
    const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || !("IntersectionObserver" in window)) {
      els.forEach((el) => el.classList.add("is-visible"));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: "0px 0px -5% 0px", threshold: 0.03 });
    els.forEach((el) => io.observe(el));
    // Safety net: anything already in the viewport after load
    window.setTimeout(() => {
      els.forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.top < window.innerHeight * 0.98 && r.bottom > 0) el.classList.add("is-visible");
      });
    }, 500);
  }

  /* ======================================================================
     5. Lightbox for paper figures
     ====================================================================== */
  function initLightbox() {
    const box = $("#lightbox");
    if (!box) return;
    const img = $("#lightboxImg");
    const kicker = $("#lightboxKicker");
    const title = $("#lightboxTitle");
    const text = $("#lightboxText");
    const source = $("#lightboxSource");
    const closeBtn = $(".lightbox-close", box);
    let lastFocus = null;

    const open = (btn) => {
      lastFocus = btn;
      img.src = btn.dataset.lightbox || "";
      img.alt = btn.dataset.title || "论文原图";
      kicker.textContent = btn.dataset.kicker || "PAPER FIGURE";
      title.textContent = btn.dataset.title || "";
      text.textContent = btn.dataset.caption || "";
      source.textContent = btn.dataset.source || "";
      box.hidden = false;
      document.body.classList.add("no-scroll");
      window.setTimeout(() => { if (closeBtn) closeBtn.focus(); }, 30);
    };
    const close = () => {
      if (box.hidden) return;
      box.hidden = true;
      document.body.classList.remove("no-scroll");
      img.src = "";
      if (lastFocus && typeof lastFocus.focus === "function") lastFocus.focus();
    };
    document.addEventListener("click", (e) => {
      const trigger = e.target.closest ? e.target.closest("[data-lightbox]") : null;
      if (trigger) {
        e.preventDefault();
        open(trigger);
        return;
      }
      if (!box.hidden && e.target.closest && e.target.closest("[data-lightbox-close]")) close();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !box.hidden) close();
    });
  }

  /* ======================================================================
     6. Superposition lab
     ====================================================================== */
  function initSuperposition() {
    const svg = $("#supSvg");
    if (!svg) return;
    const FEATURES = {
      date: { name: "日期", color: "#d8512f", vec: [1.0, 0.27], label: "f₁ 日期" },
      code: { name: "代码 if", color: "#0f766e", vec: [0.5, 0.87], label: "f₂ 代码 if" },
      paren: { name: "右括号", color: "#3559c7", vec: [-0.27, 0.96], label: "f₃ 右括号" }
    };
    const ORDER = ["date", "code", "paren"];
    const DEFAULT_ON = ["code"];
    const active = new Set(DEFAULT_ON);

    const W = 560, H = 420, ox = 225, oy = 345, scale = 128;
    const xMin = -1.6, xMax = 2.6, yMin = -0.5, yMax = 2.4;
    const X = (x) => ox + x * scale;
    const Y = (y) => oy - y * scale;

    const barX = $("#supBarX"), barY = $("#supBarY");
    const valX = $("#supValX"), valY = $("#supValY");
    const chipWrap = $("#supCodeChips");
    const insight = $("#supInsight");

    function setSignedBar(el, value) {
      if (!el) return;
      const lo = -1.5, hi = 2.5;
      const zero = ((0 - lo) / (hi - lo)) * 100; // 37.5%
      const width = (Math.abs(value) / (hi - lo)) * 100;
      const left = value >= 0 ? zero : zero - width;
      el.style.left = clamp(left, 0, 100).toFixed(2) + "%";
      el.style.width = clamp(width, 0, 100 - clamp(left, 0, 100)).toFixed(2) + "%";
    }

    function render() {
      const sum = [0, 0];
      ORDER.forEach((key) => {
        if (active.has(key)) { sum[0] += FEATURES[key].vec[0]; sum[1] += FEATURES[key].vec[1]; }
      });
      const n = active.size;
      const parts = [];

      // defs
      parts.push('<defs><marker id="supArrowHead" viewBox="0 0 12 12" refX="10" refY="6" markerWidth="9" markerHeight="9" orient="auto-start-reverse"><path d="M1 1 L11 6 L1 11 Z" fill="#18241f"/></marker></defs>');

      // grid
      for (let gx = -1; gx <= 2; gx++) {
        parts.push(`<line class="sup-grid-line" x1="${X(gx)}" y1="${Y(yMax)}" x2="${X(gx)}" y2="${Y(yMin)}"/>`);
      }
      for (let gy = 1; gy <= 2; gy++) {
        parts.push(`<line class="sup-grid-line" x1="${X(xMin)}" y1="${Y(gy)}" x2="${X(xMax)}" y2="${Y(gy)}"/>`);
      }

      // axes
      parts.push(`<line class="sup-axis" x1="${X(xMin)}" y1="${Y(0)}" x2="${X(xMax)}" y2="${Y(0)}"/>`);
      parts.push(`<line class="sup-axis" x1="${X(0)}" y1="${Y(yMin)}" x2="${X(0)}" y2="${Y(yMax)}"/>`);
      // arrow tips on axes
      parts.push(`<path d="M${X(xMax) - 10} ${Y(0) - 4} L${X(xMax)} ${Y(0)} L${X(xMax) - 10} ${Y(0) + 4}" fill="none" stroke="rgba(24,36,31,.45)" stroke-width="1.4"/>`);
      parts.push(`<path d="M${X(0) - 4} ${Y(yMax) + 10} L${X(0)} ${Y(yMax)} L${X(0) + 4} ${Y(yMax) + 10}" fill="none" stroke="rgba(24,36,31,.45)" stroke-width="1.4"/>`);
      // ticks
      [-1, 1, 2].forEach((tx) => parts.push(`<text class="sup-tick" x="${X(tx)}" y="${Y(0) + 18}" text-anchor="middle">${tx}</text>`));
      [1, 2].forEach((ty) => parts.push(`<text class="sup-tick" x="${X(0) - 10}" y="${Y(ty) + 4}" text-anchor="end">${ty}</text>`));
      parts.push(`<text class="sup-tick" x="${X(0) - 10}" y="${Y(0) + 17}" text-anchor="end">0</text>`);
      parts.push(`<text class="sup-axis-label" x="${X(xMax) - 4}" y="${Y(0) + 38}" text-anchor="end">神经元 #1 坐标 x₁ →</text>`);
      parts.push(`<text class="sup-axis-label" x="${X(0) + 10}" y="${Y(yMax) + 8}" text-anchor="start">↑ 神经元 #2 坐标 x₂</text>`);

      // feature direction lines
      ORDER.forEach((key) => {
        const f = FEATURES[key];
        const on = active.has(key);
        const endX = X(f.vec[0] * 1.34), endY = Y(f.vec[1] * 1.34);
        parts.push(`<line class="sup-feat-line ${on ? "is-on" : ""}" x1="${X(0)}" y1="${Y(0)}" x2="${endX}" y2="${endY}" stroke="${f.color}"/>`);
        parts.push(`<circle cx="${endX}" cy="${endY}" r="4" fill="${f.color}" opacity="${on ? 1 : 0.4}"/>`);
        let lx = endX, ly = endY - 10, anchor = "middle";
        if (key === "date") { lx = endX + 8; ly = endY + 4; anchor = "start"; }
        if (key === "code") { lx = endX + 10; ly = endY + 2; anchor = "start"; }
        if (key === "paren") { lx = endX - 8; ly = endY + 4; anchor = "end"; }
        parts.push(`<text class="sup-feat-label ${on ? "" : "is-off"}" x="${lx}" y="${ly}" text-anchor="${anchor}" fill="${f.color}">${f.label}</text>`);
      });

      // sum vector + projections
      if (n > 0) {
        const sx = X(sum[0]), sy = Y(sum[1]);
        parts.push(`<line class="sup-proj" x1="${sx}" y1="${sy}" x2="${sx}" y2="${Y(0)}"/>`);
        parts.push(`<line class="sup-proj" x1="${sx}" y1="${sy}" x2="${X(0)}" y2="${sy}"/>`);
        parts.push(`<line class="sup-vec-line" x1="${X(0)}" y1="${Y(0)}" x2="${sx}" y2="${sy}" marker-end="url(#supArrowHead)"/>`);
        parts.push(`<circle class="sup-proj-dot" cx="${sx}" cy="${Y(0)}" r="4"/>`);
        parts.push(`<circle class="sup-proj-dot" cx="${X(0)}" cy="${sy}" r="4"/>`);
        parts.push(`<text class="sup-tick" x="${sx + 10}" y="${sy + 16}" style="font-weight:700;fill:#18241f">r (${sum[0].toFixed(2)}, ${sum[1].toFixed(2)})</text>`);
      }
      parts.push(`<circle class="sup-origin" cx="${X(0)}" cy="${Y(0)}" r="5"/>`);
      svg.innerHTML = parts.join("");

      // bars & numbers
      setSignedBar(barX, sum[0]);
      setSignedBar(barY, sum[1]);
      valX.textContent = sum[0].toFixed(2);
      valY.textContent = sum[1].toFixed(2);

      // code chips
      ORDER.forEach((key, idx) => {
        const chip = chipWrap ? chipWrap.querySelector(`[data-chip="${key}"]`) : null;
        if (!chip) return;
        const on = active.has(key);
        chip.classList.toggle("is-on", on);
        chip.textContent = `f${["₁", "₂", "₃"][idx]} = ${on ? 1 : 0}`;
      });

      // insight
      let msg = "";
      if (n === 0) {
        msg = "还没有特征点亮——残差向量为零，两个神经元坐标都是 0。点亮任意一个特征开始探索。";
      } else if (n === 1) {
        const key = Array.from(active)[0];
        const f = FEATURES[key];
        msg = `只点亮了「${f.name}」：<strong>稀疏码里只有 1 个特征激活</strong>，但神经元 #1 读数是 ${sum[0].toFixed(2)}、#2 是 ${sum[1].toFixed(2)}，两个坐标都非零。只盯着神经元，会以为它们都在响应「${f.name}」。`;
      } else if (n === 2) {
        const names = ORDER.filter((k) => active.has(k)).map((k) => FEATURES[k].name).join("」和「");
        msg = `同时点亮「${names}」：<strong>稀疏码里只有 2 格亮着</strong>，神经元坐标却合成出 (${sum[0].toFixed(2)}, ${sum[1].toFixed(2)}) 的混合读数。同一个神经元读数，会因为组合不同而代表不同概念。`;
      } else {
        msg = "3 个特征全开：在一个只有 2 维的空间里，只能用<strong>非正交方向</strong>“挤”下 3 个概念。只要每次只激活少数特征（稀疏），叠加就划算——这就是论文要拆开的东西。";
      }
      insight.innerHTML = msg;
    }

    $$("#supToggles .feature-toggle").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.feat;
        if (active.has(key)) active.delete(key); else active.add(key);
        btn.classList.toggle("is-active", active.has(key));
        btn.setAttribute("aria-pressed", active.has(key) ? "true" : "false");
        render();
      });
    });
    const reset = $("#supReset");
    if (reset) reset.addEventListener("click", () => {
      active.clear();
      DEFAULT_ON.forEach((k) => active.add(k));
      $$("#supToggles .feature-toggle").forEach((btn) => {
        const on = active.has(btn.dataset.feat);
        btn.classList.toggle("is-active", on);
        btn.setAttribute("aria-pressed", on ? "true" : "false");
      });
      render();
    });
    render();
  }

  /* ======================================================================
     7. SAE workbench
     ====================================================================== */
  function initSaeWorkbench() {
    const cellsWrap = $("#saeCells");
    if (!cellsWrap) return;
    const TOTAL = 32;
    const CAP = { 1: 8, 2: 16, 4: 32 };
    const NAMES = {
      0: "撇号 '", 1: "右括号 )", 2: "代码 if", 3: "逗号 / 停顿", 4: "其他标点", 5: "括号内缩写",
      6: "左括号 (", 7: "句首大写", 8: "缩写后缀 ’s", 9: "后续 ’s’ 线索", 10: "括号内文本", 11: "弱句法线索",
      12: "缩写词", 13: "日期 / 数字", 14: "所有格语境", 15: "左括号后 token", 16: "未命名特征", 17: "括号中文本",
      18: "数学符号", 19: "弱标点线索", 20: "未命名特征", 21: "括号内缩写", 22: "代码块", 23: "函数调用",
      24: "未命名特征", 25: "命名实体", 26: "语法结构", 27: "括号内结构", 28: "所有格", 29: "代码缩进",
      30: "语境线索", 31: "未命名特征"
    };
    const SAMPLES = {
      apostrophe: {
        name: "撇号 '", desc: "「it’s / let’s」中撇号所在位置的激活。",
        a: { 0: 1.55, 9: 0.68, 14: 0.34, 3: 0.22, 11: 0.17, 19: 0.15, 25: 0.14, 28: 0.12, 30: 0.10 }
      },
      code: {
        name: "代码 if", desc: "编程语境中的条件关键字 if。",
        a: { 2: 1.60, 10: 0.72, 22: 0.46, 6: 0.24, 9: 0.18, 18: 0.15, 26: 0.14, 29: 0.11 }
      },
      paren: {
        name: "左括号 (", desc: "数学 / 代码 / 括号内文本之前的左括号。",
        a: { 6: 1.55, 9: 0.75, 17: 0.46, 1: 0.28, 5: 0.20, 21: 0.16, 27: 0.13 }
      },
      mixed: {
        name: "混合激活", desc: "一句话里同时出现撇号、括号、if 与多个弱特征。",
        a: { 0: 0.92, 1: 0.82, 2: 0.70, 6: 0.62, 9: 0.52, 12: 0.36, 15: 0.30, 18: 0.24, 22: 0.20, 25: 0.18, 28: 0.15, 30: 0.12 }
      }
    };
    const state = { sample: "apostrophe", alpha: 0.00086, R: 2 };
    const slider = $("#saeAlpha");
    const alphaOut = $("#saeAlphaOut");
    const presetWrap = $("#saeAlphaPresets");
    const sampleDesc = $("#saeSampleDesc");
    const rOut = $("#saeROut");
    const rHint = $("#saeRHint");
    const activeEl = $("#saeActive"), activeOf = $("#saeActiveOf"), l1El = $("#saeL1"), errEl = $("#saeErr"), errBar = $("#saeErrBar");
    const activeList = $("#saeActiveList");

    function update() {
      const sample = SAMPLES[state.sample];
      const cap = CAP[state.R];
      const tau = 420 * state.alpha;
      let l1 = 0, err = 0, norm = 0;
      const active = [];
      const cells = [];
      for (let j = 0; j < TOTAL; j++) {
        const raw = sample.a[j] || 0;
        const inCap = j < cap;
        const c = inCap ? Math.max(0, raw - tau) : 0;
        norm += raw * raw;
        const residual = raw - c;
        err += residual * residual;
        l1 += c;
        const name = NAMES[j] || "未命名特征";
        let cls = "is-off", text = "·", title = "", style = "";
        if (!inCap) {
          cls = "is-out"; text = "—";
          title = `槽位 ${j + 1}：R = ${state.R}× 时字典只有 ${cap} 个槽位，放不下这个特征`;
        } else if (c > 0.02) {
          const strength = clamp(c / 1.5, 0, 1);
          cls = "is-on"; text = c.toFixed(2); style = ` style="--a-bg:${(0.55 + 0.4 * strength).toFixed(2)}"`;
          title = `#${j + 1} ${name}｜真实激活 a = ${raw.toFixed(2)} → 编码 c = ${c.toFixed(2)}`;
          active.push({ j, name, c });
        } else if (raw > 0.01) {
          cls = "is-suppressed"; text = "0";
          title = `#${j + 1} ${name}｜真实激活 a = ${raw.toFixed(2)}，但没超过阈值 τ = ${tau.toFixed(2)}，被压成 0`;
        } else {
          title = `#${j + 1} ${name}｜未激活`;
        }
        cells.push(`<div class="sae-cell ${cls}"${style} title="${title}" aria-label="${title}">${text}</div>`);
      }
      cellsWrap.innerHTML = cells.join("");
      err = err / Math.max(norm, 1e-9); // unexplained variance ratio: ||x - xhat||^2 / ||x||^2
      const errPct = clamp(err * 100, 0, 100);
      active.sort((a, b) => b.c - a.c);
      activeEl.textContent = String(active.length);
      activeOf.textContent = `/ ${cap}`;
      l1El.textContent = l1.toFixed(2);
      errEl.textContent = (errPct >= 99.95 ? "100" : errPct.toFixed(1)) + "%";
      errBar.style.width = errPct.toFixed(1) + "%";
      if (activeList) {
        activeList.innerHTML = active.length
          ? active.map((x) => `<span class="active-chip"><i></i>#${x.j + 1} ${x.name} · ${x.c.toFixed(2)}</span>`).join("")
          : '<span class="empty-note">当前没有活跃特征：α 太大或这个样本本来就没有激活。</span>';
      }
      alphaOut.textContent = state.alpha.toFixed(5);
      rOut.textContent = state.R + "×";
      rHint.textContent = state.R === 1
        ? "8 个字典槽位；很多特征没有位置可放，误差偏高。"
        : state.R === 2
          ? "16 个字典槽位；论文图 2 使用 R = 2。"
          : "32 个字典槽位；论文图 3 的 IOI 实验使用 R = 4。";
      sampleDesc.textContent = sample.desc;
      setRangeFill(slider);
    }

    $$("#saeSamples button").forEach((btn) => btn.addEventListener("click", () => {
      state.sample = btn.dataset.sample;
      $$("#saeSamples button").forEach((b) => {
        const on = b === btn;
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-pressed", on ? "true" : "false");
      });
      update();
    }));
    if (slider) slider.addEventListener("input", () => {
      state.alpha = Number(slider.value);
      $$("#saeAlphaPresets button").forEach((b) => b.classList.toggle("is-active", Math.abs(Number(b.dataset.alpha) - state.alpha) < 0.000005));
      update();
    });
    if (presetWrap) $$("button", presetWrap).forEach((btn) => btn.addEventListener("click", () => {
      state.alpha = Number(btn.dataset.alpha);
      slider.value = String(state.alpha);
      $$("button", presetWrap).forEach((b) => b.classList.toggle("is-active", b === btn));
      update();
    }));
    $$("#saeR button").forEach((btn) => btn.addEventListener("click", () => {
      state.R = Number(btn.dataset.r);
      $$("#saeR button").forEach((b) => {
        const on = b === btn;
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-pressed", on ? "true" : "false");
      });
      update();
    }));
    update();
  }

  /* ======================================================================
     8. Autointerpretability pipeline tabs
     ====================================================================== */
  function initInterpTabs() {
    const tabs = $$(".interp-tabs [role='tab']");
    if (!tabs.length) return;
    const panels = $$(".interp-panel");
    const counter = $("#interpCounter");
    const prev = $("#interpPrev");
    const next = $("#interpNext");
    let step = 1;
    function show(n, focusTab) {
      step = clamp(n, 1, tabs.length);
      tabs.forEach((tab) => {
        const on = Number(tab.dataset.step) === step;
        tab.classList.toggle("is-active", on);
        tab.setAttribute("aria-selected", on ? "true" : "false");
        tab.tabIndex = on ? 0 : -1;
        if (on && focusTab) tab.focus();
      });
      panels.forEach((panel) => {
        const on = Number(panel.dataset.panel) === step;
        panel.classList.toggle("is-active", on);
        panel.hidden = !on;
      });
      if (counter) counter.textContent = `0${step} / 0${tabs.length}`;
      if (prev) prev.disabled = step === 1;
      if (next) next.disabled = step === tabs.length;
    }
    tabs.forEach((tab, i) => {
      tab.addEventListener("click", () => show(Number(tab.dataset.step)));
      tab.addEventListener("keydown", (e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); show((step % tabs.length) + 1, true); }
        else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); show(step === 1 ? tabs.length : step - 1, true); }
        else if (e.key === "Home") { e.preventDefault(); show(1, true); }
        else if (e.key === "End") { e.preventDefault(); show(tabs.length, true); }
      });
    });
    if (prev) prev.addEventListener("click", () => show(step - 1));
    if (next) next.addEventListener("click", () => show(step + 1));
    show(1);
  }

  /* ======================================================================
     9. Interactive autointerpretability chart
     ====================================================================== */
  function initAutoChart() {
    const svg = $("#autoChart");
    if (!svg) return;
    const wrap = $("#autoChartWrap");
    const tip = $("#autoChartTip");
    const DATA = {
      layers: [0, 1, 2, 3, 4, 5],
      series: {
        sae: { name: "稀疏编码 SAE", color: "#d8512f", values: [0.303, 0.268, 0.231, 0.239, 0.200, 0.151], main: true },
        ica: { name: "ICA", color: "#3559c7", values: [0.143, 0.110, 0.138, 0.141, 0.170, 0.162], dash: "7 5" },
        relu: { name: "Identity ReLU", color: "#2f8f5b", values: [0.078, 0.060, 0.093, 0.104, 0.099, 0.091], dash: "2 5" },
        pca: { name: "PCA", color: "#c18a1a", values: [0.062, 0.062, 0.108, 0.102, 0.119, 0.118], dash: "9 4 2 4" },
        random: { name: "Random", color: "#8a5aa8", values: [0.054, 0.060, 0.068, 0.078, 0.076, 0.073], dash: "2 4" }
      },
      order: ["sae", "ica", "relu", "pca", "random"]
    };
    const YMAX = 0.34;
    const visible = new Set(DATA.order);
    const legendBtns = $$("#autoLegend .legend-btn");
    let L = null;
    let tipPinned = false;

    function computeLayout() {
      const compact = (wrap ? wrap.clientWidth : 760) < 560;
      if (compact) {
        return {
          compact: true, W: 500, H: 360, M: { l: 44, r: 14, t: 26, b: 54 },
          tick: 15, title: 14.5, annot: 14, dotMain: 7, dot: 5.4, strokeMain: 4.2, stroke: 2.8, dotStroke: 2.4
        };
      }
      return {
        compact: false, W: 760, H: 400, M: { l: 58, r: 24, t: 28, b: 56 },
        tick: 11, title: 11, annot: 11, dotMain: 5.4, dot: 4.1, strokeMain: 3.4, stroke: 2.1, dotStroke: 2
      };
    }
    function scales() {
      const xs = (layer) => L.M.l + (layer / 5) * (L.W - L.M.l - L.M.r);
      const ys = (v) => L.H - L.M.b - (v / YMAX) * (L.H - L.M.t - L.M.b);
      return { xs, ys };
    }

    function render() {
      L = computeLayout();
      const { W, H, M } = L;
      const { xs, ys } = scales();
      const p = [];
      const tickStyle = `style="font-size:${L.tick}px"`;
      const titleStyle = `style="font-size:${L.title}px"`;
      const annotStyle = `style="font-size:${L.annot}px"`;

      // horizontal grid + y ticks
      [0, 0.1, 0.2, 0.3].forEach((t) => {
        p.push(`<line class="ch-grid" x1="${M.l}" y1="${ys(t)}" x2="${W - M.r}" y2="${ys(t)}"/>`);
        p.push(`<text class="ch-tick" x="${M.l - 8}" y="${ys(t) + L.tick * 0.35}" text-anchor="end" ${tickStyle}>${t.toFixed(1)}</text>`);
      });
      p.push(`<line class="ch-axis" x1="${M.l}" y1="${H - M.b}" x2="${W - M.r}" y2="${H - M.b}"/>`);
      p.push(`<line class="ch-axis" x1="${M.l}" y1="${M.t}" x2="${M.l}" y2="${H - M.b}"/>`);
      // x ticks
      DATA.layers.forEach((l) => {
        p.push(`<line class="ch-axis" x1="${xs(l)}" y1="${H - M.b}" x2="${xs(l)}" y2="${H - M.b + 5}"/>`);
        p.push(`<text class="ch-tick" x="${xs(l)}" y="${H - M.b + L.tick + 9}" text-anchor="middle" ${tickStyle}>${L.compact ? "L" + l : "Layer " + l}</text>`);
      });
      p.push(`<text class="ch-axis-title" x="${(M.l + W - M.r) / 2}" y="${H - 12}" text-anchor="middle" ${titleStyle}>残差流层号（Layer 0–5）</text>`);
      p.push(`<text class="ch-axis-title" x="${L.compact ? 13 : 16}" y="${(M.t + H - M.b) / 2}" text-anchor="middle" transform="rotate(-90 ${L.compact ? 13 : 16} ${(M.t + H - M.b) / 2})" ${titleStyle}>平均自动可解释性得分</text>`);

      // annotations
      p.push(`<text class="ch-annot" x="${xs(0) + (L.compact ? 9 : 13)}" y="${ys(0.303) - (L.compact ? 10 : 12)}" fill="#b83e20" ${annotStyle}>${L.compact ? "SAE ≈ 0.30" : "第 0 层：SAE ≈ 0.30"}</text>`);
      const ax4 = xs(4) - 4, ay4 = ys(0.294);
      p.push(`<line x1="${ax4}" y1="${ay4 + 6}" x2="${ax4}" y2="${ys(0.208)}" stroke="rgba(24,36,31,.28)" stroke-width="1" stroke-dasharray="3 4"/>`);
      p.push(`<text class="ch-annot" x="${ax4 - 6}" y="${ay4}" text-anchor="end" ${annotStyle}>${L.compact ? "L4：接近 ICA" : "第 4 层：与 ICA 接近"}</text>`);

      // guide + dots placeholders
      p.push(`<line id="autoGuide" class="ch-guide" x1="0" y1="${M.t}" x2="0" y2="${H - M.b}" style="display:none"/>`);
      p.push('<g id="autoDots"></g>');

      // series
      const keys = DATA.order.filter((k) => visible.has(k));
      if (!keys.length) {
        p.push(`<text x="${(M.l + W - M.r) / 2}" y="${(M.t + H - M.b) / 2}" text-anchor="middle" style="font-family:var(--font-sans);font-size:${L.compact ? 16 : 13}px" fill="#6b746d">请至少在上方选择一种方法</text>`);
      }
      DATA.order.forEach((key) => {
        if (!visible.has(key)) return;
        const s = DATA.series[key];
        const path = s.values.map((v, i) => `${i === 0 ? "M" : "L"}${xs(i).toFixed(1)} ${ys(v).toFixed(1)}`).join(" ");
        p.push(`<path d="${path}" fill="none" stroke="${s.color}" stroke-width="${s.main ? L.strokeMain : L.stroke}" stroke-linecap="round" stroke-linejoin="round" ${s.dash ? `stroke-dasharray="${s.dash}"` : ""} opacity="${s.main ? 1 : 0.92}"/>`);
        s.values.forEach((v, i) => {
          p.push(`<circle cx="${xs(i)}" cy="${ys(v)}" r="${s.main ? L.dotMain : L.dot}" fill="${s.color}" stroke="#fbf8f2" stroke-width="${L.dotStroke}"/>`);
        });
      });
      svg.innerHTML = p.join("");
      hideTip();
    }

    function hideTip() {
      if (tip) tip.hidden = true;
      tipPinned = false;
      const g = svg.querySelector("#autoGuide");
      const dots = svg.querySelector("#autoDots");
      if (g) g.style.display = "none";
      if (dots) dots.innerHTML = "";
    }

    function handleMove(clientX, clientY, pointerType) {
      if (!L) return;
      const { W, H, M } = L;
      const { xs, ys } = scales();
      const rect = svg.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const xUser = ((clientX - rect.left) / rect.width) * W;
      if (xUser < M.l - 22 || xUser > W - M.r + 22) { if (pointerType !== "touch") hideTip(); return; }
      let layer = 0, best = Infinity;
      DATA.layers.forEach((l) => {
        const d = Math.abs(xs(l) - xUser);
        if (d < best) { best = d; layer = l; }
      });
      const g = svg.querySelector("#autoGuide");
      const dots = svg.querySelector("#autoDots");
      if (!g || !dots) return;
      g.setAttribute("x1", xs(layer)); g.setAttribute("x2", xs(layer));
      g.style.display = "";
      dots.innerHTML = "";
      const rows = [];
      DATA.order.filter((k) => visible.has(k)).forEach((key) => {
        const s = DATA.series[key];
        const y = ys(s.values[layer]);
        dots.insertAdjacentHTML("beforeend", `<circle cx="${xs(layer)}" cy="${y}" r="${(L.compact ? 10 : 7.5)}" fill="none" stroke="${s.color}" stroke-width="2" opacity=".55"/>`);
        rows.push(`<div class="tip-row"><span><i style="background:${s.color}"></i>${s.name}</span><b>${s.values[layer].toFixed(3)}</b></div>`);
      });
      if (!tip) return;
      tip.innerHTML = `<strong>Layer ${layer}${layer === 5 ? " · 最后一层" : ""}</strong>${rows.join("") || '<div class="tip-row"><span>未选择任何方法</span></div>'}`;
      tip.hidden = false;
      tipPinned = pointerType === "touch";
      const wrapRect = wrap.getBoundingClientRect();
      const px = ((xs(layer) / W) * rect.width + rect.left) - wrapRect.left;
      const tw = tip.offsetWidth || 190;
      let left = px + 14;
      if (left + tw > wrap.clientWidth - 8) left = px - tw - 14;
      tip.style.left = clamp(left, 8, Math.max(8, wrap.clientWidth - tw - 8)) + "px";
      tip.style.top = "14px";
      tip.style.bottom = "auto";
    }

    legendBtns.forEach((btn) => btn.addEventListener("click", () => {
      const key = btn.dataset.series;
      if (visible.has(key)) visible.delete(key); else visible.add(key);
      btn.classList.toggle("is-on", visible.has(key));
      btn.setAttribute("aria-pressed", visible.has(key) ? "true" : "false");
      render();
    }));
    $$(".chart-quick button").forEach((btn) => btn.addEventListener("click", () => {
      const preset = btn.dataset.preset;
      visible.clear();
      if (preset === "saecia") { visible.add("sae"); visible.add("ica"); }
      else DATA.order.forEach((k) => visible.add(k));
      legendBtns.forEach((b) => {
        const on = visible.has(b.dataset.series);
        b.classList.toggle("is-on", on);
        b.setAttribute("aria-pressed", on ? "true" : "false");
      });
      render();
    }));
    svg.addEventListener("pointermove", (e) => handleMove(e.clientX, e.clientY, e.pointerType || "mouse"));
    svg.addEventListener("pointerdown", (e) => handleMove(e.clientX, e.clientY, e.pointerType || "mouse"));
    svg.addEventListener("pointerleave", (e) => { if (e.pointerType !== "touch" && !tipPinned) hideTip(); });
    svg.addEventListener("pointercancel", (e) => { if (e.pointerType !== "touch") hideTip(); });
    document.addEventListener("pointerdown", (e) => {
      if (tip && !tip.hidden && !svg.contains(e.target)) hideTip();
    }, true);
    let resizeTimer = null;
    window.addEventListener("resize", () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        const nowCompact = (wrap ? wrap.clientWidth : 760) < 560;
        if (!L || nowCompact !== L.compact) render();
      }, 100);
    });
    render();
  }

  /* ======================================================================
     10. IOI patching lab
     ====================================================================== */
  function initIoiLab() {
    const slider = $("#ioiK");
    if (!slider) return;
    const KL0 = 2.05;
    const MODES = {
      sae: { label: "SAE 稀疏 · α=3e-4", short: "SAE α=3e-4", color: "#0f766e", floor: 0.12, amp: 1.93, tau: 2.1 },
      strong: { label: "SAE 强稀疏 · α=1e-3", short: "SAE α=1e-3", color: "#c18a1a", floor: 0.55, amp: 1.50, tau: 1.8 },
      pca: { label: "PCA", short: "PCA", color: "#8a5aa8", floor: 0.62, amp: 1.43, tau: 5.5 },
      dense: { label: "非稀疏 SAE · α=0", short: "非稀疏 α=0", color: "#3559c7", floor: 0.48, amp: 1.57, tau: 4.6 }
    };
    const ORDER = ["sae", "strong", "pca", "dense"];
    const QUEUE = [
      "IOI 名字检索", "反事实名字（Vanessa）", "重复名字抑制", "给予动作 → 接收者",
      "句末宾语位置", "名字词性", "姓氏模式", "叙事上下文", "句法结构", "性别线索", "标点线索", "其他特征"
    ];
    const state = { mode: "sae", k: 0 };
    const kl = (cfg, k) => cfg.floor + cfg.amp * Math.exp(-k / cfg.tau);
    const chart = $("#ioiChart");
    const queueEl = $("#ioiQueue");
    if (queueEl) queueEl.innerHTML = QUEUE.map((name, i) => `<span class="queue-chip" data-i="${i}"><b>${String(i + 1).padStart(2, "0")}</b>${name}</span>`).join("");

    function drawChart() {
      if (!chart) return;
      const W = 520, H = 250, M = { l: 40, r: 14, t: 16, b: 40 };
      const YMAX = 2.2;
      const xs = (k) => M.l + (k / 12) * (W - M.l - M.r);
      const ys = (v) => H - M.b - (v / YMAX) * (H - M.t - M.b);
      const p = [];
      [0, 0.5, 1, 1.5, 2].forEach((t) => {
        p.push(`<line class="${t === 0 ? "ioi-axis" : "ioi-grid-line"}" x1="${M.l}" y1="${ys(t)}" x2="${W - M.r}" y2="${ys(t)}"/>`);
        p.push(`<text class="ioi-tick" x="${M.l - 7}" y="${ys(t) + 3.5}" text-anchor="end">${t.toFixed(1)}</text>`);
      });
      p.push(`<line class="ioi-axis" x1="${M.l}" y1="${M.t}" x2="${M.l}" y2="${H - M.b}"/>`);
      [0, 3, 6, 9, 12].forEach((k) => {
        p.push(`<text class="ioi-tick" x="${xs(k)}" y="${H - M.b + 17}" text-anchor="middle">${k}</text>`);
      });
      p.push(`<text class="ioi-axis-title" x="${M.l}" y="${H - 8}" text-anchor="start">修补的特征组数（示意，0–12）</text>`);
      p.push(`<text class="ioi-axis-title" x="${W - M.r}" y="${H - 8}" text-anchor="end">纵轴：KL(z‖y)</text>`);
      // curves: non-active first, active last
      ORDER.slice().sort((a, b) => (a === state.mode ? 1 : 0) - (b === state.mode ? 1 : 0)).forEach((key) => {
        const cfg = MODES[key];
        const active = key === state.mode;
        let d = "";
        for (let k = 0; k <= 12; k++) d += `${k === 0 ? "M" : "L"}${xs(k).toFixed(1)} ${ys(kl(cfg, k)).toFixed(1)} `;
        p.push(`<path class="ioi-curve" d="${d.trim()}" stroke="${cfg.color}" stroke-width="${active ? 3.2 : 1.8}" opacity="${active ? 1 : 0.26}" ${active ? "" : 'stroke-dasharray="3 4"'}/>`);
      });
      const cfg = MODES[state.mode];
      p.push(`<circle class="ioi-marker" cx="${xs(state.k)}" cy="${ys(kl(cfg, state.k))}" r="5.5" fill="${cfg.color}"/>`);
      chart.innerHTML = p.join("");
    }

    function update() {
      const cfg = MODES[state.mode];
      const k = state.k;
      const klv = kl(cfg, k);
      const blend = clamp((KL0 - klv) / KL0, 0, 1);
      const pBob = 0.88 * (1 - blend) + 0.12 * blend;
      const pVan = 0.04 * (1 - blend) + 0.72 * blend;
      const nBob = Math.round(pBob * 100);
      const nVan = Math.round(pVan * 100);
      const nOther = Math.max(0, 100 - nBob - nVan);

      const setBar = (id, pct) => {
        const el = $(id);
        if (el) el.style.width = pct.toFixed(1) + "%";
      };
      setBar("#ioiBarBob", pBob * 100);
      setBar("#ioiBarVanessa", pVan * 100);
      setBar("#ioiBarOther", (pBob + pVan < 1 ? (1 - pBob - pVan) : 0) * 100);
      const setText = (id, text) => { const el = $(id); if (el) el.textContent = text; };
      setText("#ioiProbBob", nBob + "%");
      setText("#ioiProbVanessa", nVan + "%");
      setText("#ioiProbOther", nOther + "%");
      setText("#ioiKL", klv.toFixed(2));
      setText("#ioiKOut", `${k} / 12 组`);
      const extra = klv > 1.45 ? "距离目标还很远" : klv > 0.75 ? "开始靠近目标" : klv > 0.32 ? "明显接近目标" : "已很接近反事实目标";
      setText("#ioiKLExtra", extra);
      const flipped = pVan > pBob;
      const status = $("#ioiStatus");
      if (status) {
        status.textContent = k === 0 ? "尚未修补：保持原句行为" : flipped ? "行为已翻转：接近反事实目标" : "正在向反事实目标移动";
        status.classList.toggle("is-flipped", k > 0 && flipped);
        status.classList.toggle("is-moving", k > 0 && !flipped);
      }
      const baseChip = $("#ioiBaseChip");
      if (baseChip) baseChip.textContent = k === 0 ? "原本预测：Bob" : flipped ? "修补后预测：Vanessa" : "修补后仍预测：Bob";
      setText("#ioiQueueHint", `已写入前 ${k} 组特征差异`);
      if (queueEl) $$(".queue-chip", queueEl).forEach((chip, i) => {
        chip.classList.toggle("is-patched", i < k);
        chip.classList.toggle("is-next", i === k);
      });
      setRangeFill(slider);
      drawChart();
    }

    slider.addEventListener("input", () => { state.k = Number(slider.value); update(); });
    $$("#ioiModes button").forEach((btn) => btn.addEventListener("click", () => {
      state.mode = btn.dataset.mode;
      $$("#ioiModes button").forEach((b) => {
        const on = b === btn;
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-pressed", on ? "true" : "false");
      });
      update();
    }));
    // Let clicking a queue chip jump the slider to just after that group.
    if (queueEl) queueEl.addEventListener("click", (e) => {
      const chip = e.target.closest(".queue-chip");
      if (!chip) return;
      const i = Number(chip.dataset.i);
      state.k = state.k === i + 1 ? i : i + 1;
      slider.value = String(state.k);
      update();
    });
    update();
  }

  /* ======================================================================
     11. Apostrophe feature lab
     ====================================================================== */
  function initApostropheLab() {
    const barsEl = $("#apoBars");
    if (!barsEl) return;
    const DELTAS_ON = [["s", 1.00], ["’", 0.42], ["re", 0.37], ["ve", 0.24], ["t", 0.22], ["ll", 0.17], ["m", 0.11]];
    const DELTAS_OFF = [["s", 0.02], ["’", 0.01], ["re", 0.01], ["ve", 0.01], ["t", 0.02], ["ll", 0.01], ["m", 0.00]];
    const SAMPLES = {
      its: {
        tokens: ["It", "’", "s", "closed", "."], target: 1, act: 8.7,
        context: "it’s 中的缩写撇号（所有格 / 缩写语境）",
        note: "<strong>输入：</strong>撇号处强烈激活。<strong>输出：</strong>消融特征 556 后，logit 降幅最大的仍是紧随撇号之后的 <em>s</em>。模型似乎正用这个特征为 it’s 里的 s 做准备。"
      },
      lets: {
        tokens: ["Let", "’", "s", "go", "."], target: 1, act: 8.2,
        context: "let’s 中的缩写撇号（let us）",
        note: "换成 let’s，结论不变：消融 556 后受影响最大的仍是 <em>s</em>。输入检测撇号，输出为后面的 s 做准备。"
      },
      dont: {
        tokens: ["Don", "’", "t", "stop", "."], target: 1, act: 6.8,
        context: "don’t 中的否定缩写；这类语境还涉及更专门的撇号特征（附录图 15）",
        note: "特征 556 在这里仍有较强激活，但 don’t 语境还有更专门的撇号特征参与（见附录图 15）；单看 556 不能解释全部行为。"
      },
      obrien: {
        tokens: ["O", "’", "Brien", "wrote", "a", "book"], target: 1, act: 7.4,
        context: "姓氏 O’Brien 中的撇号",
        note: "在 O’Brien 这样的姓氏里，556 同样被撇号点亮；输出侧仍以 <em>s</em> 的 logit 降幅最大，可能对应 O’Brien’s 这类所有格。"
      },
      plus: {
        tokens: ["5", "+", "3", "=", "8"], target: 1, act: 0.1,
        context: "加号 +：与撇号无关",
        note: "当前 token 是加号，特征 556 几乎不激活；消融它，下一 token 的预测几乎不变。"
      }
    };
    let current = "its";

    function render(key) {
      current = key;
      const s = SAMPLES[key];
      const activeFeature = s.act > 1;
      const sentence = s.tokens.map((tok, i) =>
        `<span class="tok${i === s.target ? " is-target" : ""}${i === s.target && !activeFeature ? " is-zero" : ""}">${tok}</span>`
      ).join("");
      const sentenceEl = $("#apoSentence");
      if (sentenceEl) sentenceEl.innerHTML = sentence;
      const actVal = $("#apoActVal"), actBar = $("#apoActBar"), ctx = $("#apoContext");
      if (actVal) actVal.textContent = `${s.act.toFixed(1)} / 10`;
      if (actBar) {
        actBar.style.width = `${clamp(s.act * 10, 0, 100)}%`;
        actBar.classList.toggle("is-zero", !activeFeature);
      }
      if (ctx) ctx.textContent = s.context;

      const deltas = activeFeature ? DELTAS_ON : DELTAS_OFF;
      barsEl.innerHTML = deltas.map(([tok, val]) => {
        const top = activeFeature && val === 1.00;
        const width = activeFeature ? val * 100 : val * 100; // zero sample bars are naturally tiny on the 0-1 scale
        return `<div class="apo-bar-row${top ? " is-top" : ""}">
          <span class="apo-token">${tok}</span>
          <div class="apo-bar-track"><i style="width:${width.toFixed(1)}%"></i></div>
          <span class="apo-delta">−${val.toFixed(2)}</span>
        </div>`;
      }).join("");

      const chip = $("#apoEffectChip");
      if (chip) {
        chip.textContent = activeFeature ? "最强受影响：s（−1.00）" : "几乎无影响";
        chip.classList.toggle("is-zero", !activeFeature);
      }
      const insight = $("#apoInsight");
      if (insight) insight.innerHTML = s.note;

      $$("#apoSamples button").forEach((b) => {
        const on = b.dataset.sample === key;
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-pressed", on ? "true" : "false");
      });
    }

    $$("#apoSamples button").forEach((btn) => btn.addEventListener("click", () => render(btn.dataset.sample)));
    render(current);
  }

  /* ======================================================================
     12. Closing-parenthesis circuit lab
     ====================================================================== */
  function initCircuitLab() {
    const svg = $("#circuitSvg");
    if (!svg) return;
    const W = 920, H = 400;
    const NODES = [
      { id: "n2179", col: "in", x: 18, y: 58, w: 176, h: 64, fid: "0_2179", lines: ["首 token 在 “(” 之后"], desc: "检测紧跟在左括号之后出现的首个 token。" },
      { id: "n1906", col: "in", x: 18, y: 154, w: 176, h: 64, fid: "1_1906", lines: ["数学 / 代码里的 “(”"], desc: "检测数学或编程语境中的左括号。" },
      { id: "n141", col: "in", x: 18, y: 250, w: 176, h: 64, fid: "0_141 · 0_2894", lines: ["缩写词", "（Acronyms）"], desc: "检测缩写词（原图中 0_141 与 0_2894 是两个相邻节点，此处合并显示）。" },
      { id: "n1450", col: "mid", x: 236, y: 64, w: 184, h: 64, fid: "1_450", lines: ["开放括号及括号后的 token"], desc: "对开放括号以及括号后 token 的概括性表征，尤其针对首个位置；它把多个输入线索汇总后传给后面的括号特征。" },
      { id: "n2802", col: "mid", x: 236, y: 160, w: 184, h: 64, fid: "2_2802", lines: ["括号中的词，尤其在首位", "→ 预测 “)”"], desc: "概括括号中的所有词，尤其在首个位置；已经带有“预测右括号”的倾向。" },
      { id: "n2628", col: "mid", x: 236, y: 256, w: 184, h: 64, fid: "2_2628 · 2_690", lines: ["括号中的缩写词", "→ 预测缩写 / 后续文本"], desc: "检测括号内（尤其是疾病名等之后的括号内）的缩写词，并参与预测后续内容（原图为 2_2628 与 2_690 两个节点，此处合并显示）。" },
      { id: "n31084", col: "late", x: 474, y: 82, w: 188, h: 64, fid: "3_1084", lines: ["括号后文本 → 预测 “)”"], desc: "到第 3 层，“括号后文本 → 预测右括号”的特征已经形成，接收来自 1_450 与 2_2802 等上游的汇入。" },
      { id: "n42688", col: "late", x: 474, y: 224, w: 188, h: 64, fid: "4_2688 · 4_2393", lines: ["括号后文本 / 缩写", "→ 预测 “)”"], desc: "第 4 层的两个相近特征：括号后文本（4_2688）与括号后缩写词（4_2393）都会预测右括号；此处合并显示。" },
      { id: "n52809", col: "out", x: 714, y: 122, w: 188, h: 72, fid: "5_2809 *", lines: ["右括号预测特征", "“括号后文本 → )”"], desc: "第 5 层（最后一层）的右括号预测特征，直接把方向映射到解嵌入空间中的右括号 token 变体。", note: "编号提示：正文 5.3 节写的是特征 5_2027，而图 5 底部节点标作 5_2809；此处沿用图 5 标号，引用时建议核对。" }
    ];
    const EDGES = [
      ["n2179", "n1450", 2.0], ["n1906", "n2802", 4.2], ["n141", "n2628", 3.2],
      ["n1450", "n2802", 4.6], ["n1450", "n31084", 2.2],
      ["n2802", "n31084", 2.6], ["n2802", "n42688", 1.8],
      ["n2628", "n42688", 4.0], ["n31084", "n42688", 2.4],
      ["n31084", "n52809", 2.6], ["n42688", "n52809", 4.2]
    ];
    const byId = Object.fromEntries(NODES.map((n) => [n.id, n]));
    let selected = null;

    // Build the SVG once
    const p = [];
    p.push(`<defs>
      <marker id="ctArrowBase" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0 L10 5 L0 10 Z" fill="#0f766e" fill-opacity=".45"/></marker>
      <marker id="ctArrowLit" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0 L10 5 L0 10 Z" fill="#d8512f"/></marker>
    </defs>`);
    // column headers & separators
    const cols = [
      { x: 106, t: "INPUT EVIDENCE · L0–L1" },
      { x: 328, t: "MID · L1–L2" },
      { x: 568, t: "CONVERGE · L3–L4" },
      { x: 808, t: "OUTPUT · L5" }
    ];
    cols.forEach((c) => p.push(`<text class="ct-col-title" x="${c.x}" y="26" text-anchor="middle">${c.t}</text>`));
    [214, 452, 694].forEach((x) => p.push(`<line class="ct-col-line" x1="${x}" y1="40" x2="${x}" y2="384"/>`));

    // token box (under layer 5)
    p.push(`<line class="ct-token-link" id="ctTokenLink" x1="808" y1="198" x2="808" y2="284"/>`);
    p.push(`<rect class="ct-token-box" x="726" y="286" width="164" height="58" rx="15"/>`);
    p.push(`<text class="ct-token-text" x="808" y="311" text-anchor="middle">)   ]   }   】</text>`);
    p.push(`<text class="ct-token-sub" x="808" y="329" text-anchor="middle">解嵌入 → 右括号变体 token</text>`);

    // edges
    EDGES.forEach(([s, t, w], i) => {
      const a = byId[s], b = byId[t];
      const sx = a.x + a.w, sy = a.y + a.h / 2;
      const tx = b.x - 2, ty = b.y + b.h / 2;
      const dx = Math.max(34, (tx - sx) * 0.52);
      const d = `M${sx} ${sy} C${sx + dx} ${sy}, ${tx - dx} ${ty}, ${tx} ${ty}`;
      const sw = (1.0 + w * 0.72).toFixed(2);
      p.push(`<path class="ct-edge" data-i="${i}" data-source="${s}" data-target="${t}" d="${d}" stroke-width="${sw}" marker-end="url(#ctArrowBase)"/>`);
    });

    // nodes
    NODES.forEach((n) => {
      const rx = 15;
      const idY = n.h === 72 ? 21 : 18;
      const ys = n.lines.length === 1 ? [n.h === 72 ? 45 : 44] : (n.h === 72 ? [43, 58] : [38, 53]);
      const labelHtml = n.lines.map((line, i) => `<text class="ct-label" x="${n.x + n.w / 2}" y="${n.y + ys[i]}" text-anchor="middle">${line}</text>`).join("");
      p.push(`<g class="ct-node ct-${n.col}" data-id="${n.id}" tabindex="0" role="button" aria-label="${n.fid}，${n.lines.join("，")}。点击查看上下游。">
        <rect x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="${rx}"/>
        <text class="ct-id" x="${n.x + 14}" y="${n.y + idY}">${n.fid}</text>
        ${labelHtml}
      </g>`);
    });
    svg.innerHTML = p.join("");

    const nodeEls = new Map();
    $$(".ct-node", svg).forEach((el) => nodeEls.set(el.dataset.id, el));
    const edgeEls = $$(".ct-edge", svg);
    const detail = $("#circuitDetail");

    function defaultDetail() {
      if (!detail) return;
      detail.innerHTML = `<h4>点击任意节点，查看它的上游来源与下游影响</h4>
        <p>这是一张简化的因果回路：左侧是输入线索（括号、括号后首 token、缩写词），中间层把线索汇成“括号内文本 / 缩写 → 预测右括号”，最后汇聚到第 5 层的右括号预测特征。</p>
        <div class="cd-meta"><span>节点编号 = <b>层号_特征号</b></span><span>边越粗 = <b>消融测得的因果影响越强</b></span><span>原始完整回路见下方论文图 5</span></div>`;
    }

    function update() {
      const neighbors = new Set();
      if (selected) {
        EDGES.forEach(([s, t]) => {
          if (s === selected) neighbors.add(t);
          if (t === selected) neighbors.add(s);
        });
      }
      nodeEls.forEach((el, id) => {
        el.classList.toggle("is-selected", id === selected);
        el.classList.toggle("is-neighbor", id !== selected && neighbors.has(id));
        el.classList.toggle("is-dim", selected !== null && id !== selected && !neighbors.has(id));
        el.setAttribute("aria-pressed", id === selected ? "true" : "false");
      });
      edgeEls.forEach((el) => {
        const s = el.dataset.source, t = el.dataset.target;
        const lit = selected !== null && (s === selected || t === selected);
        el.classList.toggle("is-lit", lit);
        el.setAttribute("marker-end", lit ? "url(#ctArrowLit)" : "url(#ctArrowBase)");
      });
      const tokenLink = svg.querySelector("#ctTokenLink");
      if (tokenLink) tokenLink.style.opacity = selected === "n52809" || selected === null ? "1" : ".35";

      if (!detail) return;
      if (!selected) { defaultDetail(); return; }
      const n = byId[selected];
      const ups = EDGES.filter((e) => e[1] === selected).map((e) => byId[e[0]]);
      const downs = EDGES.filter((e) => e[0] === selected).map((e) => byId[e[1]]);
      const fmt = (arr) => arr.length ? arr.map((x) => `<span class="cd-id">${x.fid}</span>（${x.lines[0]}）`).join("、") : "无（这是输入线索或目标输出）";
      detail.innerHTML = `<h4><span class="cd-id">${n.fid}</span> · ${n.lines.join(" ")}</h4>
        <p>${n.desc}</p>
        <div class="cd-meta"><span><b>上游来源：</b>${fmt(ups)}</span><span><b>下游影响：</b>${fmt(downs)}</span></div>
        ${n.note ? `<p class="cd-note">${n.note}</p>` : ""}`;
    }

    svg.addEventListener("click", (e) => {
      const node = e.target.closest ? e.target.closest(".ct-node") : null;
      if (!node) return;
      const id = node.dataset.id;
      selected = selected === id ? null : id;
      update();
    });
    svg.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const node = e.target.closest ? e.target.closest(".ct-node") : null;
      if (!node) return;
      e.preventDefault();
      const id = node.dataset.id;
      selected = selected === id ? null : id;
      update();
    });
    const reset = $("#circuitReset");
    if (reset) reset.addEventListener("click", () => { selected = null; update(); });
    defaultDetail();
    update();
  }

  /* ======================================================================
     13. Quiz
     ====================================================================== */
  function initQuiz() {
    const list = $("#quizList");
    if (!list) return;
    const QUIZ = [
      {
        tag: "叠加 · SUPERPOSITION",
        q: "为什么一个神经元可能同时响应多个无关概念？",
        options: [
          "每个神经元在训练时被强制只接一个概念",
          "模型要表示的特征数超过层维度数，且特征足够稀疏，于是把特征存进非正交方向",
          "模型的层数比训练数据还多",
          "输出层没有使用 softmax"
        ],
        answer: 1,
        explain: "叠加假说：特征比维度多，正交方向不够用；稀疏使非正交方向之间的干扰可以承受。神经元坐标只是这些特征方向的混合读数。",
        link: { href: "#problem", text: "回看 01 · 叠加实验室" }
      },
      {
        tag: "方法 · SAE",
        q: "在 SAE 的损失函数中，稀疏惩罚项 α‖c‖₁ 的直接作用是什么？",
        options: [
          "让字典特征两两正交",
          "惩罚激活系数 c 的绝对值之和，鼓励只用少数特征",
          "自动把字典扩容倍数 R 调大",
          "保证重构误差为 0"
        ],
        answer: 1,
        explain: "ℓ₁ 是稀疏惩罚（ℓ₀ 的凸松弛）；重构项才负责让 x̂ 像 x。α 越大，激活越稀疏，但重构误差往往越大。",
        link: { href: "#method", text: "回看 02 · 方法与公式" }
      },
      {
        tag: "评测 · 自动解释",
        q: "论文里的 autointerpretability score 本质上是哪个相关系数？",
        options: [
          "GPT-4 写的解释与人类解释之间的文本相似度",
          "字典特征激活与神经元激活之间的相关系数",
          "GPT-3.5 按解释模拟的激活与真实激活之间的相关系数",
          "50,000 个片段中高激活片段所占的比例"
        ],
        answer: 2,
        explain: "GPT-4 根据 5 个高激活片段写解释；GPT-3.5 在 5 个高激活 + 5 个随机片段（共 640 token）上模拟激活；模拟与真实激活的相关系数就是分数，可以为负。",
        link: { href: "#interpretability", text: "回看 03 · 自动解释流水线" }
      },
      {
        tag: "因果 · IOI 修补",
        q: "在 IOI 激活修补实验中，KL(z‖y) 越小说明什么？",
        options: [
          "修补后模型的输出分布 z 越接近反事实目标 y",
          "字典的重构误差越小",
          "被修补的特征数量一定越少",
          "模型完全没有被改变"
        ],
        answer: 0,
        explain: "y 是反事实目标句的输出分布，z 是修补后的原句输出。KL 越小越接近目标；达到给定 KL 所需修补的特征越少，说明定位越紧。",
        link: { href: "#ioi", text: "回看 04 · IOI 修补台" }
      },
      {
        tag: "权衡 · 稀疏系数 α",
        q: "在 IOI 修补中，为什么把稀疏系数 α 调得更大反而可能不利？",
        options: [
          "α 越大，字典特征越多，排序越慢",
          "α 越大，特征更稀疏，但重构精度下降，最小可达 KL（KL 地板）更高",
          "α 越大，PCA 会自动取代 SAE",
          "α 越大，ACDC 算法会失效"
        ],
        answer: 1,
        explain: "图 3 中 α = 1e-3 的曲线停在更高的 KL。更稀疏不一定更好：重构丢失的信息会让修补无法完全到达目标，所以稀疏性、保真度与定位效率要一起看。",
        link: { href: "#ioi", text: "回看 04 · 图 3 的三点读法" }
      },
      {
        tag: "案例 · 撇号特征 556",
        q: "消融撇号特征 556 后，论文观察到哪个 token 的预测 logit 下降最多？",
        options: [
          "句号 “.”",
          "紧随撇号之后的 “s”",
          "人名 “Alice”",
          "左括号 “(”"
        ],
        answer: 1,
        explain: "输入侧 556 对撇号（尤其在缩写 / 所有格中）强烈激活；输出侧消融它主要降低 s 的 logit，符合“检测撇号并为后面的 s 做准备”的解释。但并非所有撇号语境都由 556 包办。",
        link: { href: "#cases", text: "回看 05 · 撇号实验台" }
      },
      {
        tag: "局限 · 批判性阅读",
        q: "以下哪一项是论文明确承认的局限？",
        options: [
          "SAE 重构不是零损失：Pythia-70M 第 2 层残差流替换为重构后，Pile 困惑度从 25 升到 40",
          "SAE 训练所需算力比训练原模型高几个数量级",
          "叠加问题已经在所有层、所有模型上被完全解决",
          "MLP 字典中的死特征比残差流更少"
        ],
        answer: 0,
        explain: "作者明确报告了重构不完美、MLP 死特征多、方法目前最适合残差流、泛化待验证等限制。SAE 训练只需无标签激活，算力比原模型训练少几个数量级。",
        link: { href: "#discussion", text: "回看 06 · 讨论与局限" }
      }
    ];
    const total = QUIZ.length;
    const state = { answers: new Array(total).fill(null), answered: 0, correct: 0 };
    const elAnswered = $("#quizAnswered"), elCorrect = $("#quizCorrect"), bar = $("#quizProgressBar");
    const finalBox = $("#quizFinal"), finalMark = $("#quizFinalMark"), finalTitle = $("#quizFinalTitle"), finalText = $("#quizFinalText");

    function updateSummary() {
      if (elAnswered) elAnswered.textContent = String(state.answered);
      if (elCorrect) elCorrect.textContent = String(state.correct);
      if (bar) bar.style.width = ((state.answered / total) * 100).toFixed(1) + "%";
      if (finalBox) {
        const done = state.answered === total;
        finalBox.hidden = !done;
        if (done) {
          const c = state.correct;
          let title = "完成！", text = "";
          if (c === total) { title = "满分！你可以把这篇论文讲给别人听了"; text = "概念、公式、实验与局限都掌握得很稳。试着向同学解释“为什么稀疏性既是 SAE 的武器，也是它的限制”。"; }
          else if (c >= total - 2) { title = "很稳！只差一点点"; text = "回看错题的解析，特别留意 α 的权衡、自动解释协议和论文承认的局限。"; }
          else if (c >= Math.ceil(total / 2)) { title = "基础不错，再巩固一下"; text = "建议重读 02 节公式卡与 04 节图 3 的读法，再玩一遍 SAE 工作台和 IOI 修补台。"; }
          else { title = "别急，先玩演示再回来"; text = "6 个交互演示对应 7 道题的核心直觉。看完演示后点“重新开始”，你会发现顺很多。"; }
          if (finalMark) finalMark.textContent = c === total ? "★" : c >= total - 2 ? "✦" : "◎";
          if (finalTitle) finalTitle.textContent = title;
          if (finalText) finalText.textContent = text;
        }
      }
    }

    function render() {
      list.innerHTML = QUIZ.map((item, qi) => `
        <article class="quiz-card" data-index="${qi}">
          <div class="quiz-card-top"><span class="quiz-num">Q${qi + 1}</span><span class="quiz-tag">${item.tag}</span></div>
          <h4 class="quiz-q">${item.q}</h4>
          <div class="quiz-options">
            ${item.options.map((opt, oi) => `<button type="button" class="quiz-option" data-i="${oi}"><span class="opt-key">${"ABCD"[oi]}</span><span>${opt}</span></button>`).join("")}
          </div>
          <div class="quiz-feedback" hidden></div>
        </article>`).join("");
      state.answers = new Array(total).fill(null);
      state.answered = 0; state.correct = 0;
      updateSummary();
    }

    list.addEventListener("click", (e) => {
      const btn = e.target.closest ? e.target.closest(".quiz-option") : null;
      if (!btn) return;
      const card = btn.closest(".quiz-card");
      if (!card) return;
      const qi = Number(card.dataset.index);
      if (state.answers[qi] !== null) return;
      const chosen = Number(btn.dataset.i);
      const item = QUIZ[qi];
      const isCorrect = chosen === item.answer;
      state.answers[qi] = chosen;
      state.answered += 1;
      if (isCorrect) state.correct += 1;

      $$(".quiz-option", card).forEach((b, i) => {
        b.disabled = true;
        if (i === item.answer) b.classList.add("is-correct");
        else if (i === chosen) b.classList.add("is-wrong");
        else b.classList.add("is-muted");
      });
      card.classList.add(isCorrect ? "is-correct" : "is-wrong");
      const fb = $(".quiz-feedback", card);
      if (fb) {
        fb.hidden = false;
        fb.innerHTML = `<strong>${isCorrect ? "✓ 正确" : "✗ 再想想"}</strong>${item.explain} <a href="${item.link.href}">${item.link.text} →</a>`;
      }
      updateSummary();
    });
    const reset = $("#quizReset");
    if (reset) reset.addEventListener("click", render);
    render();
  }

  /* ======================================================================
     14. Glossary
     ====================================================================== */
  function initGlossary() {
    const grid = $("#glossaryGrid");
    if (!grid) return;
    const TERMS = [
      { zh: "多义性", en: "Polysemanticity", def: "一个神经元或维度会在多个互不相关的语境中激活，难以用单一概念解释。" },
      { zh: "单义性", en: "Monosemanticity", def: "一个特征只对应一个人类可理解的概念或属性；这是 SAE 想逼近的理想状态。" },
      { zh: "叠加", en: "Superposition", def: "网络在少于特征数的维度里，用非正交方向同时表示更多特征；稀疏激活让这种压缩划算。" },
      { zh: "超完备", en: "Overcomplete", def: "字典或特征的数量多于激活向量维度，即本文中的 R = d_hid / d_in > 1。" },
      { zh: "残差流", en: "Residual stream", def: "Transformer 中逐层读取并累加信息的向量通道；本文最主要的分析对象。" },
      { zh: "稀疏字典学习", en: "Sparse dictionary learning", def: "从数据中学一组特征方向，使每个数据向量都能写成少量特征的线性组合。" },
      { zh: "稀疏自编码器", en: "Sparse Autoencoder (SAE)", def: "单隐层自编码器，对隐层激活施加稀疏惩罚；本文中编码矩阵的行构成特征字典。" },
      { zh: "字典特征", en: "Dictionary feature", def: "SAE 学到的方向 f_k。理想情况下对应网络内部某个真实特征，但本质上是可解释、可干预的候选方向。" },
      { zh: "绑定权重", en: "Tied weights", def: "编码器与解码器权重互为转置。省一半显存、统一“检测 / 定义”方向，但在 MLP 上可能损失性能。" },
      { zh: "自动可解释性", en: "Autointerpretability", def: "用 LLM 给特征写解释，再用 LLM 按解释预测激活；模拟与真实激活的相关性就是得分。" },
      { zh: "Top-and-random 评分", en: "Top-and-random scoring", def: "用 5 个高激活片段 + 5 个随机片段（共 640 token）评分。只使用随机片段时分数通常更低。" },
      { zh: "激活修补", en: "Activation Patching", def: "把反事实目标句在某一层的特征激活差异写入原句残差流，观察输出是否向目标行为移动。" },
      { zh: "KL 散度", en: "KL divergence", def: "衡量两个概率分布的差异。本文的 D_KL(z‖y) 越小，修补后输出 z 越接近反事实目标 y。" },
      { zh: "ACDC", en: "Automated Circuit Discovery", def: "自动回路发现算法。本文把字典特征当作扁平计算图，逐个修补并按 KL 改善排序。" },
      { zh: "消融", en: "Ablation", def: "移除或削弱某个特征后再运行模型，观察输出或下游特征的变化；本文使用 less-than-rank-one 消融。" },
      { zh: "死特征", en: "Dead feature", def: "在整个语料上几乎从不激活的字典特征；在 MLP 字典中尤其常见。" },
      { zh: "帕累托前沿", en: "Pareto frontier", def: "多目标权衡中无法在不损害一个目标的前提下改进另一个目标的前沿；图 3 右比较编辑幅度与 KL。" },
      { zh: "间接宾语识别", en: "Indirect Object Identification (IOI)", def: "例如 “Alice gave a snack to ___” 应填 “Bob” 的任务；本文用于检验因果定位。" },
      { zh: "枚举式安全", en: "Enumerative safety", def: "用完整的特征列表解释模型计算，从而为“不出现欺骗等危险行为”提供更强保证的远景目标。" }
    ];
    const search = $("#glossarySearch"), count = $("#glossaryCount"), empty = $("#glossaryEmpty");
    grid.innerHTML = TERMS.map((t) => {
      const hay = `${t.zh} ${t.en} ${t.def}`.toLowerCase();
      return `<article class="term-card" data-search="${hay.replace(/"/g, "&quot;")}">
        <div class="term-head"><h4>${t.zh}</h4><span class="term-en">${t.en}</span></div>
        <p>${t.def}</p>
      </article>`;
    }).join("");
    const cards = $$(".term-card", grid);
    if (count) count.textContent = `${TERMS.length} 个术语`;

    function filter() {
      const q = (search ? search.value : "").trim().toLowerCase();
      let n = 0;
      cards.forEach((card) => {
        const show = !q || card.dataset.search.includes(q);
        card.hidden = !show;
        if (show) n += 1;
      });
      if (count) count.textContent = q ? `显示 ${n} / ${TERMS.length}` : `${TERMS.length} 个术语`;
      if (empty) empty.hidden = n !== 0;
    }
    if (search) search.addEventListener("input", filter);
    filter();
  }

  /* ======================================================================
     Boot
     ====================================================================== */
  safe("language", initLanguage);
  safe("type scale", initTypeScale);
  safe("drawer", initDrawer);
  safe("scroll", initScroll);
  safe("reveal", initReveal);
  safe("lightbox", initLightbox);
  safe("superposition", initSuperposition);
  safe("sae workbench", initSaeWorkbench);
  safe("autointerp tabs", initInterpTabs);
  safe("auto chart", initAutoChart);
  safe("ioi lab", initIoiLab);
  safe("apostrophe lab", initApostropheLab);
  safe("circuit lab", initCircuitLab);
  safe("quiz", initQuiz);
  safe("glossary", initGlossary);
})();
