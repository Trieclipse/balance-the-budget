// Policy menu UI: tabs, drawers, presets, challenges, in-place DOM patching, and Wealth Tax panel.
import {
  O, BY, CATS, CAT_MAP, PRESETS, CHALLENGES, WT_THR, WT_PRESETS,
  fmtB, fmt2036, wealthCalc, wealthOn, activeCh, isLocked, effSliderMax, enforceChallenge,
  potential, impact, optionMagnitude, isOptionActive, isOptionSuppressed,
  getSuppressionReason, magScale, conflictInfo, isTopLever, topLeverPotential,
  TOP_LEVER_2036
} from "./budget-model.js";
import {
  app, $, isMobileNarrow, totalActiveCount, matchesPreset,
  captureUndo, replaceStateObject
} from "./state.js";

let hooks = {
  onUpdate: () => {},
  onCheckWin: () => {},
  onToast: () => {}
};

let lastTabCat = null;

export function initMenu(callbacks = {}) {
  hooks = { ...hooks, ...callbacks };
  if (window.matchMedia) {
    window.matchMedia("(max-width: 600px)").addEventListener("change", renderOpts);
  }
}

function escHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function sliderLabel(o, v) {
  if (o.lab) return o.lab(v);
  if (o.abs) return v + o.unit;
  const s = v > 0 ? "+" : "";
  return s + (Math.round(v * 10) / 10) + " " + o.unit;
}

// ---------- Drawers ----------
export function setDrawer(drawerId, toggleId, open) {
  const d = $(drawerId);
  const t = $(toggleId);
  if (!d || !t) return;
  d.classList.toggle("collapsed", !open);
  t.setAttribute("aria-expanded", String(open));
}

// ---------- Presets & Challenges ----------
export function renderPresets() {
  const box = $("presets");
  if (!box) return;
  let btns = box.querySelectorAll("button.pill");
  if (btns.length !== PRESETS.length) {
    box.innerHTML = "";
    PRESETS.forEach(p => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "pill";
      b.dataset.preset = p.id;
      b.title = p.d;
      b.textContent = p.n;
      b.addEventListener("click", () => {
        const wasActive = (app.curPreset === p.id) || matchesPreset(p, app.S);
        captureUndo(wasActive ? 'Cleared "' + p.n + '".' : 'Loaded "' + p.n + '".');
        if (wasActive) {
          for (const k in p.set) delete app.S[k];
          if (p.set.wt_rate || p.set.wt_sur) {
            delete app.S.wt_thr;
            delete app.S.wt_rate;
            delete app.S.wt_sur;
            delete app.S.wt_av;
          }
          app.curPreset = null;
          app.curCh = null;
          app.chClearedMsg = "";
          hooks.onToast('Cleared "' + p.n + '".');
        } else {
          replaceStateObject(app.S, p.set);
          app.curCh = null;
          app.chClearedMsg = "";
          app.curPreset = p.id;
          app.curCat = "selected";
          app.query = "";
          const q = $("q");
          if (q) q.value = "";
          hooks.onToast('Loaded "' + p.n + '".');
        }
        renderPresets();
        renderChallenges();
        renderTabs({ smoothTab: true, centerTab: true });
        renderOpts();
        hooks.onUpdate({ userAction: true });
      });
      box.appendChild(b);
    });
    btns = box.querySelectorAll("button.pill");
  }

  let activeName = "";
  btns.forEach((b, idx) => {
    const p = PRESETS[idx];
    const isActive = (app.curPreset === p.id) || matchesPreset(p, app.S);
    if (isActive) activeName = p.n;
    b.setAttribute("aria-pressed", String(isActive));
  });

  const meta = $("presetMeta");
  if (meta) {
    meta.textContent = activeName || (PRESETS.length + " starting points");
    meta.classList.toggle("active", !!activeName);
  }
}

