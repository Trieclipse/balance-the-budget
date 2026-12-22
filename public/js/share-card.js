// Share Plan (native Web Share on mobile/touch + clipboard fallback) and 1200x630 / 1080x1350 PNG Share Cards.
import {
  BASE_DEF_36, BASE_DEBT_PCT, TARGET_YEAR, YEARS, BASE_DEF,
  fmtB, savingsLabel, interestSublabel,
  activeCh, totalActive, analystVerdict, rankedPicks, isDebtStable, gapClosedPct, cutEverything
} from "./budget-model.js";
import { app, $, flushHash, isMobileView } from "./state.js";
import { openCardModal, closeCardModal, closeWinModal } from "./modals.js";

const FONT_UBUNTU = '"Ubuntu", system-ui, -apple-system, sans-serif';
const FONT_SAIRA = '"Saira", system-ui, -apple-system, sans-serif';

let readyCardFile = null;
let readyCardUrl = null;
let cardGenId = 0;

function flashButtonLabel(btn, nextLabel) {
  if (!btn) return;
  const prev = btn.dataset.origLabel || btn.textContent;
  btn.dataset.origLabel = prev;
  btn.textContent = nextLabel;
  clearTimeout(btn._flashTimer);
  btn._flashTimer = setTimeout(() => {
    btn.textContent = prev;
    delete btn.dataset.origLabel;
  }, 1600);
}

export function buildSummaryText(includeUrl = true) {
  flushHash();
  if (!app.lastRun) return "";
  const { r, d36, debtPct, basePct, closed, tr, B, tot } = app.lastRun;
  const filled = Math.min(10, Math.max(0, Math.round(closed / 10)));
  const bar = "🟩".repeat(filled) + "⬜".repeat(10 - filled);
  const badgesGot = B.filter(b => b[1]).length;
  const mixStr = tot > 0
    ? (Math.round((r.rev10 / tot) * 100) + "% revenue / " + Math.round((r.spe10 / tot) * 100) + "% cuts")
    : "No deficit reduction";
  const ch = activeCh(app.curCh);
  const baseDefTxt = fmtB(BASE_DEF_36);
  const baseDebtRound = Math.round(basePct || BASE_DEBT_PCT);

  const lines = [
    "🏛️ Balance the Budget (" + TARGET_YEAR + " Plan)" + (ch ? " · " + ch.n : ""),
    bar + " " + (d36 <= 0 ? "Balanced!" : gapClosedPct(d36) + "% of gap closed"),
    "• " + TARGET_YEAR + " Deficit: " + (d36 <= 0 ? "+" + fmtB(-d36) + " surplus" : fmtB(d36)) + " (baseline " + baseDefTxt + ")",
    "• " + TARGET_YEAR + " Debt/GDP: " + Math.round(debtPct) + "% (baseline " + baseDebtRound + "%)",
    "• Mix: " + mixStr + " · Odds: " + tr.tier,
    "• Badges: " + badgesGot + "/" + B.length + " ★"
  ];
  if (ch && ch.impossible && cutEverything(app.S)) {
    lines.splice(1, 0, "I cut everything on the menu and still came up " + fmtB(d36) + " short.");
  }
  if (includeUrl) lines.push(location.href);
  return lines.join("\n");
}

function copyTextFallback(txt, btnEl) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(txt).then(
      () => flashButtonLabel(btnEl, "Copied!"),
      () => prompt("Copy your plan summary:", txt)
    );
  } else {
    prompt("Copy your plan summary:", txt);
  }
}

export async function sharePlan(btnEl) {
  flushHash();
  if (!app.lastRun) return;

  if (isMobileView() && typeof navigator.share === "function") {
    try {
      await navigator.share({
        title: "Balance the Budget — My " + TARGET_YEAR + " Plan",
        text: buildSummaryText(false),
        url: location.href
      });
      flashButtonLabel(btnEl, "Shared!");
      return;
    } catch (err) {
      if (err && err.name === "AbortError") return;
      // Non-abort share failure falls back cleanly to clipboard copy
    }
  }

  copyTextFallback(buildSummaryText(true), btnEl);
}

