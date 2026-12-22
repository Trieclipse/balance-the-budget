// Accessible focus-trapped modals (#winModal, #cardModal), scroll lock, and Undo #toast.
import {
  BASE_DEF_36, TARGET_YEAR, fmtB, savingsLabel, isDebtStable, gapClosedPct, maxCutsGap, cutEverything
} from "./budget-model.js";
import { app, $, getCardActionLabel } from "./state.js";

const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])'
].join(",");

let activeDialog = null; // { el, prevFocus, onClose }
let modalHooks = { onShare: null, onCard: null, onUnlock: null };
let modalsInitialized = false;

let toastTimer = null;
let currentUndoHandler = null;

function getFocusable(container) {
  if (!container) return [];
  return Array.from(container.querySelectorAll(FOCUSABLE)).filter(el => {
    if (el.hidden) return false;
    const style = window.getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden") return false;
    return el.offsetParent !== null || el.getClientRects().length > 0;
  });
}

function getWinCloseBtn() {
  return $("winClose");
}

function getCardCloseBtn() {
  return $("cardClose");
}

export function openDialog(modalEl, { initialFocusEl = null, onClose = null } = {}) {
  if (!modalEl) return;
  let prevFocus = document.activeElement;
  if (activeDialog && activeDialog.el !== modalEl) {
    // Preserve the original trigger focus when transitioning from one dialog to another (e.g. win -> card)
    prevFocus = activeDialog.prevFocus || prevFocus;
    closeDialog(activeDialog.el, { restoreFocus: false });
  } else if (activeDialog && activeDialog.el === modalEl) {
    prevFocus = activeDialog.prevFocus || prevFocus;
  }

  activeDialog = { el: modalEl, prevFocus, onClose };
  modalEl.setAttribute("aria-hidden", "false");
  modalEl.classList.add("show");
  document.body.classList.add("modal-open");

  const focusables = getFocusable(modalEl);
  const target = (initialFocusEl && focusables.includes(initialFocusEl))
    ? initialFocusEl
    : focusables[0];
  if (target && typeof target.focus === "function") {
    try { target.focus(); } catch (e) {}
  }
}

export function closeDialog(modalEl, { restoreFocus = true } = {}) {
  if (!modalEl || !modalEl.classList.contains("show")) return;
  modalEl.classList.remove("show");
  modalEl.setAttribute("aria-hidden", "true");

  const closing = activeDialog && activeDialog.el === modalEl ? activeDialog : null;
  if (closing) activeDialog = null;

  if (closing && typeof closing.onClose === "function") {
    try { closing.onClose(); } catch (e) {}
  }

  if (!document.querySelector(".modal-backdrop.show")) {
    document.body.classList.remove("modal-open");
  }

  if (restoreFocus && closing && closing.prevFocus && typeof closing.prevFocus.focus === "function") {
    try { closing.prevFocus.focus(); } catch (e) {}
  }
}

export function openCardModal({ initialFocusEl = null, onClose = null } = {}) {
  const modal = $("cardModal");
  if (!modal) return;
  openDialog(modal, {
    initialFocusEl: initialFocusEl || getCardCloseBtn(),
    onClose
  });
}

export function closeCardModal() {
  closeDialog($("cardModal"));
}

export function closeWinModal() {
  closeDialog($("winModal"));
}