export function renderChallenges() {
  const box = $("challenges");
  if (!box) return;
  let btns = box.querySelectorAll("button.ch-pill");
  if (btns.length !== CHALLENGES.length) {
    box.innerHTML = "";
    CHALLENGES.forEach(c => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "pill ch-pill";
      b.dataset.ch = c.id;
      b.title = c.desc;
      b.textContent = c.n;
      b.addEventListener("click", () => {
        const prevSnap = app.undoSnap;
        captureUndo();
        app.curCh = (app.curCh === c.id) ? null : c.id;
        app.curPreset = null;
        app.prevChWin = false;
        const enf = enforceChallenge(app.S, app.curCh);
        app.chClearedMsg = enf ? enf.msg : "";
        // Only offer Undo when the challenge's rules removed picks.
        if (enf && enf.cleared) hooks.onToast(enf.msg);
        else app.undoSnap = prevSnap;
        renderPresets();
        renderChallenges();
        renderTabs();
        renderOpts();
        hooks.onUpdate({ userAction: true });
      });
      box.appendChild(b);
    });
    btns = box.querySelectorAll("button.ch-pill");
  }

  const ch = activeCh(app.curCh);
  btns.forEach((b, idx) => {
    const c = CHALLENGES[idx];
    b.setAttribute("aria-pressed", String(app.curCh === c.id));
  });

  const meta = $("chMeta");
  if (meta) {
    meta.textContent = ch ? ch.n : "Optional rules";
    meta.classList.toggle("active", !!ch);
  }
}

export function updateChallengeStatus(r, d36, debtPct) {
  const box = $("chStatus");
  const ch = activeCh(app.curCh);
  if (!box) return ch ? ch.check(r, d36, debtPct) : null;
  if (!ch) {
    box.innerHTML = "";
    return null;
  }
  const res = ch.check(r, d36, debtPct);
  box.innerHTML =
    '<div class="ch-status' + (res.ok ? " pass" : "") + '"><span>' +
      (res.ok ? "✓ Completed: " : "🎯 Goal: ") + escHtml(ch.goal) +
    '</span><span>' + escHtml(res.txt) + '</span></div>' +
    '<div class="ch-note">' + escHtml(app.chClearedMsg || ch.desc) + '</div>';
  return res;
}

// ---------- Category Tabs & Scroll Cues ----------
function catCount(k) {
  if (k === "selected") return totalActiveCount(app.S);
  if (k === "top") return 0;
  let n = 0;
  for (let i = 0; i < O.length; i++) {
    if (O[i].c === k && isOptionActive(O[i], app.S)) n++;
  }
  return n;
}

export function syncTabScroll() {
  const wrap = $("tabsWrap");
  const tabs = $("tabs");
  if (!wrap || !tabs) return;
  const canRight = tabs.scrollWidth > tabs.clientWidth + 2 && tabs.scrollLeft + tabs.clientWidth < tabs.scrollWidth - 4;
  const canLeft = tabs.scrollLeft > 4;
  wrap.classList.toggle("can-scroll-left", canLeft);
  wrap.classList.toggle("can-scroll-right", canRight);
}

export function ensureActiveTabVisible(opts = {}) {
  const { smooth = false, center = false } = opts;
  const t = $("tabs");
  if (!t || t.scrollWidth <= t.clientWidth + 2) return;
  const active = t.querySelector('[aria-pressed="true"]');
  if (!active) return;

  const tRect = t.getBoundingClientRect();
  const aRect = active.getBoundingClientRect();
  const maxScroll = Math.max(0, t.scrollWidth - t.clientWidth);
  const viewLeft = t.scrollLeft;
  const tabLeft = (aRect.left - tRect.left) + viewLeft;
  const tabRight = (aRect.right - tRect.left) + viewLeft;
  const cueZone = 48;
  let target = null;

  if (center) {
    const centered = tabLeft - (t.clientWidth - aRect.width) / 2;
    target = Math.max(0, Math.min(maxScroll, centered));
  } else {
    const leftClear = viewLeft > 4 ? cueZone : 12;
    const rightClear = (viewLeft + t.clientWidth < t.scrollWidth - 4) ? cueZone : 12;
    if (tabLeft < viewLeft + leftClear) {
      target = tabLeft <= cueZone ? 0 : Math.max(0, tabLeft - cueZone);
    } else if (tabRight > viewLeft + t.clientWidth - rightClear) {
      const desired = tabRight - t.clientWidth + cueZone;
      target = desired >= maxScroll - 4 ? maxScroll : Math.min(maxScroll, desired);
    }
  }

  if (target !== null && Math.abs(target - viewLeft) > 1) {
    if (smooth && typeof t.scrollTo === "function") {
      t.scrollTo({ left: target, behavior: "smooth" });
      setTimeout(syncTabScroll, 320);
    } else {
      t.scrollLeft = target;
    }
  }
}