// ---------- Canvas Utilities ----------
function drawRoundRect(ctx, x, y, w, h, rad) {
  const r = Math.min(rad, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fitFont(ctx, text, maxW, startPx, minPx, weight, family) {
  let px = startPx;
  while (px > minPx) {
    ctx.font = weight + " " + px + "px " + family;
    if (ctx.measureText(text).width <= maxW) break;
    px -= 2;
  }
  ctx.font = weight + " " + px + "px " + family;
  return px;
}

function truncateLine(ctx, text, maxW) {
  if (ctx.measureText(text).width <= maxW) return text;
  let trimmed = text;
  while (trimmed.length > 1 && ctx.measureText(trimmed + "…").width > maxW) {
    trimmed = trimmed.slice(0, -1).trimEnd();
  }
  return trimmed + "…";
}

function wrapCanvasLines(ctx, text, maxW, maxLines) {
  if (maxLines <= 1) return [truncateLine(ctx, text, maxW)];
  const words = text.split(/\s+/);
  const lines = [];
  let cur = "";
  for (let i = 0; i < words.length; i++) {
    const test = cur ? cur + " " + words[i] : words[i];
    if (ctx.measureText(test).width <= maxW || !cur) {
      cur = test;
    } else {
      lines.push(cur);
      cur = words[i];
      if (lines.length === maxLines - 1) {
        const rest = words.slice(i).join(" ");
        lines.push(truncateLine(ctx, rest, maxW));
        return lines;
      }
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

async function waitCardFonts() {
  if (document.fonts && document.fonts.ready) {
    try {
      await Promise.race([document.fonts.ready, new Promise(res => setTimeout(res, 1200))]);
    } catch (e) {}
  }
}

function getTopPicks(limit) {
  return rankedPicks(app.S).slice(0, limit);
}

// ---------- Desktop 1200x630 Card ----------
export function renderDesktopCardCanvas() {
  const { r, d36, debtPct, basePct, tr, tot, totNet } = app.lastRun;
  const cv = document.createElement("canvas");
  cv.width = 1200;
  cv.height = 630;
  const ctx = cv.getContext("2d");

  const baseDefTxt = fmtB(BASE_DEF_36);
  const bPctRound = Math.round(basePct || BASE_DEBT_PCT);
  const spanLabel = YEARS[0] + "–" + YEARS[YEARS.length - 1];

  // Editorial warm paper background
  ctx.fillStyle = "#f5f3ee";
  ctx.fillRect(0, 0, 1200, 630);

  // Eyebrow
  ctx.fillStyle = "#8a600f";
  ctx.font = "700 16px " + FONT_UBUNTU;
  const ch = activeCh(app.curCh);
  ctx.fillText("BALANCE THE BUDGET · MY " + TARGET_YEAR + " PLAN" + (ch ? " · " + ch.n.toUpperCase() : ""), 64, 68);

  // Headline
  ctx.fillStyle = "#1b1f27";
  ctx.font = "700 54px " + FONT_UBUNTU;
  ctx.fillText(d36 <= 0 ? "I Balanced the Budget" : gapClosedPct(d36) + "% of the " + TARGET_YEAR + " Gap Closed", 64, 132);

  // Subtitle
  ctx.fillStyle = "#5f6775";
  ctx.font = "400 22px " + FONT_SAIRA;
  const mixStr = tot > 0
    ? (Math.round((r.rev10 / tot) * 100) + "% new revenue · " + Math.round((r.spe10 / tot) * 100) + "% spending cuts")
    : "No net deficit reduction";
  ctx.fillText(mixStr + " · Congressional odds: " + tr.tier, 64, 168);

  // Mini 10-year deficit chart (top right)
  const cx = 825, cy = 48, cw = 310, chH = 118;
  const maxDef = Math.max(BASE_DEF_36 / 1000 + 0.1, ...r.def.map(v => Math.abs(v) / 1000));
  const zeroY = cy + chH - 18;
  ctx.strokeStyle = "#e2ddd2";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx, zeroY);
  ctx.lineTo(cx + cw, zeroY);
  ctx.stroke();

  YEARS.forEach((yr, i) => {
    const bw = cw / YEARS.length;
    const bx = cx + i * bw + 4;
    const bH = (BASE_DEF[i] / 1000 / maxDef) * (chH - 26);
    ctx.fillStyle = "rgba(194,65,58,0.18)";
    drawRoundRect(ctx, bx, zeroY - bH, bw - 8, bH, 3);
    ctx.fill();
    const m = r.def[i] / 1000;
    const mH = (Math.abs(m) / maxDef) * (chH - 26);
    ctx.fillStyle = m <= 0 ? "#2b8a57" : "#c2413a";
    if (m >= 0) {
      drawRoundRect(ctx, bx + 3, zeroY - mH, bw - 14, Math.max(2, mH), 3);
      ctx.fill();
    } else {
      drawRoundRect(ctx, bx + 3, zeroY, bw - 14, Math.min(18, Math.max(3, mH)), 3);
      ctx.fill();
    }
  });
  ctx.fillStyle = "#5f6775";
  ctx.font = "700 12px " + FONT_SAIRA;
  ctx.textAlign = "right";
  ctx.fillText("YEARLY DEFICIT, " + spanLabel, cx + cw, cy + chH + 12);
  ctx.textAlign = "left";

  // 3 Stat Cards
  const cards = [
    {
      k: TARGET_YEAR + (d36 <= 0 ? " SURPLUS" : " DEFICIT"),
      v: d36 <= 0 ? "+" + fmtB(-d36) : fmtB(d36),
      n: d36 <= 0 ? "surplus (baseline " + baseDefTxt + ")" : "baseline " + baseDefTxt,
      col: d36 <= 0 ? "#2b8a57" : "#c2413a"
    },
    {
      k: TARGET_YEAR + " DEBT / GDP",
      v: Math.round(debtPct) + "%",
      n: "baseline " + bPctRound + "% · today ~100%",
      col: isDebtStable(debtPct) ? "#2b8a57" : (debtPct < bPctRound - 0.5 ? "#8a600f" : "#1b1f27")
    },
    {
      k: savingsLabel(totNet, true),
      v: fmtB(Math.abs(totNet)),
      n: interestSublabel(r.totInt, false),
      col: totNet > 0.5 ? "#2b8a57" : (totNet < -0.5 ? "#c2413a" : "#1b1f27")
    }
  ];
  cards.forEach((cd, i) => {
    const x = 64 + i * 364, y = 206, w = 344, h = 126;
    ctx.fillStyle = "#ffffff";
    drawRoundRect(ctx, x, y, w, h, 16);
    ctx.fill();
    ctx.strokeStyle = "#e2ddd2";
    ctx.lineWidth = 1.5;
    drawRoundRect(ctx, x, y, w, h, 16);
    ctx.stroke();
    ctx.fillStyle = "#5f6775";
    ctx.font = "700 14px " + FONT_SAIRA;
    ctx.fillText(cd.k, x + 22, y + 34);
    ctx.fillStyle = cd.col;
    ctx.font = "800 40px " + FONT_SAIRA;
    ctx.fillText(cd.v, x + 22, y + 82);
    ctx.fillStyle = "#5f6775";
    ctx.font = "500 14px " + FONT_SAIRA;
    ctx.fillText(cd.n, x + 22, y + 108);
  });

  // Top Policy Picks panel (Top 5)
  const py = 356, pw = 1072, ph = 222;
  ctx.fillStyle = "#ffffff";
  drawRoundRect(ctx, 64, py, pw, ph, 16);
  ctx.fill();
  ctx.strokeStyle = "#e2ddd2";
  ctx.lineWidth = 1.5;
  drawRoundRect(ctx, 64, py, pw, ph, 16);
  ctx.stroke();
  ctx.fillStyle = "#8a600f";
  ctx.font = "700 13px " + FONT_SAIRA;
  ctx.fillText("TOP POLICY PICKS (10-YEAR IMPACT)", 88, py + 32);

  const topPicks = getTopPicks(5);
  if (!topPicks.length) {
    ctx.fillStyle = "#5f6775";
    ctx.font = "400 18px " + FONT_SAIRA;
    ctx.fillText("No policy changes selected (CBO current-law baseline).", 88, py + 82);
  } else {
    topPicks.forEach((p, i) => {
      const ry = py + 66 + i * 30;
      ctx.fillStyle = "#1b1f27";
      ctx.font = "600 17px " + FONT_SAIRA;
      let title = p.t;
      if (title.length > 68) title = title.slice(0, 65) + "…";
      ctx.fillText((i + 1) + ". " + title, 88, ry);
      ctx.fillStyle = p.x > 0 ? "#2b8a57" : "#c2413a";
      ctx.font = "800 17px " + FONT_SAIRA;
      ctx.textAlign = "right";
      ctx.fillText(fmtB(p.x, true), 64 + pw - 24, ry);
      ctx.textAlign = "left";
    });
  }

  // Footer
  ctx.fillStyle = "#5f6775";
  ctx.font = "500 14px " + FONT_SAIRA;
  ctx.fillText("balance2036.us · Data: CBO (Feb. & Dec. 2026), U.S. Treasury FY2026", 64, 606);
  return cv;
}

// ---------- Mobile Card Styling Helpers ----------
function oddsPalette(color) {
  if (color === "var(--green)") {
    return { fg: "#2b8a57", dot: "#2b8a57", bg: "rgba(43,138,87,0.12)", border: "rgba(43,138,87,0.42)" };
  }
  if (color === "var(--gold-ink)") {
    return { fg: "#8a600f", dot: "#b8861f", bg: "rgba(184,134,31,0.13)", border: "rgba(184,134,31,0.45)" };
  }
  if (color === "var(--red)") {
    return { fg: "#c2413a", dot: "#c2413a", bg: "rgba(194,65,58,0.12)", border: "rgba(194,65,58,0.42)" };
  }
  return { fg: "#5f6775", dot: "#8d96a6", bg: "rgba(95,103,117,0.10)", border: "#d5cfc2" };
}

// ---------- Mobile 1080x1350 Card ----------
export function renderMobileCardCanvas() {
  const { r, d36, debtPct, basePct, closed, tr, B, tot, totNet } = app.lastRun;
  const verdict = app.lastRun.verdict || analystVerdict(app.S, r, tr);
  const cv = document.createElement("canvas");
  cv.width = 1080;
  cv.height = 1350;
  const ctx = cv.getContext("2d");

  const padX = 60;
  const innerW = cv.width - padX * 2; // 960
  const balanced = d36 <= 0;
  const baseDefTxt = fmtB(BASE_DEF_36);
  const bPctRound = Math.round(basePct || BASE_DEBT_PCT);

  // 1. Warm editorial paper background + 12px top accent bar
  ctx.fillStyle = "#f5f3ee";
  ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.fillStyle = balanced ? "#2b8a57" : "#b8861f";
  ctx.fillRect(0, 0, cv.width, 12);

  // Header (y: 52..246)
  // Right-aligned Congressional Passage Odds pill on eyebrow row
  const odds = oddsPalette(tr.color);
  const pillText = tr.tier;
  ctx.font = "700 18px " + FONT_SAIRA;
  const pillTextW = ctx.measureText(pillText).width;
  const pillH = 36;
  const pillW = Math.ceil(pillTextW + 44);
  const pillX = padX + innerW - pillW;
  const pillY = 50;

  ctx.fillStyle = odds.bg;
  drawRoundRect(ctx, pillX, pillY, pillW, pillH, pillH / 2);
  ctx.fill();
  ctx.strokeStyle = odds.border;
  ctx.lineWidth = 1.5;
  drawRoundRect(ctx, pillX, pillY, pillW, pillH, pillH / 2);
  ctx.stroke();

  ctx.fillStyle = odds.dot;
  ctx.beginPath();
  ctx.arc(pillX + 18, pillY + pillH / 2, 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = odds.fg;
  ctx.font = "700 18px " + FONT_SAIRA;
  ctx.textBaseline = "middle";
  ctx.fillText(pillText, pillX + 30, pillY + pillH / 2 + 1);
  ctx.textBaseline = "alphabetic";

  // Eyebrow on left (clamped clear of pill)
  const ch = activeCh(app.curCh);
  const eyebrowTxt = "BALANCE THE BUDGET · MY " + TARGET_YEAR + " PLAN" + (ch ? " · " + ch.n.toUpperCase() : "");
  const eyebrowMaxW = Math.max(240, pillX - padX - 18);
  ctx.fillStyle = "#8a600f";
  fitFont(ctx, eyebrowTxt, eyebrowMaxW, 19, 13, "700", FONT_UBUNTU);
  ctx.fillText(eyebrowTxt, padX, 74);

  // Bold Ubuntu Headline (52px)
  const headlineTxt = balanced ? "I Balanced the Budget" : gapClosedPct(d36) + "% of the " + TARGET_YEAR + " Gap Closed";
  ctx.fillStyle = "#1b1f27";
  fitFont(ctx, headlineTxt, innerW, 52, 36, "700", FONT_UBUNTU);
  ctx.fillText(headlineTxt, padX, 148);

  // Concise Mix & Pick Count Subtitle
  const pickCount = totalActive(app.S);
  const picksStr = pickCount + (pickCount === 1 ? " pick" : " picks");
  const subTxt = tot > 0
    ? (Math.round((r.rev10 / tot) * 100) + "% new revenue · " + Math.round((r.spe10 / tot) * 100) + "% spending cuts · " + picksStr)
    : (pickCount > 0 ? "No net deficit reduction · " + picksStr : "CBO current-law baseline · 0 picks");
  ctx.fillStyle = "#5f6775";
  fitFont(ctx, subTxt, innerW, 24, 18, "500", FONT_SAIRA);
  ctx.fillText(subTxt, padX, 192);

  // Crisp 16px Gap-Closed Progress Bar
  const barY = 216, barH = 16, barRad = 8;
  ctx.fillStyle = "#e8e3d8";
  drawRoundRect(ctx, padX, barY, innerW, barH, barRad);
  ctx.fill();
  ctx.strokeStyle = "#d8d2c5";
  ctx.lineWidth = 1.5;
  drawRoundRect(ctx, padX, barY, innerW, barH, barRad);
  ctx.stroke();

  const pct = Math.min(1, Math.max(0, closed / 100));
  if (pct > 0) {
    ctx.save();
    drawRoundRect(ctx, padX, barY, innerW, barH, barRad);
    ctx.clip();
    const fillW = Math.max(barH, innerW * pct);
    if (balanced) {
      ctx.fillStyle = "#2b8a57";
    } else {
      const grad = ctx.createLinearGradient(padX, 0, padX + innerW, 0);
      grad.addColorStop(0, "#b8861f");
      grad.addColorStop(1, "#2b8a57");
      ctx.fillStyle = grad;
    }
    drawRoundRect(ctx, padX, barY, fillW, barH, barRad);
    ctx.fill();
    ctx.restore();
  }

  // 2. 3 Stat Cards Row (y: 266..440, height 174px)
  const cardGap = 18;
  const cardW = (innerW - cardGap * 2) / 3;
  const cardY = 266;
  const cardH = 174;

  ctx.font = "500 17px " + FONT_SAIRA;
  const intFull = interestSublabel(r.totInt, false);
  const intSub = ctx.measureText(intFull).width <= cardW - 40 ? intFull : interestSublabel(r.totInt, true);

  const cards = [
    {
      k: TARGET_YEAR + (balanced ? " SURPLUS" : " DEFICIT"),
      v: balanced ? "+" + fmtB(-d36) : fmtB(d36),
      n: "baseline " + baseDefTxt,
      col: balanced ? "#2b8a57" : "#c2413a"
    },
    {
      k: TARGET_YEAR + " DEBT / GDP",
      v: Math.round(debtPct) + "%",
      n: "baseline " + bPctRound + "% · today ~100%",
      col: isDebtStable(debtPct) ? "#2b8a57" : (debtPct < bPctRound - 0.5 ? "#8a600f" : "#1b1f27")
    },
    {
      k: savingsLabel(totNet, true),
      v: fmtB(Math.abs(totNet)),
      n: intSub,
      col: totNet > 0.5 ? "#2b8a57" : (totNet < -0.5 ? "#c2413a" : "#1b1f27")
    }
  ];

  cards.forEach((cd, i) => {
    const x = padX + i * (cardW + cardGap);
    ctx.fillStyle = "#ffffff";
    drawRoundRect(ctx, x, cardY, cardW, cardH, 20);
    ctx.fill();
    ctx.strokeStyle = "#e2ddd2";
    ctx.lineWidth = 2;
    drawRoundRect(ctx, x, cardY, cardW, cardH, 20);
    ctx.stroke();

    ctx.fillStyle = "#5f6775";
    fitFont(ctx, cd.k, cardW - 40, 16, 13, "700", FONT_SAIRA);
    ctx.fillText(cd.k, x + 20, cardY + 38);

    ctx.fillStyle = cd.col;
    fitFont(ctx, cd.v, cardW - 40, 46, 30, "800", FONT_SAIRA);
    ctx.fillText(cd.v, x + 20, cardY + 104);

    ctx.fillStyle = "#5f6775";
    fitFont(ctx, cd.n, cardW - 40, 17, 13, "500", FONT_SAIRA);
    ctx.fillText(cd.n, x + 20, cardY + 148);
  });

  // 3. TOP 3 CHOICES Card (y: 462..840, height 378px) — larger type for phone screens
  const py = 462, ph = 378;
  ctx.fillStyle = "#ffffff";
  drawRoundRect(ctx, padX, py, innerW, ph, 22);
  ctx.fill();
  ctx.strokeStyle = "#e2ddd2";
  ctx.lineWidth = 2;
  drawRoundRect(ctx, padX, py, innerW, ph, 22);
  ctx.stroke();

  ctx.fillStyle = "#8a600f";
  ctx.font = "700 20px " + FONT_SAIRA;
  ctx.fillText("TOP 3 CHOICES (10-YEAR IMPACT)", padX + 32, py + 40);

  ctx.strokeStyle = "#ece7dc";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(padX + 32, py + 58);
  ctx.lineTo(padX + innerW - 32, py + 58);
  ctx.stroke();

  const topPicks = getTopPicks(3);
  if (!topPicks.length) {
    ctx.fillStyle = "#1b1f27";
    ctx.font = "700 32px " + FONT_SAIRA;
    ctx.fillText("No policy changes selected yet", padX + 32, py + 170);
    ctx.fillStyle = "#5f6775";
    ctx.font = "500 24px " + FONT_SAIRA;
    const baseLines = wrapCanvasLines(ctx, "Currently showing CBO's current-law baseline (" + baseDefTxt + " gap in " + TARGET_YEAR + ").", innerW - 64, 2);
    baseLines.forEach((line, idx) => ctx.fillText(line, padX + 32, py + 216 + idx * 34));
  } else {
    const listTop = py + 64;
    const rowH = 100;
    topPicks.forEach((p, i) => {
      const rowTop = listTop + i * rowH;
      const rowMid = rowTop + rowH / 2;

      if (i > 0) {
        ctx.strokeStyle = "#eeeae0";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(padX + 32, rowTop);
        ctx.lineTo(padX + innerW - 32, rowTop);
        ctx.stroke();
      }

      // Rank circle
      const badgeCx = padX + 56;
      ctx.fillStyle = "#f5f3ee";
      ctx.beginPath();
      ctx.arc(badgeCx, rowMid, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#e2ddd2";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = "#8a600f";
      ctx.font = "700 22px " + FONT_UBUNTU;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(i + 1), badgeCx, rowMid + 1);
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";

      // Right-aligned bold value
      const valStr = fmtB(p.x, true);
      ctx.fillStyle = p.x > 0 ? "#2b8a57" : "#c2413a";
      ctx.font = "800 34px " + FONT_SAIRA;
      const valW = ctx.measureText(valStr).width;
      ctx.textAlign = "right";
      ctx.fillText(valStr, padX + innerW - 32, rowMid + 12);
      ctx.textAlign = "left";

      // Wrapped policy title (up to 2 lines, 30px)
      const titleX = padX + 96;
      const titleMaxW = (padX + innerW - 32 - valW - 24) - titleX;
      ctx.fillStyle = "#1b1f27";
      ctx.font = "600 30px " + FONT_SAIRA;
      const lines = wrapCanvasLines(ctx, p.t, titleMaxW, 2);
      if (lines.length === 1) {
        ctx.fillText(lines[0], titleX, rowMid + 10);
      } else {
        ctx.fillText(lines[0], titleX, rowMid - 7);
        ctx.fillText(lines[1], titleX, rowMid + 29);
      }
    });
  }

  // 4. PLAN FEEDBACK Card (y: 860..1270, height 410px): Analyst Verdict + Badges Earned
  const fy = 860, fh = 410;
  ctx.fillStyle = "#ffffff";
  drawRoundRect(ctx, padX, fy, innerW, fh, 22);
  ctx.fill();
  ctx.strokeStyle = "#e2ddd2";
  ctx.lineWidth = 2;
  drawRoundRect(ctx, padX, fy, innerW, fh, 22);
  ctx.stroke();

  ctx.fillStyle = "#8a600f";
  ctx.font = "700 20px " + FONT_SAIRA;
  ctx.fillText("PLAN FEEDBACK", padX + 32, fy + 40);

  // Analyst Verdict inset callout (y: fy + 56 .. fy + 196)
  const vx = padX + 32, vy = fy + 56, vw = innerW - 64, vh = 140;
  ctx.fillStyle = "#faf8f4";
  drawRoundRect(ctx, vx, vy, vw, vh, 14);
  ctx.fill();
  ctx.strokeStyle = "#e2ddd2";
  ctx.lineWidth = 1.5;
  drawRoundRect(ctx, vx, vy, vw, vh, 14);
  ctx.stroke();

  // Thin gold left accent bar clipped cleanly to rounded callout
  ctx.save();
  drawRoundRect(ctx, vx, vy, vw, vh, 14);
  ctx.clip();
  ctx.fillStyle = "#b8861f";
  ctx.fillRect(vx, vy, 6, vh);
  ctx.restore();

  ctx.fillStyle = "#8a600f";
  ctx.font = "700 15px " + FONT_UBUNTU;
  ctx.fillText("ANALYST VERDICT", vx + 22, vy + 28);

  ctx.fillStyle = "#1b1f27";
  ctx.font = "500 23px " + FONT_SAIRA;
  const verdictLines = wrapCanvasLines(ctx, verdict, vw - 44, 3);
  verdictLines.forEach((line, idx) => {
    ctx.fillText(line, vx + 22, vy + 62 + idx * 31);
  });

  // Badges Earned (y: fy + 214 .. fy + 366)
  const bx0 = padX + 32, bw0 = innerW - 64;
  ctx.strokeStyle = "#ece7dc";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(bx0, fy + 214);
  ctx.lineTo(bx0 + bw0, fy + 214);
  ctx.stroke();

  const allBadges = Array.isArray(B) ? B : [];
  // Short display names: drop the explanatory tail after a colon ("Bent the Curve: Debt Below 110%" -> "Bent the Curve")
  const earned = allBadges.filter(b => b[1]).map(b => String(b[0]).split(":")[0].trim());
  const badgeHead = "★ " + earned.length + " of " + allBadges.length + " Badges Earned";
  if (!earned.length) {
    ctx.fillStyle = "#5f6775";
    ctx.font = "700 26px " + FONT_SAIRA;
    ctx.fillText(badgeHead, bx0, fy + 258);
    ctx.font = "500 23px " + FONT_SAIRA;
    ctx.fillText(truncateLine(ctx, "Pick policies to unlock fiscal milestones like Balanced by " + TARGET_YEAR + ".", bw0), bx0, fy + 300);
  } else {
    ctx.fillStyle = "#2b8a57";
    ctx.font = "800 30px " + FONT_SAIRA;
    ctx.fillText(badgeHead, bx0, fy + 260);

    // Wrapping pills, up to 2 rows; overflow collapses into a "+N more" pill
    const pillFont = "700 23px " + FONT_SAIRA;
    const pH = 46, pGap = 12, pPadX = 20, rowGap = 12, maxRows = 2;
    const pillsTop = fy + 280;
    ctx.font = pillFont;
    const widthOf = t => Math.min(bw0, Math.ceil(ctx.measureText(t).width + pPadX * 2));
    const placed = [];
    let row = 0, cx = bx0;
    for (let i = 0; i < earned.length; i++) {
      const w = widthOf(earned[i]);
      if (cx + w > bx0 + bw0 && cx > bx0) { row++; cx = bx0; }
      if (row >= maxRows) break;
      placed.push({ t: earned[i], x: cx, row, w });
      cx += w + pGap;
    }
    const hidden = earned.length - placed.length;
    if (hidden > 0) {
      const moreTxt = "+" + hidden + " more";
      const mw = widthOf(moreTxt);
      while (placed.length) {
        const last = placed[placed.length - 1];
        if (last.row === maxRows - 1 && last.x + last.w + pGap + mw <= bx0 + bw0) break;
        placed.pop();
      }
      const last = placed[placed.length - 1];
      const remaining = earned.length - placed.length;
      const txt = "+" + remaining + " more";
      placed.push({ t: txt, x: last ? last.x + last.w + pGap : bx0, row: last ? last.row : 0, w: widthOf(txt), more: true });
    }
    placed.forEach(pl => {
      const y = pillsTop + pl.row * (pH + rowGap);
      ctx.fillStyle = pl.more ? "rgba(95,103,117,0.10)" : "rgba(43,138,87,0.12)";
      drawRoundRect(ctx, pl.x, y, pl.w, pH, pH / 2);
      ctx.fill();
      ctx.strokeStyle = pl.more ? "#d5cfc2" : "rgba(43,138,87,0.42)";
      ctx.lineWidth = 1.5;
      drawRoundRect(ctx, pl.x, y, pl.w, pH, pH / 2);
      ctx.stroke();
      ctx.fillStyle = pl.more ? "#5f6775" : "#2b8a57";
      ctx.font = pillFont;
      ctx.textBaseline = "middle";
      ctx.fillText(truncateLine(ctx, pl.t, pl.w - pPadX * 2), pl.x + pPadX, y + pH / 2 + 1);
      ctx.textBaseline = "alphabetic";
    });
  }

  // 5. Footer (y: 1314)
  ctx.fillStyle = "#1d2b4a";
  ctx.font = "700 21px " + FONT_UBUNTU;
  ctx.textAlign = "left";
  ctx.fillText("balance2036.us", padX, 1314);

  ctx.fillStyle = "#5f6775";
  ctx.font = "500 19px " + FONT_SAIRA;
  ctx.textAlign = "right";
  ctx.fillText("Data: CBO & U.S. Treasury FY2026", padX + innerW, 1314);
  ctx.textAlign = "left";
  return cv;
}

// ---------- Mobile Card Sheet & Desktop Direct Download ----------
function clearReadyCard() {
  if (readyCardUrl) {
    URL.revokeObjectURL(readyCardUrl);
    readyCardUrl = null;
  }
  readyCardFile = null;
}

export function resetCardPreview() {
  const img = $("cardPreviewImg");
  if (img) img.removeAttribute("src");
  const dl = $("cardDlFallback");
  if (dl) dl.href = "#";
  clearReadyCard();
}

export async function openMobileCardSheet() {
  flushHash();
  if (!app.lastRun) return;
  if ($("winModal") && $("winModal").classList.contains("show")) {
    closeWinModal();
  }
  const myGen = ++cardGenId;
  await waitCardFonts();
  if (myGen !== cardGenId) return;

  const cv = renderMobileCardCanvas();
  cv.toBlob(blob => {
    if (!blob || myGen !== cardGenId) return;
    clearReadyCard();
    readyCardUrl = URL.createObjectURL(blob);
    readyCardFile = new File([blob], "my-budget-plan.png", { type: "image/png" });

    const img = $("cardPreviewImg");
    if (img) img.src = readyCardUrl;
    const dl = $("cardDlFallback");
    if (dl) dl.href = readyCardUrl;

    let canShare = false;
    try {
      canShare = !!(navigator.share && navigator.canShare && navigator.canShare({ files: [readyCardFile] }));
    } catch (e) {
      canShare = false;
    }

    const shareBtn = $("cardShareBtn");
    const hint = $("cardHint");
    if (canShare) {
      if (shareBtn) shareBtn.style.display = "";
      if (hint) hint.textContent = "Tap \u201CSave to Photos\u201D below and pick Save Image \u2014 or press & hold the card above.";
    } else {
      if (shareBtn) shareBtn.style.display = "none";
      if (hint) hint.textContent = "Press & hold the card above and choose \u201CSave to Photos\u201D to add it to your Camera Roll.";
    }

    openCardModal({
      initialFocusEl: canShare ? shareBtn : $("cardClose"),
      onClose: resetCardPreview
    });
  }, "image/png");
}

export async function downloadPlanCard() {
  flushHash();
  if (!app.lastRun) return;
  if (isMobileView()) {
    openMobileCardSheet();
    return;
  }
  await waitCardFonts();
  const cv = renderDesktopCardCanvas();
  cv.toBlob(blob => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.download = "my-budget-plan.png";
    a.href = url;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, "image/png");
}

export function initCardShareButton() {
  const btn = $("cardShareBtn");
  if (!btn) return;
  btn.addEventListener("click", () => {
    if (!readyCardFile || typeof navigator.share !== "function") return;
    try {
      const p = navigator.share({ files: [readyCardFile] });
      if (p && typeof p.catch === "function") {
        p.catch(err => {
          if (err && err.name === "AbortError") return;
        });
      }
    } catch (err) {
      if (err && err.name === "AbortError") return;
    }
  });
}

export { closeCardModal };