export function openWinModal(kind, chObj, run, badges, hooks = {}) {
  const modal = $("winModal");
  if (!modal || !run) return;
  const effectiveHooks = { ...modalHooks, ...hooks };
  modalHooks = effectiveHooks;

  const { r, d36, debtPct, basePct, tr, tot, chResult, totNet } = run;
  const B = badges || run.B || [];
  const baseDefTxt = fmtB(BASE_DEF_36);

  const eyebrow = $("winEyebrow");
  const title = $("winTitle");
  const sub = $("winSub");
  const defeat = kind === "defeat";
  modal.classList.toggle("defeat", defeat);

  if (defeat) {
    const ceiling = maxCutsGap();
    if (eyebrow) eyebrow.textContent = "YOU CUT EVERYTHING";
    if (title) title.textContent = "And It Still Wasn't Enough";
    if (sub) {
      sub.textContent = d36 - ceiling < 1
        ? "You maxed out every spending cut on the menu and closed " + gapClosedPct(d36) + "% of the gap. The other " + fmtB(d36) + " has to come from taxes."
        : "You took a cut from everything on the menu and closed " + gapClosedPct(d36) + "% of the gap. Swap in the bigger version of each one and you'd still be " + fmtB(ceiling) + " short.";
    }
  } else if (kind === "challenge" && chObj) {
    if (eyebrow) eyebrow.textContent = "CHALLENGE COMPLETE";
    if (title) title.textContent = "Challenge Complete: " + chObj.n + "!";
    if (sub) sub.textContent = chObj.goal + " — " + (chResult ? chResult.txt : "Goal met") + ".";
  } else {
    if (eyebrow) eyebrow.textContent = "BUDGET BALANCED";
    if (title) title.textContent = "You Balanced the " + TARGET_YEAR + " Budget!";
    if (sub) {
      sub.textContent = d36 < -0.5
        ? "Your plan closes CBO's " + baseDefTxt + " projected deficit and delivers a " + fmtB(-d36) + " surplus in " + TARGET_YEAR + "."
        : "Your plan closes 100% of CBO's projected " + baseDefTxt + " deficit in " + TARGET_YEAR + ".";
    }
  }

  const defColor = d36 <= 0 ? "var(--green)" : "var(--red)";
  const debtColor = isDebtStable(debtPct) ? "var(--green)" : (debtPct < basePct - 0.5 ? "var(--gold-ink)" : "var(--ink)");
  const savColor = totNet > 0.5 ? "var(--green)" : (totNet < -0.5 ? "var(--red)" : "var(--ink)");

  const statsEl = $("winStats");
  if (statsEl) {
    statsEl.innerHTML =
      '<div class="modal-stat"><div class="k">' + TARGET_YEAR + (d36 <= 0 ? " Surplus" : " Deficit") + '</div><div class="v" style="color:' + defColor + '">' + (d36 <= 0 ? "+" + fmtB(-d36) : fmtB(d36)) + '</div></div>' +
      '<div class="modal-stat"><div class="k">Debt / GDP</div><div class="v" style="color:' + debtColor + '">' + Math.round(debtPct) + '%</div></div>' +
      (defeat
        ? '<div class="modal-stat"><div class="k">Taxes raised</div><div class="v">$0</div></div>'
        : '<div class="modal-stat"><div class="k">' + savingsLabel(totNet) + '</div><div class="v" style="color:' + savColor + '">' + fmtB(Math.abs(totNet)) + '</div></div>');
  }

  const mixEl = $("winMix");
  if (mixEl) {
    const mixStr = tot > 0
      ? '<b style="color:var(--blue)">' + Math.round((r.rev10 / tot) * 100) + '% new revenue</b> · <b style="color:var(--gold-ink)">' + Math.round((r.spe10 / tot) * 100) + '% spending cuts</b>'
      : "No net deficit reduction";
    mixEl.innerHTML =
      '<span>' + mixStr + '</span>' +
      '<span class="pol-badge" style="color:' + tr.color + ';border-color:' + tr.color + '">' + tr.tier + '</span>';
  }

  const badgesEl = $("winBadges");
  if (badgesEl) {
    const earned = defeat ? [] : B.filter(b => b[1]);
    badgesEl.innerHTML = earned.map(b => '<span class="badge got">★ ' + b[0] + '</span>').join("");
  }

  const cardBtn = $("winCardBtn");
  if (cardBtn) cardBtn.textContent = getCardActionLabel();
  const shareBtn = $("winShareBtn");
  if (shareBtn) shareBtn.textContent = defeat ? "Share My Defeat" : "Share Plan";
  const keepBtn = $("winKeepBtn");
  if (keepBtn) keepBtn.textContent = defeat ? "Unlock Taxes" : "Keep Tweaking";

  openDialog(modal, {
    initialFocusEl: $("winKeepBtn") || getWinCloseBtn()
  });
}

export function syncWinBaseline(run) {
  if (!run) {
    app.prevBalanced = false;
    app.prevChWin = false;
    app.prevDefeat = false;
    return;
  }
  app.prevBalanced = run.d36 <= 0;
  app.prevChWin = !!(run.ch && run.chResult && run.chResult.ok);
  app.prevDefeat = isDefeat(run);
}

function isDefeat(run) {
  return !!(run.ch && run.ch.impossible && cutEverything(app.S));
}