export function renderTabs(opts = {}) {
  const { smoothTab = false, centerTab = false } = opts;
  const t = $("tabs");
  if (!t) return;
  const oc = $("optsCount");
  if (oc) oc.textContent = totalActiveCount(app.S) + " selected";

  const catChanged = app.curCat !== lastTabCat;
  lastTabCat = app.curCat;

  let btns = t.querySelectorAll("button.tab");
  if (btns.length !== CATS.length) {
    t.innerHTML = "";
    CATS.forEach(c => {
      const b = document.createElement("button");
      b.type = "button";
      b.dataset.cat = c.k;
      b.className = "tab" + (c.k === "selected" ? " sel-tab" : "");
      if (c.k === "top") {
        b.title = "Policies that can cut the 2036 deficit by over $" + TOP_LEVER_2036 + "B, including interest";
      }
      b.innerHTML = '<span class="tab-lbl">' + escHtml(c.n) + '</span><span class="cnt" hidden></span>';
      b.addEventListener("click", () => {
        app.curCat = c.k;
        app.query = "";
        const q = $("q");
        if (q) q.value = "";
        renderTabs({ smoothTab: true, centerTab: true });
        renderOpts();
      });
      t.appendChild(b);
    });
    btns = t.querySelectorAll("button.tab");
  }

  btns.forEach((b, idx) => {
    const c = CATS[idx];
    const isPressed = c.k === app.curCat && !app.query;
    b.setAttribute("aria-pressed", String(isPressed));
    const n = catCount(c.k);
    const cntEl = b.querySelector(".cnt");
    if (cntEl) {
      if (n > 0) {
        cntEl.textContent = String(n);
        cntEl.hidden = false;
        cntEl.style.display = "";
      } else {
        cntEl.textContent = "";
        cntEl.hidden = true;
        cntEl.style.display = "none";
      }
    }
  });

  if (catChanged || smoothTab || centerTab) {
    ensureActiveTabVisible({ smooth: smoothTab, center: centerTab || catChanged });
  }
  syncTabScroll();
  requestAnimationFrame(syncTabScroll);
}

// ---------- In-Place Patching Helpers ----------
function patchAmtEl(amtEl, o) {
  if (!amtEl) return;
  if (o.type === "wealth") {
    const on = wealthOn(app.S);
    const val = on ? Math.round(wealthCalc(app.S).tot) : 0;
    amtEl.className = "opt-amt " + (val > 0 ? "pos" : val < 0 ? "neg" : "zero");
    amtEl.textContent = val === 0 ? "$0" : fmt2036(val, true);
    return;
  }
  if (o.type === "slider") {
    const x = impact(o, app.S);
    amtEl.className = "opt-amt " + (x > 0 ? "pos" : x < 0 ? "neg" : "zero");
    amtEl.textContent = x === 0 ? "$0" : fmt2036(x, true);
    return;
  }
  const pot = potential(o, app.S);
  if (isOptionSuppressed(o, app.S) && pot !== 0) {
    amtEl.className = "opt-amt zero";
    amtEl.innerHTML = "<s>" + escHtml(fmt2036(pot, true)) + "</s>$0";
    return;
  }
  amtEl.className = "opt-amt " + (pot > 0 ? "pos" : pot < 0 ? "neg" : "zero");
  amtEl.textContent = pot === 0 ? "$0" : fmt2036(pot, true);
}

