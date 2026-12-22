// Charts, interactive SVG tooltips, ghost comparison overlays, Trade-Offs, Analyst Verdict, Mix & Badges, and Tabbed Right Rail.
import {
  BASE_YEAR, TARGET_YEAR, YEARS, BASE_DEF, DEBT0, GDP0, GDP,
  REV_META, SPE_META, PRESETS, WHO_GROUPS,
  fmtB, compute, computeTradeoffs, analystVerdict, netImpacts, isDebtStable, FY26_ACTUALS
} from "./budget-model.js";
import { app, $, flushHash } from "./state.js";

const NS = "http://www.w3.org/2000/svg";
const presetRunCache = new Map();
const activeTipCleanups = new Set();
let docDismissWired = false;

function el(tag, attrs, txt) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (txt !== undefined) e.textContent = txt;
  return e;
}

function wireDocTipDismiss() {
  if (docDismissWired) return;
  docDismissWired = true;
  document.addEventListener("pointerdown", e => {
    if (e.target && typeof e.target.closest === "function" && e.target.closest(".chart-box")) return;
    hideAllChartTips();
  });
}

export function hideAllChartTips() {
  activeTipCleanups.forEach(fn => {
    try { fn(); } catch (e) {}
  });
}

function showChartTip(boxEl, tipEl, svgX, svgY, W0, H, text) {
  if (!boxEl || !tipEl) return;
  tipEl.textContent = text;
  tipEl.style.left = "0px";
  tipEl.style.top = "0px";
  tipEl.style.transform = "none";
  tipEl.hidden = false;

  const boxW = boxEl.clientWidth || W0;
  const boxH = boxEl.clientHeight || H;
  const pxX = (svgX / W0) * boxW;
  const pxY = (svgY / H) * boxH;
  const pad = 6;

  const tipW = tipEl.offsetWidth || 180;
  const tipH = tipEl.offsetHeight || 36;

  const maxLeft = Math.max(pad, boxW - tipW - pad);
  const left = Math.max(pad, Math.min(maxLeft, pxX - tipW / 2));

  const aboveTop = pxY - tipH - 10;
  const belowTop = pxY + 12;
  const maxTop = Math.max(pad, boxH - tipH - pad);
  const rawTop = aboveTop >= pad ? aboveTop : belowTop;
  const top = Math.max(pad, Math.min(maxTop, rawTop));

  tipEl.style.left = Math.round(left) + "px";
  tipEl.style.top = Math.round(top) + "px";
}

function shortPresetLabel(p) {
  const map = {
    bargain: "Grand Bargain",
    repeal25: "Repeal 2025",
    cuts: "Cuts Only",
    prog: "Progressive",
    pop: "Populist"
  };
  return map[p.id] || p.n;
}

// ---------- Stacked 2036 Budget Bars ----------
export function legend() {
  const mk = meta => Object.values(meta).map(m => '<span><i style="background:' + m[1] + '"></i>' + m[0] + '</span>').join("");
  const lr = $("legendRev");
  const ls = $("legendSpe");
  if (lr) lr.innerHTML = mk(REV_META);
  if (ls) ls.innerHTML = mk(SPE_META);
}