export function checkWinState(run, hooks = {}) {
  if (!run) return;
  const nowBalanced = run.d36 <= 0;
  const nowChWin = !!(run.ch && run.chResult && run.chResult.ok);
  const wonCh = !!(run.ch && !app.prevChWin && nowChWin);
  const wonBal = !app.prevBalanced && nowBalanced;
  const nowDefeat = isDefeat(run);
  const lost = nowDefeat && !app.prevDefeat;
  app.prevBalanced = nowBalanced;
  app.prevChWin = nowChWin;
  app.prevDefeat = nowDefeat;
  if (wonCh) {
    openWinModal("challenge", run.ch, run, run.B, hooks);
  } else if (wonBal) {
    openWinModal("balanced", null, run, run.B, hooks);
  } else if (lost) {
    openWinModal("defeat", run.ch, run, run.B, hooks);
  }
}

// ---------- Undo Toast ----------
export function hideToast() {
  clearTimeout(toastTimer);
  toastTimer = null;
  currentUndoHandler = null;
  const toast = $("toast");
  if (toast) toast.classList.remove("show");
}

export function showToast(msg, onUndo = null) {
  const toast = $("toast");
  const msgEl = $("toastMsg");
  const undoBtn = $("toastUndo");
  if (!toast || !msgEl) return;

  msgEl.textContent = msg;
  currentUndoHandler = typeof onUndo === "function" ? onUndo : null;
  if (undoBtn) {
    undoBtn.hidden = !currentUndoHandler;
    undoBtn.style.display = currentUndoHandler ? "" : "none";
  }

  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, 7000);
}

// ---------- Global Modal & Toast Wiring ----------
export function initModals(hooks = {}) {
  modalHooks = { ...modalHooks, ...hooks };
  if (modalsInitialized) return;
  modalsInitialized = true;

  const winClose = getWinCloseBtn();
  if (winClose) winClose.addEventListener("click", closeWinModal);
  const winKeep = $("winKeepBtn");
  if (winKeep) {
    winKeep.addEventListener("click", () => {
      const defeat = $("winModal").classList.contains("defeat");
      closeWinModal();
      if (defeat && typeof modalHooks.onUnlock === "function") modalHooks.onUnlock();
    });
  }

  const winShare = $("winShareBtn");
  if (winShare) {
    winShare.addEventListener("click", () => {
      if (typeof modalHooks.onShare === "function") modalHooks.onShare(winShare);
    });
  }
  const winCard = $("winCardBtn");
  if (winCard) {
    winCard.addEventListener("click", () => {
      if (typeof modalHooks.onCard === "function") modalHooks.onCard();
    });
  }

  const winModal = $("winModal");
  if (winModal) {
    winModal.addEventListener("click", e => {
      if (e.target === winModal) closeWinModal();
    });
  }

  const cardClose = getCardCloseBtn();
  if (cardClose) cardClose.addEventListener("click", closeCardModal);

  const cardModal = $("cardModal");
  if (cardModal) {
    cardModal.addEventListener("click", e => {
      if (e.target === cardModal) closeCardModal();
    });
  }

  const toastUndo = $("toastUndo");
  if (toastUndo) {
    toastUndo.addEventListener("click", () => {
      const fn = currentUndoHandler;
      hideToast();
      if (typeof fn === "function") fn();
    });
  }
  const toastClose = $("toastClose");
  if (toastClose) toastClose.addEventListener("click", hideToast);

  document.addEventListener("keydown", e => {
    if (!activeDialog) return;

    if (e.key === "Escape") {
      e.preventDefault();
      if ($("cardModal") && $("cardModal").classList.contains("show")) {
        closeCardModal();
      } else if ($("winModal") && $("winModal").classList.contains("show")) {
        closeWinModal();
      } else if (activeDialog) {
        closeDialog(activeDialog.el);
      }
      return;
    }

    if (e.key === "Tab") {
      const focusables = getFocusable(activeDialog.el);
      if (!focusables.length) {
        e.preventDefault();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const cur = document.activeElement;
      if (e.shiftKey) {
        if (cur === first || !activeDialog.el.contains(cur)) {
          e.preventDefault();
          last.focus();
        }
      } else {
        if (cur === last || !activeDialog.el.contains(cur)) {
          e.preventDefault();
          first.focus();
        }
      }
    }
  });
}