function patchMagEl(fillEl, o) {
  if (!fillEl) return;
  let pct = 0;
  let cls = "";
  if (o.type === "wealth") {
    if (wealthOn(app.S)) {
      pct = magScale(optionMagnitude(o, app.S));
      cls = "pos";
    }
  } else if (o.type === "slider") {
    const x = impact(o, app.S);
    if (x) {
      pct = magScale(Math.abs(x));
      cls = x > 0 ? "pos" : "neg";
    }
  } else {
    const pot = potential(o, app.S);
    if (!isOptionSuppressed(o, app.S) && pot) {
      pct = magScale(optionMagnitude(o, app.S));
      cls = pot > 0 ? "pos" : "neg";
    }
  }
  fillEl.className = "opt-mag-fill" + (cls ? " " + cls : "");
  fillEl.style.width = pct + "%";
}

function buildStaticTagsHTML(o, showCatTag) {
  let html = "";
  if (o.type === "wealth") html += '<span class="tag">Model</span>';
  if (o.rough) html += '<span class="tag">Rough</span>';
  if (o.g) html += '<span class="tag">Pick One</span>';
  if (showCatTag && CAT_MAP[o.c]) {
    html += '<span class="tag cat-tag">' + escHtml(CAT_MAP[o.c]) + '</span>';
  }
  return html;
}

function buildTitleHeadHTML(o, showCatTag, descOpen) {
  const inner = escHtml(o.t) + buildStaticTagsHTML(o, showCatTag) + '<span class="opt-dyn-tags"></span>';
  // Descriptions only collapse on phones; elsewhere the title is plain text, not a button that does nothing.
  if (o.d && isMobileNarrow()) {
    return '<button type="button" class="opt-head-btn" aria-expanded="' + String(descOpen) + '">' +
      '<span class="opt-title-txt">' + inner + '</span>' +
      '<span class="opt-chev" aria-hidden="true">▾</span>' +
    '</button>';
  }
  return '<div class="opt-title">' + inner + '</div>';
}

function bindMobileDescToggle(div, o) {
  const btn = div.querySelector(".opt-head-btn");
  if (!btn || !o.d) return;
  btn.addEventListener("click", () => {
    if (!isMobileNarrow()) return;
    const next = !app.openDescs.has(o.id);
    if (next) app.openDescs.add(o.id);
    else app.openDescs.delete(o.id);
    div.classList.toggle("desc-open", next);
    btn.setAttribute("aria-expanded", String(next));
  });
}

function removeSelectedCardWithFocus(removedDiv) {
  const box = $("opts");
  const cards = box ? Array.from(box.querySelectorAll(":scope > .opt")) : [];
  const idx = cards.indexOf(removedDiv);
  renderOpts();
  const nextCards = box ? Array.from(box.querySelectorAll(":scope > .opt")) : [];
  if (nextCards.length) {
    const targetCard = nextCards[Math.min(Math.max(0, idx), nextCards.length - 1)];
    const focusEl = targetCard.querySelector('input[type="checkbox"]:not([disabled]), input[type="range"]:not([disabled]), button:not([disabled])');
    if (focusEl && typeof focusEl.focus === "function") {
      try { focusEl.focus(); } catch (e) {}
    }
  } else {
    const activeTab = document.querySelector('#tabs .tab[aria-pressed="true"]') || $("tabs");
    if (activeTab && typeof activeTab.focus === "function") {
      try { activeTab.focus(); } catch (e) {}
    }
  }
}

