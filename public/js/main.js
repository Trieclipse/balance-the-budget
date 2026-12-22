// Application entry point: theme, sticky board observer, scoreboard updates, drawers, and UI wiring.
import {
  GDP, BASE_DEF_36, BASE_DEBT_PCT, TARGET_YEAR,
  fmtB, savingsLabel, interestSublabel, activeCh, compute, isDebtStable, gapClosedPct
} from "./budget-model.js";
import {
  app, $, tween, saveHash, loadHash, initBoardObserver,
  totalActiveCount, syncCardActionLabels, clearPlanState,
  captureUndo, restoreUndo, isOwnPlan
} from "./state.js";
import {
  initMenu, setDrawer, renderPresets, renderChallenges,
  updateChallengeStatus, leaveChallenge, renderTabs, syncTabScroll, renderOpts
} from "./ui-menu.js";
import {
  legend, stacks, renderAllCharts, renderTradeoffs, renderMixAndBadges,
  initCompareControls, initRailTabs
} from "./charts.js";
import {
  initModals, showToast, closeWinModal, closeCardModal,
  syncWinBaseline, checkWinState
} from "./modals.js";
import {
  sharePlan, downloadPlanCard, initCardShareButton
} from "./share-card.js";

let winSettleTimer = null;

// ---------- Theme Toggle ----------
function initTheme() {
  const themeBtn = $("themeBtn");
  if (!themeBtn) return;

  function applyTheme(t) {
    if (t === "dark" || t === "light") {
      document.documentElement.setAttribute("data-theme", t);
    } else {
      document.documentElement.removeAttribute("data-theme");
    }
    const isDark = t === "dark" ||
      (!t && window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
    themeBtn.textContent = isDark ? "Light Mode" : "Dark Mode";
  }

  try {
    applyTheme(localStorage.getItem("btb_theme"));
  } catch (e) {
    applyTheme(null);
  }

  themeBtn.addEventListener("click", () => {
    const cur = document.documentElement.getAttribute("data-theme");
    const isDark = cur === "dark" ||
      (!cur && window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
    const next = isDark ? "light" : "dark";
    try {
      localStorage.setItem("btb_theme", next);
    } catch (e) {}
    applyTheme(next);
  });
}

// ---------- Scoreboard & Full Sync ----------
const modalActionHooks = {
  onShare: btn => sharePlan(btn),
  onCard: () => downloadPlanCard(),
  onUnlock: leaveChallenge
};

function settleWinCheck() {
  clearTimeout(winSettleTimer);
  winSettleTimer = null;
  if (app.lastRun) checkWinState(app.lastRun, modalActionHooks);
}

function update(opts = {}) {
  const { userAction = false, deferWin = false } = opts;
  const r = compute(app.S);
  stacks(r);

  const lastIdx = GDP.length - 1;
  const d36 = r.def[lastIdx];
  const g36 = GDP[lastIdx];
  const debtPct = r.debtPct !== undefined ? r.debtPct : (r.debt[lastIdx] / g36) * 100;
  const basePct = r.basePct !== undefined ? r.basePct : (r.base[lastIdx] / g36) * 100;
  const baseDefTxt = fmtB(BASE_DEF_36);
  const baseDebtRound = Math.round(basePct || BASE_DEBT_PCT);
  const totNet = r.tot + r.totInt;

  const cDef = $("cDef");
  const cDefD = $("cDefD");
  tween(cDef, d36, v => (v < 0 ? "+" + fmtB(-v) : fmtB(v)));
  if (cDef) cDef.style.color = d36 <= 0 ? "var(--green)" : "var(--red)";
  if (cDefD) {
    cDefD.innerHTML = d36 <= 0
      ? '<span class="hide-xs">surplus · baseline ' + baseDefTxt + '</span><span class="show-xs">surplus</span>'
      : '<span class="hide-xs">' + ((d36 / g36) * 100).toFixed(1) + '% of GDP · baseline ' + baseDefTxt + '</span><span class="show-xs">base ' + baseDefTxt + '</span>';
  }

  const cDebt = $("cDebt");
  const cDebtD = $("cDebtD");
  tween(cDebt, debtPct, v => Math.round(v) + "%");
  if (cDebt) {
    cDebt.style.color = isDebtStable(debtPct) ? "var(--green)" : (debtPct < basePct - 0.5 ? "var(--gold-ink)" : "var(--ink)");
  }
  if (cDebtD) {
    cDebtD.innerHTML = '<span class="hide-xs">baseline ' + baseDebtRound + '% · today ~100%</span><span class="show-xs">base ' + baseDebtRound + '%</span>';
  }

  const cSavLbl = $("cSavLbl");
  const cSav = $("cSav");
  const cSavD = $("cSavD");
  if (cSavLbl) cSavLbl.textContent = savingsLabel(totNet);
  tween(cSav, totNet, v => fmtB(Math.abs(v)));
  if (cSav) {
    cSav.style.color = totNet > 0.5 ? "var(--green)" : (totNet < -0.5 ? "var(--red)" : "var(--ink)");
  }
  if (cSavD) {
    cSavD.innerHTML = '<span class="hide-xs">' + interestSublabel(r.totInt, false) + '</span><span class="show-xs">' + interestSublabel(r.totInt, true) + '</span>';
  }

  const closed = Math.max(0, ((BASE_DEF_36 - d36) / BASE_DEF_36) * 100);
  const meter = $("meter");
  const meterLbl = $("meterLbl");
  if (meter) meter.style.width = Math.min(100, closed) + "%";
  if (meterLbl) {
    meterLbl.textContent = d36 <= 0
      ? "Balanced! Surplus in " + TARGET_YEAR
      : gapClosedPct(d36) + "% of the " + TARGET_YEAR + " gap closed";
  }

  renderAllCharts(r);
  const { tr, verdict } = renderTradeoffs(r);
  const ch = activeCh(app.curCh);
  const chResult = updateChallengeStatus(r, d36, debtPct);
  const { B, tot, cost } = renderMixAndBadges(r, d36, g36, debtPct);

  app.lastRun = { r, d36, debtPct, basePct, closed, tr, verdict, B, tot, cost, ch, chResult, totNet };
  saveHash();

  clearTimeout(winSettleTimer);
  winSettleTimer = null;
  if (userAction) {
    checkWinState(app.lastRun, modalActionHooks);
  } else if (deferWin) {
    winSettleTimer = setTimeout(settleWinCheck, 450);
  } else {
    syncWinBaseline(app.lastRun);
  }
}

// ---------- Undo & Reset ----------
function applyUndo() {
  const snap = restoreUndo();
  if (!snap) return;
  renderPresets();
  renderChallenges();
  renderTabs({ smoothTab: true, centerTab: true });
  renderOpts();
  update({ userAction: false });
}

function doReset() {
  const hadState = totalActiveCount(app.S) > 0 || !!app.curCh;
  if (hadState) captureUndo("Plan reset to baseline.");
  clearPlanState();
  closeWinModal();
  closeCardModal();
  const sharedBar = $("sharedBar");
  if (sharedBar) sharedBar.classList.remove("show");
  renderPresets();
  renderChallenges();
  renderTabs();
  renderOpts();
  update({ userAction: false });
  if (hadState) showToast("Plan reset to baseline.", applyUndo);
}

// ---------- Collapsible Drawers & Mobile Summary Jump ----------
function setMathOpen(open) {
  const wrap = $("mathWrap");
  const btn = $("mathToggle");
  if (!wrap || !btn) return;
  wrap.classList.toggle("collapsed", !open);
  btn.setAttribute("aria-expanded", String(open));
}

function jumpToSummary() {
  const summary = $("summarySection");
  if (!summary) return;
  const board = $("board");
  const boardH = board ? Math.ceil(board.getBoundingClientRect().height) : 0;
  const targetY = Math.max(0, summary.getBoundingClientRect().top + window.scrollY - boardH - 10);
  window.scrollTo({ top: targetY, behavior: "smooth" });
}

// ---------- Wire Everything ----------
function wireEvents() {
  const qEl = $("q");
  if (qEl) {
    qEl.addEventListener("input", e => {
      app.query = e.target.value.trim().toLowerCase();
      renderTabs();
      renderOpts();
    });
  }

  const resetBtn = $("reset");
  if (resetBtn) resetBtn.addEventListener("click", doReset);

  const sharedReset = $("sharedReset");
  if (sharedReset) sharedReset.addEventListener("click", doReset);

  const sharedClose = $("sharedClose");
  if (sharedClose) {
    sharedClose.addEventListener("click", () => {
      const sb = $("sharedBar");
      if (sb) sb.classList.remove("show");
    });
  }

  const shareBtn = $("share");
  if (shareBtn) shareBtn.addEventListener("click", () => sharePlan(shareBtn));

  const dlCardBtn = $("dlCard");
  if (dlCardBtn) dlCardBtn.addEventListener("click", () => downloadPlanCard());

  const sortBtn = $("sortImpact");
  if (sortBtn) {
    sortBtn.addEventListener("click", () => {
      app.sortByImpact = !app.sortByImpact;
      sortBtn.setAttribute("aria-pressed", String(app.sortByImpact));
      renderOpts();
    });
  }

  const presetToggle = $("presetToggle");
  if (presetToggle) {
    presetToggle.addEventListener("click", () => {
      const d = $("presetDrawer");
      if (d) setDrawer("presetDrawer", "presetToggle", d.classList.contains("collapsed"));
    });
  }

  const chToggle = $("chToggle");
  if (chToggle) {
    chToggle.addEventListener("click", () => {
      const d = $("chDrawer");
      if (d) setDrawer("chDrawer", "chToggle", d.classList.contains("collapsed"));
    });
  }

  const mathToggle = $("mathToggle");
  if (mathToggle) {
    mathToggle.addEventListener("click", () => {
      const w = $("mathWrap");
      if (w) setMathOpen(w.classList.contains("collapsed"));
    });
  }

  const jumpBtn = $("jumpSummary");
  if (jumpBtn) jumpBtn.addEventListener("click", jumpToSummary);

  const tabsEl = $("tabs");
  if (tabsEl) tabsEl.addEventListener("scroll", syncTabScroll, { passive: true });

  const tabsPrev = $("tabsPrev");
  if (tabsPrev && tabsEl) {
    tabsPrev.addEventListener("click", () => tabsEl.scrollBy({ left: -180, behavior: "smooth" }));
  }

  const tabsNext = $("tabsNext");
  if (tabsNext && tabsEl) {
    tabsNext.addEventListener("click", () => tabsEl.scrollBy({ left: 180, behavior: "smooth" }));
  }

  window.addEventListener("resize", () => {
    syncTabScroll();
    syncCardActionLabels();
  }, { passive: true });
}

// ---------- Boot ----------
function boot() {
  initTheme();
  initBoardObserver();
  initModals(modalActionHooks);
  initCardShareButton();
  initMenu({
    onUpdate: opts => update(opts),
    onCheckWin: settleWinCheck,
    onToast: msg => showToast(msg, applyUndo)
  });
  initCompareControls();
  initRailTabs();
  wireEvents();

  // All drawers start collapsed on BOTH desktop and mobile
  setDrawer("presetDrawer", "presetToggle", false);
  setDrawer("chDrawer", "chToggle", false);
  setMathOpen(false);

  const wasShared = loadHash();
  // Your own plan also lives in the URL, so a refresh shouldn't announce it as someone else's.
  if (wasShared && !isOwnPlan()) {
    const sb = $("sharedBar");
    if (sb) sb.classList.add("show");
  }
  app.curCat = "selected";

  syncCardActionLabels();
  legend();
  renderPresets();
  renderChallenges();
  renderTabs();
  renderOpts();
  update({ userAction: false });

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(syncTabScroll).catch(() => {});
  }
}

boot();
