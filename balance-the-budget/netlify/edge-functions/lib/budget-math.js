// Shared 2027–2036 budget math for Netlify Edge Functions (mirrors index.html)
const YEARS = [2027, 2028, 2029, 2030, 2031, 2032, 2033, 2034, 2035, 2036];
const BASE_DEF = [1890, 2010, 2130, 2240, 2360, 2480, 2620, 2790, 2950, 3100];
const DEBT0 = 31900, GDP0 = 31600, GDP_G = 0.04, RATE = 0.036;
const GDP = YEARS.map((_, i) => GDP0 * Math.pow(1 + GDP_G, i + 1));
const W = (() => {
  const a = YEARS.map((_, i) => Math.pow(1.045, i));
  const s = a.reduce((x, y) => x + y, 0);
  return a.map(x => x / s);
})();

const WT_THR = [26500, 16900, 13900, 7250, 8190];
const BIL_ABOVE = 7250, WT_G = 1.045;

const CHALLENGE_NAMES = {
  stab: "Stabilize Debt",
  noent: "Hands Off Entitlements",
  nomid: "No Middle-Class Tax Hikes",
  notax: "No New Taxes"
};

const OPTS = {
  brk: { s: "rev", sl: { per: 1200, min: -3, max: 5, def: 0 }, t: "Change every income tax bracket" },
  top4: { s: "rev", sl: { per: 300, min: 0, max: 8, def: 0 }, t: "Raise rates on top four brackets" },
  sur: { s: "rev", sl: { per: 560, min: 0, max: 5, def: 0 }, t: "Surtax on high incomes ($100K/$200K+)" },
  cgd: { s: "rev", b: 758, t: "Tax capital gains at death" },
  carry: { s: "rev", b: 280, t: "Carryover basis for inherited assets" },
  cg2: { s: "rev", b: 129, t: "Raise capital gains & dividend rates 2 pts" },
  cint: { s: "rev", b: 197, t: "Tax carried interest as ordinary income" },
  niit: { s: "rev", b: 342, t: "Apply 3.8% investment tax to pass-throughs" },
  item0: { s: "rev", b: 1484, t: "Eliminate itemized deductions" },
  item15: { s: "rev", b: 711, t: "Cap itemized deductions at 15%" },
  char2: { s: "rev", b: 350, t: "Charitable deduction only above 2% of income" },
  ehi50: { s: "rev", b: 1206, t: "Cap tax-free employer health insurance (median)" },
  ehi75: { s: "rev", b: 677, t: "Cap tax-free employer health insurance (75th pct)" },
  hoh: { s: "rev", b: 324, t: "Eliminate head-of-household filing status" },
  bmt: { s: "rev", b: 500, t: "Billionaire minimum income tax (25%)" },
  irs: { s: "rev", b: 100, t: "Restore IRS enforcement funding" },
  ss250: { s: "rev", b: 1893, t: "Apply Social Security tax to all wages above cap" },
  ss90: { s: "rev", b: 800, t: "Raise Social Security cap to 90% of wages" },
  hi: { s: "rev", sl: { per: 1350, min: 0, max: 1, def: 0 }, t: "Raise Medicare payroll tax" },
  pnew: { s: "rev", sl: { per: 1300, min: 0, max: 3, def: 0 }, t: "New payroll tax on all wages" },
  corp: { s: "rev", sl: { per: 140, min: 15, max: 28, def: 21 }, t: "Set corporate tax rate" },
  glob: { s: "rev", b: 468, t: "Tax foreign profits more uniformly" },
  lifo: { s: "rev", b: 95, t: "Repeal LIFO inventory accounting" },
  adv: { s: "rev", b: 180, t: "Spread half of ad costs over 10 years" },
  lihtc: { s: "rev", b: 95, t: "Repeal Low-Income Housing Tax Credit" },
  vat: { s: "rev", sl: { per: 700, min: 0, max: 10, def: 0 }, t: "Value-added tax (broad base)" },
  carb: { s: "rev", b: 981, t: "Carbon tax ($25/ton, rising 5%/yr)" },
  carbg: { s: "rev", b: 689, t: "Carbon tax (gasoline exempt)" },
  ftt: { s: "rev", b: 340, t: "0.01% financial transactions tax" },
  gas: { s: "rev", b: 284, t: "Raise gas tax & index to inflation" },
  alc: { s: "rev", b: 95, t: "Raise & standardize alcohol taxes" },
  tob: { s: "rev", b: 50, t: "Raise tobacco taxes" },
  tar10: { s: "rev", b: 1800, t: "10% tariff on all imports" },
  tar0: { s: "rev", b: -900, t: "Roll back post-2025 tariffs" },
  cpi: { s: "spend", b: 230, t: "Chained CPI for Social Security" },
  fra70: { s: "spend", b: 127, t: "Raise full retirement age to 70" },
  pi50: { s: "spend", b: 212, t: "Slow Social Security growth (top 50%)" },
  pi30: { s: "spend", b: 53, t: "Slow Social Security growth (top 30%)" },
  flat: { s: "spend", b: 324, t: "Flat Social Security benefit (150% poverty)" },
  slg: { s: "rev", b: 158, t: "Cover newly hired state & local workers" },
  ssdi: { s: "spend", b: 59, t: "Tighten SSDI recent-work test" },
  ma10: { s: "spend", b: 524, t: "Cut Medicare Advantage benchmarks 10%" },
  maup: { s: "spend", b: 136, t: "Crack down on Medicare Advantage upcoding" },
  site: { s: "spend", b: 183, t: "Medicare site-neutral payments" },
  partb: { s: "spend", b: 575, t: "Raise Medicare Part B premiums to 35%" },
  medig: { s: "spend", b: 165, t: "Limit Medigap first-dollar coverage" },
  gme: { s: "spend", b: 140, t: "Cap Medicare residency payments" },
  "340b": { s: "spend", b: 101, t: "Cut 340B hospital drug payments" },
  bad: { s: "spend", b: 51, t: "End Medicare bad debt reimbursement" },
  mcap: { s: "spend", b: 500, t: "Per-person caps on Medicaid funding" },
  fmap: { s: "spend", b: 530, t: "Lower Medicaid matching floor to 40%" },
  defx: { s: "spend", sl: { per: 115, min: -20, max: 20, def: 0, neg: 1 }, t: "Change defense budget across the board" },
  mil17: { s: "spend", b: 1145, t: "Shrink active-duty forces 17%" },
  f22: { s: "spend", b: 44, t: "Retire the F-22 fleet" },
  ford: { s: "spend", b: 24, t: "Stop building Ford-class carriers" },
  lrso: { s: "spend", b: 15, t: "Cancel nuclear LRSO weapon" },
  tricare: { s: "spend", b: 15, t: "Add TRICARE for Life enrollment fees" },
  ndd: { s: "spend", sl: { per: 110, min: -20, max: 20, def: 0, neg: 1 }, t: "Change non-defense discretionary spending" },
  aid: { s: "spend", b: 106, t: "Cut international affairs spending 25%" },
  grant: { s: "spend", b: 353, t: "Cut state transportation & education grants" },
  vamt: { s: "spend", b: 511, t: "Means-test VA disability pay" },
  vaiu: { s: "spend", b: 70, t: "End VA unemployability pay at 67+" },
  chain2: { s: "spend", b: 71, t: "Chained CPI for other federal programs" },
  pay: { s: "spend", b: 64, t: "Smaller federal civilian pay raises" },
  fers: { s: "spend", b: 35, t: "Higher federal worker pension contributions" },
  crop: { s: "spend", b: 35, t: "Cut crop insurance subsidies" },
  cdbg: { s: "spend", b: 25, t: "Halve Community Development Block Grants" },
  amc: { s: "spend", b: 10, t: "Eliminate AmeriCorps" },
  gse: { s: "spend", b: 23, t: "Raise Fannie & Freddie fees" },
  ctc: { s: "rev", b: -1100, t: "Restore 2021 expanded child tax credit" },
  nossb: { s: "rev", b: -1500, t: "End income taxes on Social Security" },
  prek: { s: "spend", b: -400, t: "Universal pre-K" },
  leave: { s: "spend", b: -500, t: "12 weeks national paid family leave" },
  infra: { s: "spend", b: -500, t: "Extra $50B/yr for infrastructure" },
  sci: { s: "spend", b: -250, t: "Boost NIH & science funding 25%" },
  aca: { s: "spend", b: -350, t: "Restore enhanced ACA subsidies" },
  dvh: { s: "spend", b: -360, t: "Add dental, vision & hearing to Medicare" },
  ss5: { s: "spend", b: -1100, t: "Raise Social Security benefits 5%" },
  loans: { s: "spend", b: -400, t: "Cancel $10,000 student debt per borrower" },
  l_rates: { s: "rev", b: 2193, t: "Let 2017 income tax rate cuts expire" },
  l_std: { s: "rev", b: 1425, t: "Undo bigger standard deduction" },
  l_ctc: { s: "rev", b: 817, t: "Shrink child tax credit back to $1,000" },
  l_199a: { s: "rev", b: 737, t: "Repeal 20% pass-through deduction" },
  l_estate: { s: "rev", b: 212, t: "Undo 2025 estate tax cut" },
  l_amt: { s: "rev", b: 289, t: "Undo AMT & itemized changes" },
  l_salt: { s: "rev", b: 145, t: "Repeal $40K SALT cap increase" },
  l_saltp: { s: "rev", b: -165, t: "Make $40K SALT cap permanent" },
  l_brk: { s: "rev", b: 246, t: "Repeal tips/overtime/senior/auto breaks" },
  l_brkp: { s: "rev", b: -384, t: "Make tips/overtime/senior/auto breaks permanent" },
  l_bonus: { s: "rev", b: 363, t: "Repeal permanent 100% bonus depreciation" },
  l_rd: { s: "rev", b: 141, t: "Repeal immediate R&D write-off" },
  l_fac: { s: "rev", b: 141, t: "Repeal factory-building write-off" },
  l_facp: { s: "rev", b: -163, t: "Make factory write-off permanent" },
  l_clean: { s: "rev", b: -540, t: "Restore clean energy tax credits" },
  l_mcd: { s: "spend", b: -1102, t: "Reverse 2025 Medicaid & ACA cuts" },
  l_snap: { s: "spend", b: -206, t: "Reverse 2025 SNAP & farm cuts" },
  l_loans: { s: "spend", b: -295, t: "Reverse 2025 student loan changes" },
  l_def: { s: "spend", b: 173, t: "Cancel 2025 extra defense money" },
  l_bord: { s: "spend", b: 176, t: "Cancel 2025 extra border enforcement money" },
  ubi: { s: "spend", sl: { per: 36.3, min: 0, max: 1500, def: 0, neg: 1 }, t: "Universal basic income for every adult" },
  ubiph: { s: "spend", offset: "ubi", t: "Phase UBI out above $75K/$150K" },
  pubopt: { s: "spend", b: 400, t: "ACA government-run public option" },
  cfa: { s: "spend", b: -800, t: "Tuition-free public college" },
  cc: { s: "spend", b: -150, t: "Free community college" },
  pell2: { s: "spend", b: -350, t: "Double maximum Pell Grant" }
};