// ---------- Patch Regular Option Card ----------
function patchOptionCard(div, o) {
  const chLocked = isLocked(o, app.curCh, app.S);
  const cf = conflictInfo(o, app.S);
  const cfBlocked = !!(cf && cf.block && !app.S[o.id]);
  const locked = chLocked || cfBlocked;
  const active = isOptionActive(o, app.S);
  const descOpen = !!(o.d && app.openDescs.has(o.id));
  const capMax = o.type === "slider" ? effSliderMax(o, app.curCh) : o.max;

  div.classList.toggle("on", active);
  div.classList.toggle("locked", locked);
  div.classList.toggle("desc-open", descOpen);

  const headBtn = div.querySelector(".opt-head-btn");
  if (headBtn) headBtn.setAttribute("aria-expanded", String(descOpen));

  const dynTags = div.querySelector(".opt-dyn-tags");
  if (dynTags) {
    let tags = "";
    if (chLocked) tags += '<span class="tag lock">Locked by Challenge</span>';
    else if (cf && cf.block) tags += '<span class="tag conflict">Conflict</span>';
    if (!chLocked && o.type === "slider" && capMax < o.max) {
      tags += '<span class="tag lock">Capped at ' + escHtml(sliderLabel(o, capMax)) + '</span>';
    }
    if (dynTags.innerHTML !== tags) dynTags.innerHTML = tags;
  }

  if (o.type === "slider") {
    const range = div.querySelector('input[type="range"]');
    const valEl = div.querySelector(".sl .val");
    const v = app.S[o.id] !== undefined ? app.S[o.id] : o.def;
    const clamped = Math.min(v, capMax);
    if (range) {
      if (range.max !== String(capMax)) range.max = String(capMax);
      if (parseFloat(range.value) !== clamped) range.value = String(clamped);
      range.disabled = chLocked;
    }
    if (valEl) valEl.textContent = sliderLabel(o, clamped);
  } else {
    const cb = div.querySelector('input[type="checkbox"]');
    if (cb) {
      const checked = !!app.S[o.id];
      if (cb.checked !== checked) cb.checked = checked;
      cb.disabled = locked;
    }
  }

  patchAmtEl(div.querySelector(".opt-amt"), o);
  patchMagEl(div.querySelector(".opt-mag-fill"), o);

  const cfEl = div.querySelector(".opt-cf");
  if (cfEl) {
    if (cf) {
      cfEl.textContent = cf.msg;
      cfEl.style.display = "";
    } else {
      cfEl.textContent = "";
      cfEl.style.display = "none";
    }
  }
}

function createOptionCard(o, showCatTag) {
  const div = document.createElement("div");
  div.className = "opt";
  div.id = "o_" + o.id;
  const descOpen = !!(o.d && app.openDescs.has(o.id));
  const capMax = o.type === "slider" ? effSliderMax(o, app.curCh) : o.max;

  let html = '<div class="opt-top">';
  if (o.type !== "slider") {
    html += '<label class="sw"><input type="checkbox" aria-label="' + escHtml(o.t) + '"><span></span></label>';
  }
  html += buildTitleHeadHTML(o, showCatTag, descOpen) +
    '<span class="opt-right"><span class="opt-amt zero">$0</span></span></div>';
  if (o.d) {
    html += '<div class="opt-desc opt-desc-body">' + escHtml(o.d) + '</div>';
  }
  html += '<div class="opt-desc opt-cf" style="display:none"></div>';
  if (o.type === "slider") {
    const v = app.S[o.id] !== undefined ? app.S[o.id] : o.def;
    const clamped = Math.min(v, capMax);
    html += '<div class="sl"><input type="range" min="' + o.min + '" max="' + capMax + '" step="' + o.step + '" value="' + clamped + '" aria-label="' + escHtml(o.t) + '"><span class="val">' + escHtml(sliderLabel(o, clamped)) + '</span></div>';
  }
  html += '<div class="opt-mag" aria-hidden="true"><div class="opt-mag-fill"></div></div>';
  div.innerHTML = html;

  bindMobileDescToggle(div, o);

  if (o.type === "slider") {
    const r = div.querySelector('input[type="range"]');
    r.addEventListener("input", () => {
      if (isLocked(o, app.curCh, app.S)) return;
      app.curPreset = null;
      renderPresets();
      app.S[o.id] = parseFloat(r.value);
      patchOpts();
      renderTabs();
      hooks.onUpdate({ deferWin: true });
    });
    r.addEventListener("change", () => {
      hooks.onCheckWin();
      if (app.curCat === "selected" && !app.query && !isOptionActive(o, app.S)) {
        removeSelectedCardWithFocus(div);
      } else {
        patchOpts();
      }
    });
  } else {
    const cb = div.querySelector('input[type="checkbox"]');
    cb.addEventListener("change", () => {
      const chLocked = isLocked(o, app.curCh, app.S);
      const cf = conflictInfo(o, app.S);
      if (chLocked || (cf && cf.block && cb.checked)) {
        cb.checked = !!app.S[o.id];
        return;
      }
      app.curPreset = null;
      renderPresets();
      if (cb.checked && o.g) {
        O.forEach(p => {
          if (p.g === o.g && p.id !== o.id) app.S[p.id] = false;
        });
      }
      app.S[o.id] = cb.checked;
      renderTabs();
      if (app.curCat === "selected" && !app.query && !isOptionActive(o, app.S)) {
        removeSelectedCardWithFocus(div);
      } else {
        patchOpts();
      }
      hooks.onUpdate({ userAction: true });
    });
  }

  patchOptionCard(div, o);
  return div;
}