export function stacks(r) {
  const rt = Object.values(r.rev36).reduce((a, b) => a + Math.max(0, b), 0);
  const st = Object.values(r.spe36).reduce((a, b) => a + Math.max(0, b), 0);
  const mx = Math.max(rt, st, 1);

  function fill(id, obj, meta) {
    const box = $(id);
    if (!box) return;
    box.innerHTML = "";
    Object.keys(obj).forEach(k => {
      const v = Math.max(0, obj[k]);
      if (!v) return;
      const s = document.createElement("div");
      s.className = "seg";
      s.style.width = (v / mx * 100) + "%";
      s.style.background = meta[k][1];
      s.title = meta[k][0] + ": " + fmtB(v);
      box.appendChild(s);
    });
    if (id === "stRev" && st > rt) {
      const g = document.createElement("div");
      g.className = "seg";
      g.style.width = ((st - rt) / mx * 100) + "%";
      g.style.background = "repeating-linear-gradient(45deg,var(--red),var(--red) 4px,transparent 4px,transparent 8px)";
      g.style.opacity = ".55";
      g.title = "Gap: " + fmtB(st - rt);
      box.appendChild(g);
    }
  }

  fill("stRev", r.rev36, REV_META);
  fill("stSpe", r.spe36, SPE_META);
  const revT = $("stRevT");
  const speT = $("stSpeT");
  const gapEl = $("gapTxt");
  if (revT) revT.textContent = fmtB(rt);
  if (speT) speT.textContent = fmtB(st);
  const g = st - rt;
  if (gapEl) {
    gapEl.innerHTML = g > 0
      ? 'Gap in ' + TARGET_YEAR + ': <b style="color:var(--red)">' + fmtB(g) + '</b>'
      : 'Surplus in ' + TARGET_YEAR + ': <b style="color:var(--green)">' + fmtB(-g) + '</b>';
  }
  return { rt, st };
}

// ---------- Endpoint Label Collision Solver ----------
function resolveLabelY(items, yMin, yMax, minGap) {
  const sorted = items.map(it => ({
    ...it,
    y: Math.max(yMin, Math.min(yMax, it.rawY))
  })).sort((a, b) => a.y - b.y);

  for (let pass = 0; pass < 4; pass++) {
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i].y - sorted[i - 1].y < minGap) {
        const mid = (sorted[i].y + sorted[i - 1].y) / 2;
        sorted[i - 1].y = mid - minGap / 2;
        sorted[i].y = mid + minGap / 2;
      }
    }
    if (sorted.length && sorted[0].y < yMin) {
      const shift = yMin - sorted[0].y;
      sorted.forEach(s => { s.y += shift; });
    }
    if (sorted.length && sorted[sorted.length - 1].y > yMax) {
      const shift = sorted[sorted.length - 1].y - yMax;
      sorted.forEach(s => { s.y -= shift; });
    }
    for (let i = sorted.length - 2; i >= 0; i--) {
      if (sorted[i + 1].y - sorted[i].y < minGap) {
        sorted[i].y = sorted[i + 1].y - minGap;
      }
    }
    sorted.forEach(s => {
      s.y = Math.max(yMin, Math.min(yMax, s.y));
    });
  }
  return sorted;
}