export function fmtB(b, sign = false) {
  const s = sign && b > 0 ? "+" : (b < 0 ? "−" : "");
  const a = Math.abs(b);
  const t = a >= 1000 ? "$" + (a / 1000).toFixed(a >= 10000 ? 1 : 2) + "T" : "$" + Math.round(a) + "B";
  return s + t;
}

export function scorePlan(raw) {
  const S = {};
  let ch = null;
  let wt = null;

  if (raw) {
    for (const part of raw.split(",")) {
      const [id, v] = part.split("=");
      if (!id) continue;
      if (id === "ch" && CHALLENGE_NAMES[v]) {
        ch = CHALLENGE_NAMES[v];
        continue;
      }
      if (id === "wt" && v) {
        const a = v.split("_").map(Number);
        if (a.length === 4 && a.every(n => !isNaN(n))) {
          wt = {
            thr: Math.max(0, Math.min(WT_THR.length - 1, a[0])),
            rate: Math.max(0, Math.min(8, a[1])),
            sur: Math.max(0, Math.min(5, a[2])),
            av: Math.max(10, Math.min(40, a[3]))
          };
        }
        continue;
      }
      const o = OPTS[id];
      if (!o) continue;
      if (o.sl) {
        const n = parseFloat(v);
        if (!isNaN(n)) S[id] = Math.max(o.sl.min, Math.min(o.sl.max, n));
      } else {
        S[id] = true;
      }
    }
  }

  const nets = {};
  const picks = [];
  const wealthOn = !!(wt && (wt.rate > 0 || wt.sur > 0));

  if (wealthOn) {
    const base = WT_THR[wt.thr];
    const r = wt.rate / 100, s = wt.sur / 100, keep = 1 - wt.av / 100;
    let b = BIL_ABOVE * WT_G, rr = (base - BIL_ABOVE) * WT_G, tot = 0;
    for (let t = 0; t < 10; t++) {
      tot += (b * (r + s) + rr * r) * keep;
      b *= WT_G - (r + s) * keep;
      rr *= WT_G - r * keep;
    }
    const wtAmt = Math.round(tot);
    nets.wt = { x: wtAmt, s: "rev" };
    picks.push({ t: `National wealth tax (${wt.rate}%${wt.sur ? ` / +${wt.sur}% >$1B` : ""})`, x: wtAmt });
  }

  for (const id of Object.keys(S)) {
    const o = OPTS[id];
    if (!o) continue;
    let x = 0;
    if (id === "bmt" && wealthOn) {
      x = 0;
    } else if (id === "ubiph") {
      x = Math.round(0.30 * 36.3 * (S.ubi || 0));
    } else if (o.sl) {
      x = (S[id] - o.sl.def) * o.sl.per;
      if (o.sl.neg) x = -x;
    } else {
      x = o.b;
    }
    if (!x) continue;
    const key = o.offset || id;
    if (!nets[key]) nets[key] = { x: 0, s: o.s };
    nets[key].x += x;
    if (!o.offset) picks.push({ t: o.t, x });
  }

  if (S.ubiph && nets.ubi) {
    const ubiPick = picks.find(p => p.t === OPTS.ubi.t);
    if (ubiPick) ubiPick.x = nets.ubi.x;
  }

  let tot = 0, rev10 = 0, spe10 = 0;
  for (const k of Object.keys(nets)) {
    const x = nets[k].x;
    tot += x;
    if (x > 0) {
      if (nets[k].s === "rev") rev10 += x;
      else spe10 += x;
    }
  }

  const sav = W.map(w => tot * w);
  let cum = 0, d = DEBT0, bd = DEBT0;
  const def = [], debt = [], base = [];
  let totInt = 0;
  for (let i = 0; i < 10; i++) {
    const is = cum * RATE;
    totInt += is;
    const yd = BASE_DEF[i] - sav[i] - is;
    def.push(yd);
    cum += sav[i] + is;
    d += yd;
    bd += BASE_DEF[i];
    debt.push(d);
    base.push(bd);
  }

  const d36 = def[9];
  const g36 = GDP[9];
  const debtPct = (debt[9] / g36) * 100;
  const closed = Math.max(0, ((3100 - d36) / 3100) * 100);
  const mixTot = rev10 + spe10;
  const revPct = mixTot > 0 ? Math.round((rev10 / mixTot) * 100) : 0;
  const spePct = mixTot > 0 ? 100 - revPct : 0;

  picks.sort((a, b) => Math.abs(b.x) - Math.abs(a.x));

  return {
    ch,
    tot,
    totInt,
    d36,
    debtPct,
    closed,
    def,
    rev10,
    spe10,
    revPct,
    spePct,
    mixTot,
    pickCount: picks.length,
    topPicks: picks.slice(0, 4)
  };
}