// ---------- Wealth Tax Panel (Built Once, Patched In Place) ----------
function patchWealth(div, o) {
  const locked = isLocked(o, app.curCh, app.S);
  const c = wealthCalc(app.S);
  const w = c.w;
  const on = wealthOn(app.S);
  const descOpen = !!(o.d && app.openDescs.has(o.id));

  div.classList.toggle("on", on);
  div.classList.toggle("locked", locked);
  div.classList.toggle("desc-open", descOpen);

  const headBtn = div.querySelector(".opt-head-btn");
  if (headBtn) headBtn.setAttribute("aria-expanded", String(descOpen));

  const dynTags = div.querySelector(".opt-dyn-tags");
  if (dynTags) {
    const nextTag = locked ? '<span class="tag lock">Locked by Challenge</span>' : "";
    if (dynTags.innerHTML !== nextTag) dynTags.innerHTML = nextTag;
  }

  patchAmtEl(div.querySelector(".opt-amt"), o);
  patchMagEl(div.querySelector(".opt-mag-fill"), o);

  const supOpt = on
    ? O.find(p => p.type !== "wealth" && app.S[p.id] && isOptionSuppressed(p, app.S) && !(conflictInfo(p, app.S)?.block))
    : null;
  const bm = supOpt
    ? 'Note: "' + supOpt.t + '" is selected — ' + getSuppressionReason(supOpt, app.S)
    : "";
  const be = div.querySelector(".wt-bmt");
  if (be) {
    if (bm) {
      be.textContent = bm;
      be.style.display = "";
    } else {
      be.textContent = "";
      be.style.display = "none";
    }
  }

  div.querySelectorAll("[data-thr]").forEach(btn => {
    const idx = +btn.dataset.thr;
    btn.setAttribute("aria-pressed", String(idx === w.thr));
    btn.disabled = locked;
  });

  div.querySelectorAll("[data-pre]").forEach(btn => {
    btn.disabled = locked;
  });

  const offBtn = div.querySelector("[data-off]");
  if (offBtn) {
    offBtn.hidden = !on;
    offBtn.style.display = on ? "" : "none";
    offBtn.disabled = locked;
  }

  const sliderVals = {
    wt_rate: w.rate,
    wt_sur: w.sur,
    wt_av: w.av
  };
  div.querySelectorAll('input[type="range"][data-k]').forEach(r => {
    const key = r.dataset.k;
    const val = sliderVals[key];
    r.disabled = locked;
    if (parseFloat(r.value) !== val) r.value = String(val);
    const valEl = r.nextElementSibling;
    if (valEl) {
      valEl.textContent = key === "wt_sur" ? "+" + val + "%" : val + "%";
    }
  });

  const infoEl = div.querySelector(".wt-info");
  if (infoEl) {
    infoEl.innerHTML = 'Hits <b>' + escHtml(c.T.n) + '</b> households. ' +
      (on
        ? 'First year: <b>' + escHtml(fmtB(c.first)) + '</b>. Ten years: <b>' + escHtml(fmtB(c.tot)) + '</b>, after avoidance and the tax slowly shrinking the fortunes it taxes.'
        : 'Move the rate slider to switch it on.');
  }
}

