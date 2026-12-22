// Shared reactive application state, DOM helpers, cancelable tweens, URL sync, and Undo snapshots.
import {
  BY, O, PRESETS, CHALLENGES,
  parsePlanParam, serializePlanParam, enforceChallenge,
  isOptionActive, totalActive, wealthOn
} from "./budget-model.js";

export const $ = id => document.getElementById(id);

export const app = {
  S: {},
  curCh: null,
  curPreset: null,
  chClearedMsg: "",
  curCat: "selected",
  query: "",
  sortByImpact: false,
  openDescs: new Set(),
  activeRailTab: "overview",
  compareMode: "none",
  pinnedSnapshot: null,
  lastRun: null,
  prevBalanced: false,
  prevChWin: false,
  prevDefeat: false,
  undoSnap: null
};

export function replaceStateObject(target, next = {}) {
  for (const k in target) delete target[k];
  Object.assign(target, next);
}

export function clearPlanState() {
  replaceStateObject(app.S, {});
  app.openDescs.clear();
  app.curCh = null;
  app.curPreset = null;
  app.chClearedMsg = "";
  app.prevBalanced = false;
  app.prevChWin = false;
  app.prevDefeat = false;
}

export function totalActiveCount(S = app.S) {
  return totalActive(S);
}

export { totalActive, isOptionActive };

export function matchesPreset(p, S = app.S) {
  if (!p || !p.set) return false;
  const keys = Object.keys(p.set);
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    if (S[k] !== p.set[k]) return false;
  }
  for (const k in S) {
    if (!S[k] && !k.startsWith("wt_")) continue;
    if (BY[k] && BY[k].type === "slider" && S[k] === BY[k].def) continue;
    if (k.startsWith("wt_") && !wealthOn(S)) continue;
    if (!(k in p.set) || S[k] !== p.set[k]) return false;
  }
  return true;
}

export function isMobileView() {
  if (!window.matchMedia) return false;
  return window.matchMedia("(max-width: 600px)").matches || window.matchMedia("(pointer: coarse)").matches;
}

export function isMobileNarrow() {
  return !!(window.matchMedia && window.matchMedia("(max-width: 600px)").matches);
}

export function getCardActionLabel() {
  return isMobileView() ? "Save Card" : "Download Card";
}

export function syncCardActionLabels() {
  const lbl = getCardActionLabel();
  const dl = $("dlCard");
  if (dl) dl.textContent = lbl;
  const wc = $("winCardBtn");
  if (wc) wc.textContent = lbl;
}

// ---------- Cancelable Tween ----------
const tweenCur = {};
const rafIds = {};

export function tween(el, to, fmt) {
  if (!el) return;
  const key = el.id || "__el";
  if (rafIds[key]) {
    cancelAnimationFrame(rafIds[key]);
    delete rafIds[key];
  }
  const reduced = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const from = tweenCur[key] !== undefined ? tweenCur[key] : to;
  if (reduced || Math.abs(to - from) < 1e-6) {
    tweenCur[key] = to;
    el.textContent = fmt(to);
    return;
  }
  const t0 = performance.now();
  const dur = 450;
  function step(t) {
    const p = Math.min(1, (t - t0) / dur);
    const e = 1 - Math.pow(1 - p, 3);
    const cur = from + (to - from) * e;
    tweenCur[key] = cur;
    el.textContent = fmt(cur);
    if (p < 1) {
      rafIds[key] = requestAnimationFrame(step);
    } else {
      tweenCur[key] = to;
      delete rafIds[key];
    }
  }
  rafIds[key] = requestAnimationFrame(step);
}

// ---------- Debounced URL Sync ----------
const OWN_PLAN_KEY = "btb_own_plan";
let hashTimer = null;

function writeHashNow() {
  const serialized = serializePlanParam(app.S, app.curCh);
  try {
    const basePath = (location.protocol !== "file:" && location.pathname.endsWith("/index.html"))
      ? (location.pathname.slice(0, -10) || "/")
      : location.pathname;
    const url = serialized ? basePath + "?p=" + serialized : basePath;
    history.replaceState(null, "", url);
  } catch (e) {}
  try {
    sessionStorage.setItem(OWN_PLAN_KEY, serialized);
  } catch (e) {}
}

// True when the plan just loaded from the URL is the one this tab last saved (i.e. a refresh).
export function isOwnPlan() {
  try {
    return sessionStorage.getItem(OWN_PLAN_KEY) === serializePlanParam(app.S, app.curCh);
  } catch (e) {
    return false;
  }
}

export function saveHash() {
  clearTimeout(hashTimer);
  hashTimer = setTimeout(() => {
    hashTimer = null;
    writeHashNow();
  }, 250);
}

export function flushHash() {
  if (hashTimer !== null) {
    clearTimeout(hashTimer);
    hashTimer = null;
  }
  writeHashNow();
}

export function loadHash() {
  const qp = new URLSearchParams(location.search).get("p");
  let raw = qp;
  if (raw === null && location.hash) {
    try {
      raw = decodeURIComponent(location.hash.slice(1));
    } catch (e) {
      raw = location.hash.slice(1);
    }
  }
  if (!raw) return false;
  const parsed = parsePlanParam(raw);
  replaceStateObject(app.S, parsed.S || {});
  app.curCh = parsed.curCh && CHALLENGES.some(c => c.id === parsed.curCh) ? parsed.curCh : null;
  if (app.curCh) {
    const enf = enforceChallenge(app.S, app.curCh);
    app.chClearedMsg = parsed.chClearedMsg || (enf ? enf.msg : "");
  } else {
    app.chClearedMsg = "";
  }
  // Sync preset highlight if URL matches a preset cleanly
  const matched = !app.curCh ? PRESETS.find(p => matchesPreset(p, app.S)) : null;
  app.curPreset = matched ? matched.id : null;
  return !!parsed.loaded;
}

// ---------- Dynamic Sticky Board Offset ----------
export function initBoardObserver() {
  const board = $("board");
  if (!board) return;
  const sync = () => {
    const h = Math.ceil(board.getBoundingClientRect().height);
    if (h > 0) {
      document.documentElement.style.setProperty("--board-h", h + "px");
    }
  };
  sync();
  if (typeof ResizeObserver === "function") {
    const ro = new ResizeObserver(sync);
    ro.observe(board);
  }
  window.addEventListener("resize", sync, { passive: true });
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(sync).catch(() => {});
  }
}

// ---------- Undo Snapshot Helpers ----------
export function captureUndo(label = "") {
  app.undoSnap = {
    label,
    S: { ...app.S },
    curCh: app.curCh,
    curPreset: app.curPreset,
    curCat: app.curCat,
    chClearedMsg: app.chClearedMsg
  };
  return app.undoSnap;
}

export function restoreUndo() {
  if (!app.undoSnap) return null;
  const snap = app.undoSnap;
  app.undoSnap = null;
  replaceStateObject(app.S, snap.S);
  app.curCh = snap.curCh;
  app.curPreset = snap.curPreset;
  app.curCat = snap.curCat;
  app.chClearedMsg = snap.chClearedMsg || "";
  app.query = "";
  const q = $("q");
  if (q) q.value = "";
  return snap;
}
