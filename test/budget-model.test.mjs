// Run with: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as M from "../public/js/budget-model.js";

const { O, BY, PRESETS, CHALLENGES } = M;
const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
const sum = o => Object.values(o).reduce((a, b) => a + b, 0);

// Deterministic random plans, so a failure is reproducible.
function randomPlans(n, seed = 2036) {
  const rnd = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const pick = a => a[Math.floor(rnd() * a.length)];
  return Array.from({ length: n }, () => {
    const S = {};
    for (let i = Math.floor(rnd() * 35); i >= 0; i--) {
      const o = pick(O);
      if (o.type === "wealth") {
        Object.assign(S, { wt_thr: pick([0, 1, 2, 3, 4]), wt_rate: pick([1, 2, 5, 8]), wt_sur: pick([0, 1, 5]), wt_av: pick([10, 20, 40]) });
      } else if (o.type === "slider") {
        const steps = Math.round((o.max - o.min) / o.step);
        S[o.id] = Math.round((o.min + Math.floor(rnd() * (steps + 1)) * o.step) * 10) / 10;
      } else {
        if (o.g) O.forEach(p => { if (p.g === o.g) delete S[p.id]; });
        S[o.id] = true;
      }
    }
    return S;
  });
}
const PLANS = randomPlans(8000);

test("baseline matches CBO's Feb. 2026 outlook: $24.4T in deficits, 120% of GDP", () => {
  assert.equal(M.fmtB(M.BASE_TEN_YR_DEF), "$24.4T");
  assert.equal(M.BASE_DEBT_PCT, 120);
  assert.equal(sum(M.S36) - sum(M.R36), M.BASE_DEF_36);
});

test("page copy states the model's baseline", () => {
  assert.ok(html.includes(`baseline ${M.fmtB(M.BASE_DEF_36)}`));
  assert.ok(html.includes(`baseline ${M.BASE_DEBT_PCT}%`));
  assert.ok(html.includes(`debt climbing to ${M.BASE_DEBT_PCT}% of the economy`));
  assert.ok(html.includes(`debt reaching ${M.BASE_DEBT_PCT}% of GDP`));
  assert.ok(html.includes("$24.4 trillion in deficits over 2027–2036"));
});

test("every card moves the 2036 banner by exactly the figure shown", () => {
  for (const o of O) {
    const S = o.type === "wealth" ? { wt_thr: 1, wt_rate: 2, wt_sur: 1, wt_av: 15 }
      : { [o.id]: o.type === "slider" ? (o.max !== o.def ? o.max : o.min) : true };
    const moved = M.BASE_DEF_36 - M.compute(S).def[9];
    assert.ok(Math.abs(moved - M.effect2036(M.impact(o, S))) < 1e-6, o.id);
  }
});

test("per-unit dollar figures in slider descriptions match the model", () => {
  const unit = { hi: 0.1, ubi: 100 };
  for (const o of O.filter(x => x.type === "slider")) {
    const amt = M.fmt2036(o.per * (unit[o.id] || 1)).replace("−", "");
    assert.ok(o.d.includes(amt), `${o.id}: copy should say ${amt}: "${o.d}"`);
  }
});

test("presets have no conflicts, and the Grand Bargain's mix matches its blurb", () => {
  for (const p of PRESETS) {
    for (const o of O.filter(x => M.isOptionActive(x, p.set))) {
      assert.equal(M.conflictInfo(o, p.set), null, `${p.id}/${o.id}`);
    }
  }
  const b = PRESETS.find(p => p.id === "bargain");
  const plan = M.scorePlan(M.serializePlanParam(b.set));
  const [rev, cut] = b.d.match(/(\d+)\/(\d+)/).slice(1).map(Number);
  assert.ok(Math.abs(plan.revPct - rev) <= 3 && Math.abs(plan.spePct - cut) <= 3, `${plan.revPct}/${plan.spePct}`);
});

test("plans survive a round trip through the share URL", () => {
  for (const S of PLANS) {
    const back = M.parsePlanParam(M.serializePlanParam(S)).S;
    assert.ok(Math.abs(M.compute(back).def[9] - M.compute(S).def[9]) < 1e-6);
  }
});

test("goals and progress never contradict the rounded numbers on screen", () => {
  const stab = CHALLENGES.find(c => c.id === "stab");
  for (const S of PLANS) {
    const r = M.compute(S);
    const d36 = r.def[9];
    assert.equal(stab.check(r, d36, r.debtPct).ok, Math.round(r.debtPct) <= 101);
    assert.equal(M.gapClosedPct(d36) === 100, d36 <= 0);
  }
  assert.equal(M.gapClosedPct(3), 99);
});

test("2036 budget bars show the same gap as the banner", () => {
  for (const S of PLANS) {
    const r = M.compute(S);
    const pos = o => Object.values(o).reduce((a, b) => a + Math.max(0, b), 0);
    if (r.spe36.interest === 0) continue; // interest is clamped at $0 for extreme surpluses
    assert.ok(Math.abs(pos(r.spe36) - pos(r.rev36) - r.def[9]) < 1, M.serializePlanParam(S));
  }
});

test("shared-plan picks: count matches the app, and offsets are netted into their parent", () => {
  for (const S of PLANS.slice(0, 1000)) {
    assert.equal(M.scorePlan(M.serializePlanParam(S)).pickCount, M.totalActive(S));
  }
  const picks = M.rankedPicks({ ubi: 500, ubiph: true });
  assert.equal(picks.length, 1);
  assert.equal(Math.round(picks[0].x), Math.round(M.compute({ ubi: 500, ubiph: true }).tot));
});

test("verdicts don't claim a mixed plan used one side 'alone'", () => {
  for (const S of PLANS) {
    assert.doesNotMatch(M.analystVerdict(S), /\b(taxes|cuts) alone\b/);
  }
});

test("challenges lock what they say they lock", () => {
  const cutsSS = O.filter(o => o.entCut).map(o => o.id);
  for (const id of cutsSS) assert.ok(M.isLocked(BY[id], "noent"), id);
  for (const o of O.filter(x => x.side === "rev" && x.type !== "slider" && x.type !== "wealth" && x.b > 0)) {
    assert.ok(M.isLocked(o, "notax"), o.id);
  }
  const { S } = M.parsePlanParam("ch=notax,vat=10,cpi,corp=28");
  assert.equal(M.compute(S).rev10, 0);
});