function wealthPanel(o, showCatTag) {
  const div = document.createElement("div");
  div.className = "opt wt";
  div.id = "o_" + o.id;
  const descOpen = !!(o.d && app.openDescs.has(o.id));
  const c = wealthCalc(app.S);
  const w = c.w;

  const row = (key, label, min, max, step, val, fmt) =>
    '<div class="wt-row"><label for="sl_' + key + '">' + escHtml(label) + '</label>' +
    '<input id="sl_' + key + '" type="range" data-k="' + key + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + val + '" aria-label="' + escHtml(label) + '">' +
    '<span class="val">' + escHtml(fmt(val)) + '</span></div>';

  let h = '<div class="opt-top">' +
    buildTitleHeadHTML(o, showCatTag, descOpen) +
    '<span class="opt-right"><span class="opt-amt zero">$0</span></span></div>';
  if (o.d) h += '<div class="opt-desc opt-desc-body">' + escHtml(o.d) + '</div>';
  h += '<div class="opt-desc wt-bmt" style="display:none"></div>';
  h += '<div class="wt-lbl">Applies to Net Worth Above</div><div class="seg-btns">' +
    WT_THR.map((T, i) => '<button type="button" data-thr="' + i + '" aria-pressed="' + (i === w.thr) + '">' + escHtml(T.l) + '</button>').join("") +
    '</div>';
  h += row("wt_rate", "Yearly Rate", 0, 8, 0.5, w.rate, v => v + "%");
  h += row("wt_sur", "Extra on Wealth Above $1B", 0, 5, 0.5, w.sur, v => "+" + v + "%");
  h += row("wt_av", "Share Lost to Avoidance", 10, 40, 5, w.av, v => v + "%");
  h += '<div class="wt-info"></div>';
  h += '<div class="wt-lbl">Try a Real Proposal</div><div class="seg-btns">' +
    WT_PRESETS.map((p, i) => '<button type="button" data-pre="' + i + '" title="' + escHtml(p.d) + '">' + escHtml(p.n) + '</button>').join("") +
    '<button type="button" data-off="1" hidden style="display:none">Turn Off</button>' +
    '</div>';
  h += '<div class="wt-cmp"><b>What the experts say about Sanders\' 5% billionaire tax (10 years):</b> $4.4T from Saez and Zucman, who wrote it for him (10% avoidance) · $3.3T from Tax Foundation (about a third escapes) · $2.3T from AEI\'s Kyle Pomerleau. For Warren\'s 2021 plan, Saez and Zucman estimated $3.0T over 2023–32, before billionaire wealth roughly doubled.</div>';
  h += '<div class="wt-cmp">Two cautions: a federal wealth tax has never been tested in court and could clash with the Constitution\'s rule on "direct taxes," and most European countries that tried one have since dropped it.</div>';
  h += '<div class="opt-mag" aria-hidden="true"><div class="opt-mag-fill"></div></div>';
  div.innerHTML = h;

  bindMobileDescToggle(div, o);

  function onWealthDiscreteChange(checkSelectedRemoval = false) {
    renderPresets();
    renderTabs();
    if (checkSelectedRemoval && app.curCat === "selected" && !app.query && !wealthOn(app.S)) {
      removeSelectedCardWithFocus(div);
    } else {
      patchOpts();
    }
    hooks.onUpdate({ userAction: true });
  }

  div.querySelectorAll("[data-thr]").forEach(btn => {
    btn.addEventListener("click", () => {
      if (isLocked(o, app.curCh, app.S)) return;
      app.curPreset = null;
      app.S.wt_thr = +btn.dataset.thr;
      onWealthDiscreteChange(false);
    });
  });

  div.querySelectorAll("[data-pre]").forEach(btn => {
    btn.addEventListener("click", () => {
      if (isLocked(o, app.curCh, app.S)) return;
      app.curPreset = null;
      const p = WT_PRESETS[+btn.dataset.pre];
      app.S.wt_thr = p.thr;
      app.S.wt_rate = p.rate;
      app.S.wt_sur = p.sur;
      app.S.wt_av = p.av;
      onWealthDiscreteChange(false);
    });
  });

  const offBtn = div.querySelector("[data-off]");
  if (offBtn) {
    offBtn.addEventListener("click", () => {
      if (isLocked(o, app.curCh, app.S)) return;
      app.curPreset = null;
      app.S.wt_rate = 0;
      app.S.wt_sur = 0;
      onWealthDiscreteChange(true);
    });
  }

  div.querySelectorAll('input[type="range"][data-k]').forEach(r => {
    r.addEventListener("input", () => {
      if (isLocked(o, app.curCh, app.S)) return;
      app.curPreset = null;
      renderPresets();
      app.S[r.dataset.k] = parseFloat(r.value);
      patchOpts();
      renderTabs();
      hooks.onUpdate({ deferWin: true });
    });
    r.addEventListener("change", () => {
      hooks.onCheckWin();
      if (app.curCat === "selected" && !app.query && !wealthOn(app.S)) {
        removeSelectedCardWithFocus(div);
      } else {
        patchOpts();
      }
    });
  });

  patchWealth(div, o);
  return div;
}