// ---------- Debt / GDP Trajectory Chart ----------
export function renderDebtChart(svgEl, tipEl, r, { compact = false, compareRun = null } = {}) {
  if (!svgEl || !r) return;
  wireDocTipDismiss();
  svgEl.innerHTML = "";

  const boxEl = svgEl.closest(".chart-box");
  const W0 = 600;
  const H = compact ? 185 : 245;
  const L = 42, R = 14, T = compact ? 14 : 16, B = compact ? 24 : 28;
  const yrs = [BASE_YEAR].concat(YEARS);
  const gdp = [GDP0].concat(GDP);
  const mine = [DEBT0].concat(r.debt).map((d, i) => (d / gdp[i]) * 100);
  const base = [DEBT0].concat(r.base).map((d, i) => (d / gdp[i]) * 100);

  let cmpArr = null;
  let cmpLabel = "";
  if (compareRun) {
    if (Array.isArray(compareRun.debtPctArr) && compareRun.debtPctArr.length === yrs.length) {
      cmpArr = compareRun.debtPctArr;
    } else if (compareRun.r && Array.isArray(compareRun.r.debt)) {
      cmpArr = [DEBT0].concat(compareRun.r.debt).map((d, i) => (d / gdp[i]) * 100);
    }
    cmpLabel = compareRun.label || "Compare";
  }

  const allVals = cmpArr ? mine.concat(base, cmpArr) : mine.concat(base);
  let lo = Math.min(...allVals);
  let hi = Math.max(...allVals);
  lo = Math.floor((lo - 5) / 10) * 10;
  hi = Math.ceil((hi + 5) / 10) * 10;
  if (hi - lo < 20) hi = lo + 20;

  const span = yrs.length - 1;
  const x = i => L + i * (W0 - L - R) / span;
  const y = v => T + (hi - v) * (H - T - B) / (hi - lo);

  const step = (compact && hi - lo > 60) || (hi - lo > 90) ? 20 : 10;
  const firstTick = Math.ceil(lo / step) * step;
  for (let v = firstTick; v <= hi; v += step) {
    svgEl.appendChild(el("line", { x1: L, x2: W0 - R, y1: y(v), y2: y(v), stroke: "var(--line)", "stroke-width": 1 }));
    svgEl.appendChild(el("text", { x: L - 6, y: y(v) + 4, "text-anchor": "end", "font-size": 11, fill: "var(--muted)" }, v + "%"));
  }

  yrs.forEach((yr, i) => {
    if (i % 2 === 0) {
      svgEl.appendChild(el("text", { x: x(i), y: H - (compact ? 6 : 8), "text-anchor": "middle", "font-size": 11, fill: "var(--muted)" }, yr));
    }
  });

  if (lo <= 100 && hi >= 100) {
    svgEl.appendChild(el("line", { x1: L, x2: W0 - R, y1: y(100), y2: y(100), stroke: "var(--muted)", "stroke-width": 1.2, "stroke-dasharray": "3 3", opacity: 0.7 }));
    const refY = y(100) + 13 > H - B - 4 ? y(100) - 5 : y(100) + 13;
    svgEl.appendChild(el("text", { x: L + 6, y: refY, "text-anchor": "start", "font-size": 10.5, "font-weight": 600, fill: "var(--muted)" }, "Today: 100% (~$32T)"));
  }

  const pathOf = a => a.map((v, i) => (i ? "L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1)).join(" ");
  const area = pathOf(mine) + " L" + x(span).toFixed(1) + " " + y(lo).toFixed(1) + " L" + x(0).toFixed(1) + " " + y(lo).toFixed(1) + " Z";
  svgEl.appendChild(el("path", { d: area, fill: "var(--blue)", opacity: 0.10 }));
  svgEl.appendChild(el("path", { d: pathOf(base), fill: "none", stroke: "var(--red)", "stroke-width": 2, "stroke-dasharray": "6 5" }));

  if (cmpArr) {
    svgEl.appendChild(el("path", { d: pathOf(cmpArr), fill: "none", stroke: "var(--gold)", "stroke-width": 2.2, "stroke-dasharray": "4 4", opacity: 0.92 }));
    svgEl.appendChild(el("circle", { cx: x(span), cy: y(cmpArr[span]), r: 3.5, fill: "var(--gold)" }));
  }

  svgEl.appendChild(el("path", { d: pathOf(mine), fill: "none", stroke: "var(--blue)", "stroke-width": compact ? 2.6 : 3, "stroke-linejoin": "round" }));
  svgEl.appendChild(el("circle", { cx: x(span), cy: y(mine[span]), r: compact ? 4.2 : 5, fill: "var(--blue)" }));

  // Collision-aware endpoint labels
  const yMin = T + 11;
  const yMax = H - B - 6;
  const minGap = compact ? 14 : 16;
  const labelSpecs = [
    {
      rawY: y(mine[span]) - 9,
      text: "You: " + Math.round(mine[span]) + "%",
      color: "var(--blue)",
      size: compact ? 12 : 13,
      weight: 800
    },
    {
      rawY: y(base[span]) + (base[span] >= mine[span] ? -9 : 15),
      text: "Baseline: " + Math.round(base[span]) + "%",
      color: "var(--red)",
      size: compact ? 11 : 12,
      weight: 600
    }
  ];
  if (cmpArr) {
    labelSpecs.push({
      rawY: y(cmpArr[span]) - 9,
      text: cmpLabel + ": " + Math.round(cmpArr[span]) + "%",
      color: "var(--gold)",
      size: compact ? 11 : 11.5,
      weight: 700
    });
  }

  resolveLabelY(labelSpecs, yMin, yMax, minGap).forEach(lbl => {
    svgEl.appendChild(el("text", {
      x: x(span) - 8,
      y: lbl.y.toFixed(1),
      "text-anchor": "end",
      "font-size": lbl.size,
      "font-weight": lbl.weight,
      fill: lbl.color,
      style: "paint-order:stroke;stroke:var(--card);stroke-width:3px;stroke-linejoin:round"
    }, lbl.text));
  });

  // Hover guide line & highlight dots
  const guideLine = el("line", {
    x1: L, x2: L, y1: T, y2: H - B,
    stroke: "var(--muted)", "stroke-width": 1, "stroke-dasharray": "3 3",
    opacity: 0.55, style: "display:none;pointer-events:none"
  });
  const hoverDot = el("circle", {
    cx: L, cy: T, r: 5,
    fill: "var(--blue)", stroke: "var(--card)", "stroke-width": 2,
    style: "display:none;pointer-events:none"
  });
  const hoverCmpDot = cmpArr ? el("circle", {
    cx: L, cy: T, r: 4,
    fill: "var(--gold)", stroke: "var(--card)", "stroke-width": 1.5,
    style: "display:none;pointer-events:none"
  }) : null;

  svgEl.appendChild(guideLine);
  if (hoverCmpDot) svgEl.appendChild(hoverCmpDot);
  svgEl.appendChild(hoverDot);

  const hideTip = () => {
    if (tipEl) tipEl.hidden = true;
    guideLine.style.display = "none";
    hoverDot.style.display = "none";
    if (hoverCmpDot) hoverCmpDot.style.display = "none";
  };
  if (svgEl._tipCleanup) activeTipCleanups.delete(svgEl._tipCleanup);
  svgEl._tipCleanup = hideTip;
  activeTipCleanups.add(hideTip);

  svgEl.onpointerleave = hideTip;

  const colW = (W0 - L - R) / span;
  yrs.forEach((yr, i) => {
    const cx = x(i);
    const cy = y(mine[i]);
    let tipText;
    if (i === 0) {
      tipText = "FY" + yr + " · Debt ~" + FY26_ACTUALS.debtPct + "% of GDP (~$32T) · Starting actuals";
    } else {
      const d = r.def[i - 1];
      const defTxt = d <= 0 ? "Surplus +" + fmtB(-d) : "Deficit " + fmtB(d);
      tipText = "FY" + yr + " · Debt " + Math.round(mine[i]) + "% of GDP (baseline " + Math.round(base[i]) + "%) · " + defTxt;
      if (cmpArr) {
        tipText += " · " + cmpLabel + " " + Math.round(cmpArr[i]) + "%";
      }
    }

    const rx = Math.max(L - 4, cx - colW / 2);
    const rw = Math.min(W0 - R + 4, cx + colW / 2) - rx;
    const hit = el("rect", {
      x: rx.toFixed(1),
      y: T,
      width: Math.max(12, rw).toFixed(1),
      height: H - T - B,
      fill: "transparent",
      tabindex: "0",
      role: "img",
      "aria-label": tipText,
      style: "cursor:pointer"
    });

    const activate = () => {
      guideLine.setAttribute("x1", cx.toFixed(1));
      guideLine.setAttribute("x2", cx.toFixed(1));
      guideLine.style.display = "";
      hoverDot.setAttribute("cx", cx.toFixed(1));
      hoverDot.setAttribute("cy", cy.toFixed(1));
      hoverDot.style.display = "";
      if (hoverCmpDot && cmpArr) {
        hoverCmpDot.setAttribute("cx", cx.toFixed(1));
        hoverCmpDot.setAttribute("cy", y(cmpArr[i]).toFixed(1));
        hoverCmpDot.style.display = "";
      }
      showChartTip(boxEl, tipEl, cx, cy, W0, H, tipText);
    };

    hit.addEventListener("pointerenter", activate);
    hit.addEventListener("pointermove", activate);
    hit.addEventListener("click", activate);
    hit.addEventListener("focus", activate);
    hit.addEventListener("blur", hideTip);
    svgEl.appendChild(hit);
  });
}

// ---------- Yearly Deficit Bar Chart ----------
export function defChart(r) {
  const svg = $("defChart");
  const tipEl = $("tipDef");
  if (!svg || !r) return;
  wireDocTipDismiss();
  svg.innerHTML = "";

  const boxEl = svg.closest(".chart-box");
  const W0 = 600, H = 220, L = 40, R = 10, T = 12, B = 26;
  const all = r.def.concat(BASE_DEF);
  let hi = Math.max(0, ...all) / 1000;
  let lo = Math.min(0, ...all) / 1000;
  hi = Math.ceil(hi * 2) / 2;
  lo = Math.floor(lo * 2) / 2;
  if (hi === lo) hi = lo + 1;

  const y = v => T + (hi - v) * (H - T - B) / (hi - lo);
  const bw = (W0 - L - R) / YEARS.length;

  for (let v = lo; v <= hi + 1e-9; v += 0.5) {
    svg.appendChild(el("line", { x1: L, x2: W0 - R, y1: y(v), y2: y(v), stroke: "var(--line)", "stroke-width": Math.abs(v) < 1e-9 ? 1.5 : 1 }));
    svg.appendChild(el("text", { x: L - 6, y: y(v) + 4, "text-anchor": "end", "font-size": 11, fill: "var(--muted)" }, v.toFixed(1)));
  }

  const hoverBand = el("rect", {
    x: L, y: T, width: bw, height: H - T - B,
    fill: "var(--ink)", opacity: 0.05, rx: 4,
    style: "display:none;pointer-events:none"
  });
  svg.appendChild(hoverBand);

  const hideTip = () => {
    if (tipEl) tipEl.hidden = true;
    hoverBand.style.display = "none";
  };
  if (svg._tipCleanup) activeTipCleanups.delete(svg._tipCleanup);
  svg._tipCleanup = hideTip;
  activeTipCleanups.add(hideTip);
  svg.onpointerleave = hideTip;

  YEARS.forEach((yr, i) => {
    const x0 = L + i * bw;
    const b = BASE_DEF[i] / 1000;
    const m = r.def[i] / 1000;
    svg.appendChild(el("rect", {
      x: x0 + bw * 0.12,
      y: Math.min(y(b), y(0)),
      width: bw * 0.76,
      height: Math.abs(y(b) - y(0)),
      fill: "var(--red)", opacity: 0.16, rx: 3
    }));
    const barY = Math.min(y(m), y(0));
    svg.appendChild(el("rect", {
      x: x0 + bw * 0.26,
      y: barY,
      width: bw * 0.48,
      height: Math.max(1, Math.abs(y(m) - y(0))),
      fill: m > 0 ? "var(--red)" : "var(--green)", rx: 3
    }));
    if (i % 2 === 1 || i === 0) {
      svg.appendChild(el("text", { x: x0 + bw / 2, y: H - 8, "text-anchor": "middle", "font-size": 11, fill: "var(--muted)" }, yr));
    }

    const mB = r.def[i];
    const bB = BASE_DEF[i];
    const tipText = mB <= 0
      ? "FY" + yr + ": +" + fmtB(-mB) + " surplus (baseline " + fmtB(bB) + " deficit)"
      : "FY" + yr + ": " + fmtB(mB) + " deficit (baseline " + fmtB(bB) + ")";

    const hit = el("rect", {
      x: x0.toFixed(1),
      y: T,
      width: bw.toFixed(1),
      height: H - T - B,
      fill: "transparent",
      tabindex: "0",
      role: "img",
      "aria-label": tipText,
      style: "cursor:pointer"
    });

    const activate = () => {
      hoverBand.setAttribute("x", x0.toFixed(1));
      hoverBand.style.display = "";
      const anchorY = m >= 0 ? y(m) : y(0);
      showChartTip(boxEl, tipEl, x0 + bw / 2, anchorY, W0, H, tipText);
    };

    hit.addEventListener("pointerenter", activate);
    hit.addEventListener("pointermove", activate);
    hit.addEventListener("click", activate);
    hit.addEventListener("focus", activate);
    hit.addEventListener("blur", hideTip);
    svg.appendChild(hit);
  });
}

// ---------- Comparison Overlay State ----------
export function getCompareRun() {
  if (!app.compareMode || app.compareMode === "none") return null;
  if (app.compareMode === "snap") {
    if (!app.pinnedSnapshot) return null;
    return {
      label: app.pinnedSnapshot.label || "Pinned",
      r: app.pinnedSnapshot.r,
      debtPctArr: app.pinnedSnapshot.debtPctArr
    };
  }
  if (app.compareMode.startsWith("preset:")) {
    const pid = app.compareMode.slice(7);
    const p = PRESETS.find(pr => pr.id === pid);
    if (!p) return null;
    if (!presetRunCache.has(p.id)) {
      presetRunCache.set(p.id, compute(p.set));
    }
    return {
      label: shortPresetLabel(p),
      r: presetRunCache.get(p.id)
    };
  }
  return null;
}

export function syncCompareControl() {
  const sel = $("cmpSelect");
  const pinBtn = $("pinSnapBtn");

  if (sel) {
    sel.innerHTML = "";
    const addOpt = (val, text) => {
      const o = document.createElement("option");
      o.value = val;
      o.textContent = text;
      sel.appendChild(o);
    };
    addOpt("none", "None (baseline only)");
    if (app.pinnedSnapshot) {
      addOpt("snap", app.pinnedSnapshot.label || "Pinned Plan");
    }
    PRESETS.forEach(p => {
      addOpt("preset:" + p.id, p.n);
    });
    if (app.pinnedSnapshot) {
      addOpt("clear-pin", "Clear Pinned Plan");
    }

    const valid = Array.from(sel.options).some(o => o.value === app.compareMode);
    if (!valid) app.compareMode = "none";
    sel.value = app.compareMode;
  }

  if (pinBtn) {
    pinBtn.textContent = app.pinnedSnapshot ? "Update Pin" : "Pin Plan";
  }
}

export function pinCurrentPlan() {
  flushHash();
  const snapRun = compute(app.S);
  const gdp = [GDP0].concat(GDP);
  const debtPctArr = [DEBT0].concat(snapRun.debt).map((d, i) => (d / gdp[i]) * 100);
  app.pinnedSnapshot = {
    label: "Pinned Plan",
    S: { ...app.S },
    r: snapRun,
    debtPctArr
  };
  app.compareMode = "snap";
  syncCompareControl();
  if (app.lastRun && app.lastRun.r) {
    renderDebtChart($("debtChart"), $("tipDebt"), app.lastRun.r, {
      compact: false,
      compareRun: getCompareRun()
    });
  }
}

export function initCompareControls() {
  syncCompareControl();
  const sel = $("cmpSelect");
  if (sel) {
    sel.addEventListener("change", () => {
      if (sel.value === "clear-pin") {
        app.pinnedSnapshot = null;
        app.compareMode = "none";
        syncCompareControl();
      } else {
        app.compareMode = sel.value;
      }
      if (app.lastRun && app.lastRun.r) {
        renderDebtChart($("debtChart"), $("tipDebt"), app.lastRun.r, {
          compact: false,
          compareRun: getCompareRun()
        });
      }
    });
  }
  const pinBtn = $("pinSnapBtn");
  if (pinBtn) {
    pinBtn.addEventListener("click", pinCurrentPlan);
  }
}

// ---------- Trade-Offs, Overview Odds & Analyst Verdict ----------
export function renderTradeoffs(r) {
  const tr = computeTradeoffs(app.S, r);
  const verdict = analystVerdict(app.S, r, tr);

  // Overview card
  const ovBadge = $("ovPolBadge");
  if (ovBadge) {
    ovBadge.textContent = tr.tier;
    ovBadge.style.color = tr.color;
    ovBadge.style.borderColor = tr.color;
  }
  const ovBar = $("ovPolBar");
  if (ovBar) {
    ovBar.style.width = tr.pct + "%";
    ovBar.style.background = tr.color;
  }
  const ovVerdict = $("ovVerdict");
  if (ovVerdict) ovVerdict.textContent = verdict;

  // Trade-Offs tab Verdict card
  const vt = $("verdictText");
  if (vt) vt.textContent = verdict;

  // Who Feels It?
  const list = $("whoList");
  if (list) {
    list.innerHTML = "";
    const SCALE = 3500;
    WHO_GROUPS.forEach(g => {
      const v = tr.scores[g.k];
      const frac = Math.min(1, Math.abs(v) / SCALE);
      const wPct = frac * 50;
      const left = v >= 0 ? 50 : (50 - wPct);
      const bg = v > 0 ? (frac > 0.65 ? "var(--red)" : "var(--gold)") : "var(--green)";
      let lbl = "Neutral";
      let lcol = "var(--muted)";
      if (v >= 1500) { lbl = "Heavy Hit"; lcol = "var(--red)"; }
      else if (v >= 450) { lbl = "Moderate Hit"; lcol = "var(--gold-ink)"; }
      else if (v >= 80) { lbl = "Light Hit"; lcol = "var(--muted)"; }
      else if (v <= -1500) { lbl = "Big Relief"; lcol = "var(--green)"; }
      else if (v <= -450) { lbl = "Net Relief"; lcol = "var(--green)"; }
      else if (v <= -80) { lbl = "Slight Relief"; lcol = "var(--green)"; }
      const row = document.createElement("div");
      row.className = "who-row";
      row.innerHTML =
        '<div class="who-name">' + g.n + '</div>' +
        '<div class="who-bar" title="' + g.n + ': ' + (v >= 0 ? "+" : "") + fmtB(v) + '">' +
          '<div class="who-mid"></div>' +
          '<div class="who-fill" style="left:' + left + '%;width:' + wPct + '%;background:' + bg + '"></div>' +
        '</div>' +
        '<div class="who-lbl" style="color:' + lcol + '">' + lbl + '</div>';
      list.appendChild(row);
    });
  }

  const polBox = $("polBox");
  if (polBox) {
    polBox.innerHTML =
      '<div class="pol-top"><span class="pol-title">Congressional Passage Odds</span><span class="pol-badge" style="color:' + tr.color + ';border-color:' + tr.color + '">' + tr.tier + '</span></div>' +
      '<div class="pol-meter"><div class="pol-meter-fill" style="width:' + tr.pct + '%;background:' + tr.color + '"></div></div>' +
      '<div class="pol-why">' + tr.why + '</div>';
  }

  return { tr, verdict };
}

// ---------- Plan Mix & Achievements ----------
export function renderMixAndBadges(r, d36, g36, debtPct) {
  const tot = r.rev10 + r.spe10;
  const m = $("mix");
  const mixTxt = $("mixTxt");
  let cost = 0;
  const nets = netImpacts(app.S);
  for (const id in nets) {
    if (nets[id] < 0) cost += -nets[id];
  }

  if (m) m.innerHTML = "";
  if (tot > 0) {
    const a = (r.rev10 / tot) * 100;
    if (m) {
      m.innerHTML = '<div style="width:' + a + '%;background:var(--blue)"></div><div style="width:' + (100 - a) + '%;background:var(--gold)"></div>';
    }
    if (mixTxt) {
      mixTxt.innerHTML =
        '<b style="color:var(--blue)">' + Math.round(a) + '% new revenue</b> (' + fmtB(r.rev10) + ') · ' +
        '<b style="color:var(--gold-ink)">' + Math.round(100 - a) + '% spending cuts</b> (' + fmtB(r.spe10) + ')' +
        (cost ? '<br>Minus ' + fmtB(cost) + ' for the tax cuts and new spending you added.' : "");
    }
  } else if (mixTxt) {
    mixTxt.textContent = cost
      ? "So far you've only added costs: " + fmtB(cost) + " over 10 years."
      : "Pick some options to see the split between new revenue and spending cuts.";
  }

  const B = [
    ["Balanced by " + TARGET_YEAR, d36 <= 0],
    ["Deficit Under 3% of GDP", d36 / g36 <= 0.03],
    ["Debt Stops Growing vs. GDP", isDebtStable(debtPct)],
    ["Bent the Curve: Debt Below 110%", Math.round(debtPct) < 110],
    ["Interest Bill Under $1.5T", r.spe36.interest < 1500],
    ["Bipartisan-ish: At Least 30% From Each Side", tot > 0 && r.rev10 / tot >= 0.3 && r.spe10 / tot >= 0.3],
    ["Big Spender: Added $2T+ in Costs", cost >= 2000]
  ];

  const badgesEl = $("badges");
  if (badgesEl) {
    badgesEl.innerHTML = B.map(b =>
      '<span class="badge' + (b[1] ? " got" : "") + '">' + (b[1] ? "★ " : "☆ ") + b[0] + '</span>'
    ).join("");
  }

  return { B, tot, cost };
}

// ---------- Combined Rail Render ----------
export function renderAllCharts(r) {
  renderDebtChart($("debtChartOverview"), $("tipDebtOverview"), r, {
    compact: true,
    compareRun: null
  });
  renderDebtChart($("debtChart"), $("tipDebt"), r, {
    compact: false,
    compareRun: getCompareRun()
  });
  defChart(r);
}

// ---------- Tabbed Right Rail ----------
const RAIL_PANELS = {
  overview: "railOverview",
  charts: "railCharts",
  tradeoffs: "railTradeoffs"
};

export function setRailTab(tabKey) {
  if (!RAIL_PANELS[tabKey]) tabKey = "overview";
  app.activeRailTab = tabKey;
  hideAllChartTips();

  const bar = $("railTabs");
  if (bar) {
    bar.querySelectorAll(".rail-tab").forEach(btn => {
      const active = btn.dataset.rail === tabKey;
      btn.setAttribute("aria-selected", String(active));
      btn.classList.toggle("active", active);
      btn.tabIndex = active ? 0 : -1;
    });
  }

  Object.keys(RAIL_PANELS).forEach(k => {
    const panel = $(RAIL_PANELS[k]);
    if (!panel) return;
    const active = k === tabKey;
    panel.classList.toggle("active", active);
    panel.hidden = !active;
  });

  if (app.lastRun && app.lastRun.r) {
    if (tabKey === "overview") {
      renderDebtChart($("debtChartOverview"), $("tipDebtOverview"), app.lastRun.r, {
        compact: true,
        compareRun: null
      });
    } else if (tabKey === "charts") {
      renderDebtChart($("debtChart"), $("tipDebt"), app.lastRun.r, {
        compact: false,
        compareRun: getCompareRun()
      });
      defChart(app.lastRun.r);
    }
  }
}

export function initRailTabs() {
  const bar = $("railTabs");
  if (!bar) return;
  const tabs = Array.from(bar.querySelectorAll(".rail-tab"));

  tabs.forEach((btn, idx) => {
    btn.addEventListener("click", () => {
      setRailTab(btn.dataset.rail);
    });
    btn.addEventListener("keydown", e => {
      let nextIdx = null;
      if (e.key === "ArrowRight") nextIdx = (idx + 1) % tabs.length;
      else if (e.key === "ArrowLeft") nextIdx = (idx - 1 + tabs.length) % tabs.length;
      else if (e.key === "Home") nextIdx = 0;
      else if (e.key === "End") nextIdx = tabs.length - 1;
      if (nextIdx !== null) {
        e.preventDefault();
        setRailTab(tabs[nextIdx].dataset.rail);
        tabs[nextIdx].focus();
      }
    });
  });

  setRailTab(app.activeRailTab || "overview");
}