// ---------- Public Patch & Render ----------
export function patchOpts() {
  const box = $("opts");
  if (!box) return;
  box.querySelectorAll(":scope > .opt").forEach(div => {
    const id = div.id.slice(2);
    const o = BY[id];
    if (!o) return;
    if (o.type === "wealth") patchWealth(div, o);
    else patchOptionCard(div, o);
  });
}

export function renderOpts() {
  const box = $("opts");
  if (!box) return;
  box.innerHTML = "";

  let list;
  const showCatTag = !!app.query || app.curCat === "top";

  if (app.query) {
    list = O.filter(o => (o.t + " " + o.d).toLowerCase().includes(app.query));
    if (app.sortByImpact) {
      list = [...list].sort((a, b) => optionMagnitude(b, app.S) - optionMagnitude(a, app.S));
    }
  } else if (app.curCat === "selected") {
    list = O.filter(o => isOptionActive(o, app.S))
      .sort((a, b) => Math.abs(impact(b, app.S)) - Math.abs(impact(a, app.S)));
    if (!list.length) {
      box.innerHTML =
        '<div class="empty-sel">' +
          '<p><b>Your budget plan starts at CBO baseline.</b> Explore the most impactful levers, pick any category above, or open <b>Load a Preset Plan</b> to remix a starting point.</p>' +
          '<button type="button" class="btn pri" id="emptyTopLevers">Browse Top Levers →</button>' +
        '</div>';
      const emptyBtn = $("emptyTopLevers");
      if (emptyBtn) {
        emptyBtn.addEventListener("click", () => {
          app.curCat = "top";
          app.query = "";
          const q = $("q");
          if (q) q.value = "";
          renderTabs({ smoothTab: true, centerTab: true });
          renderOpts();
          ensureActiveTabVisible({ smooth: true, center: true });
        });
      }
      return;
    }
  } else if (app.curCat === "top") {
    list = O.filter(o => isTopLever(o, app.S))
      .sort((a, b) => topLeverPotential(b, app.S) - topLeverPotential(a, app.S));
  } else {
    list = O.filter(o => o.c === app.curCat);
    if (app.sortByImpact) {
      list = [...list].sort((a, b) => optionMagnitude(b, app.S) - optionMagnitude(a, app.S));
    }
  }

  if (!list.length) {
    box.innerHTML = '<div class="noscript">No options match that search.</div>';
    return;
  }

  const frag = document.createDocumentFragment();
  list.forEach(o => {
    if (o.type === "wealth") frag.appendChild(wealthPanel(o, showCatTag));
    else frag.appendChild(createOptionCard(o, showCatTag));
  });
  box.appendChild(frag);
}
