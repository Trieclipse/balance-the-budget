// Single-source-of-truth 2027–2036 federal budget model (DOM-free ES module)
// Shared by the browser app (public/js/*) and Cloudflare Worker (worker/og-image.js, worker/og-meta.js).

// ---------- Baseline (CBO Feb. 2026, $ billions) ----------
export const BASE_YEAR = 2026;
export const TARGET_YEAR = 2036;
export const YEARS = [2027, 2028, 2029, 2030, 2031, 2032, 2033, 2034, 2035, 2036];
// CBO's published yearly deficits, FY2027–2036 (via CRFB's Feb. 2026 outlook analysis, Fig. 9). Sums to $24.4T.
export const BASE_DEF = [1887, 2080, 2020, 2201, 2286, 2439, 2781, 2819, 2779, 3115];
export const DEBT0 = 31900;
export const GDP0 = 31600;
export const GDP_G = 0.04;
export const RATE = 0.036;
export const GDP = YEARS.map((_, i) => GDP0 * Math.pow(1 + GDP_G, i + 1));
export const BASE_DEF_36 = BASE_DEF[BASE_DEF.length - 1];
export const BASE_TEN_YR_DEF = BASE_DEF.reduce((a, b) => a + b, 0);
export const BASE_DEBT_36 = DEBT0 + BASE_TEN_YR_DEF;
export const BASE_DEBT_PCT = Math.round((BASE_DEBT_36 / GDP[GDP.length - 1]) * 100);
export const FY26_ACTUALS = {
  rev: 5400,
  spend: 7400,
  deficit: 2000,
  netInterest: 1050,
  defense: 965,
  debt: 32000,
  debtPct: 100
};
// Policy-card bars: the 2036 effect that fills the bar.
export const MAG_MAX = 700;
export const W = (() => {
  const a = YEARS.map((_, i) => Math.pow(1.045, i));
  const s = a.reduce((x, y) => x + y, 0);
  return a.map(x => x / s);
})();

// Rounded 2036 splits. The residual "other" lines make them sum to CBO's $8,301B in revenue and $11,416B in outlays.
export const R36 = { indiv: 4400, payroll: 2600, corp: 500, customs: 300, otherrev: 501 };
export const S36 = { ss: 2800, medicare: 2000, medicaid: 1100, defense: 1300, interest: 2100, other: 2116 };

export const REV_META = {
  indiv: ["Income Tax", "var(--c1)"],
  payroll: ["Payroll", "var(--c2)"],
  corp: ["Corporate", "var(--c3)"],
  customs: ["Tariffs", "var(--c4)"],
  otherrev: ["Other & New Taxes", "var(--c5)"]
};
export const SPE_META = {
  ss: ["Social Security", "var(--s1)"],
  medicare: ["Medicare", "var(--s2)"],
  medicaid: ["Medicaid & ACA", "var(--s4)"],
  defense: ["Defense", "var(--s5)"],
  interest: ["Interest", "var(--s3)"],
  other: ["Everything Else", "var(--s6)"]
};

// ---------- Categories & Sources ----------
export const CATS = [
  { k: "selected", n: "Selected" },
  { k: "top", n: "Top Levers" },
  { k: "indiv", n: "Income Taxes" },
  { k: "payroll", n: "Payroll Taxes" },
  { k: "corp", n: "Business Taxes" },
  { k: "wealth", n: "Wealth Tax" },
  { k: "newtax", n: "New Taxes & Tariffs" },
  { k: "law25", n: "2025 Tax Law" },
  { k: "ss", n: "Social Security" },
  { k: "health", n: "Medicare & Medicaid" },
  { k: "defense", n: "Defense" },
  { k: "other", n: "Other Programs" },
  { k: "big", n: "Big Ideas" },
  { k: "new", n: "Spend More / Cut Taxes" }
];
export const CAT_MAP = Object.fromEntries(CATS.map(c => [c.k, c.n]));

export const SRC_CBO = "CBO, Options for Reducing the Deficit: 2027–2036 (Dec. 2026)";
export const SRC_CBO24 = "CBO, Options for Reducing the Deficit (2024, via CRFB)";
export const SRC_LAW = "CBO via CRFB, enacted 2025 law (2025–34 estimate)";

// ---------- Wealth Tax Model ($B, 2026 levels) ----------
export const WT_THR = [
  { k: "10M", l: "$10M", base: 26500, n: "about 1.5 million" },
  { k: "50M", l: "$50M", base: 16900, n: "about 120,000" },
  { k: "100M", l: "$100M", base: 13900, n: "about 50,000" },
  { k: "1B", l: "$1B", base: 7250, n: "938" },
  { k: "1Bf", l: "$1B, whole fortune", base: 8190, n: "938" }
];
export const BIL_ABOVE = 7250;
export const WT_G = 1.045;

export const WT_PRESETS = [
  { n: "Sanders 2026", d: "5% on billionaires' whole fortunes", thr: 4, rate: 5, sur: 0, av: 10 },
  { n: "Warren 2021", d: "2% above $50M, 3% above $1B", thr: 1, rate: 2, sur: 1, av: 15 },
  { n: "Light Touch", d: "1% above $100M", thr: 2, rate: 1, sur: 0, av: 25 }
];

// ---------- Options ----------
// who: incidence shares across hi (High earners), mid (Middle class), sen (Seniors), corp (Corporations), net (Safety net & public)
// heat: 1-5 political difficulty score (higher = harder to pass Congress)
export const O = [
  // Income taxes
  { id: "brk", c: "indiv", side: "rev", k: "indiv", t: "Change Every Income Tax Bracket", d: "Moves all seven rates (10% to 37%) up or down together. Each point is roughly $233B in 2036.", type: "slider", per: 1467, min: -3, max: 5, step: 1, def: 0, unit: "pts", who: { hi: 0.45, mid: 0.50, sen: 0.05 }, heat: 5, midTax: 1, src: SRC_CBO },
  { id: "top4", c: "indiv", side: "rev", k: "indiv", t: "Raise Rates on the Top Four Brackets (24% and Up)", d: "Hits roughly the top quarter of earners. About $61B per point in 2036.", type: "slider", per: 382, min: 0, max: 8, step: 1, def: 0, unit: "pts", who: { hi: 0.80, mid: 0.20 }, heat: 3, src: SRC_CBO },
  { id: "sur", c: "indiv", side: "rev", k: "indiv", t: "Surtax on Income Above $100K Single / $200K Married", d: "A new flat add-on rate on high incomes. About $96B per point in 2036.", type: "slider", per: 596, min: 0, max: 5, step: 1, def: 0, unit: "pts", who: { hi: 0.75, mid: 0.25 }, heat: 3, src: SRC_CBO },
  { id: "cgd", c: "indiv", g: "basis", side: "rev", k: "indiv", t: "Tax Capital Gains at Death", d: "Ends the 'step-up in basis' that lets unrealized gains escape income tax forever.", b: 758, who: { hi: 0.85, sen: 0.15 }, heat: 4, src: SRC_CBO },
  { id: "carry", c: "indiv", g: "basis", side: "rev", k: "indiv", t: "Carryover Basis for Inherited Assets", d: "Heirs keep the original cost basis and pay tax when they sell. Milder than taxing at death.", b: 280, who: { hi: 0.85, sen: 0.15 }, heat: 3, src: SRC_CBO },
  { id: "cg2", c: "indiv", side: "rev", k: "indiv", t: "Raise Capital Gains and Dividend Rates 2 Points", d: "Top rate goes from 20% to 22%.", b: 129, who: { hi: 0.90, corp: 0.10 }, heat: 2, src: SRC_CBO },
  { id: "cint", c: "indiv", side: "rev", k: "indiv", t: "Tax Carried Interest as Ordinary Income", d: "Taxes profit allocations like carried interest as ordinary compensation. CBO's Dec. 2026 score is much larger than older narrow estimates.", b: 197, who: { hi: 0.95, corp: 0.05 }, heat: 2, src: SRC_CBO },
  { id: "niit", c: "indiv", side: "rev", k: "indiv", t: "Apply the 3.8% Investment Tax to Pass-Through Business Income", d: "Closes a gap that lets active owners of S corporations and partnerships avoid both payroll and investment taxes.", b: 342, who: { hi: 0.80, corp: 0.20 }, heat: 3, src: SRC_CBO },
  { id: "item0", c: "indiv", g: "item", side: "rev", k: "indiv", t: "Eliminate Itemized Deductions", d: "No more deductions for mortgage interest, state and local taxes, or charity, and no more workaround that lets business owners skip the SALT cap. Smaller post-2025 since the bigger standard deduction is now permanent.", b: 1484, who: { hi: 0.65, mid: 0.35 }, heat: 5, midTax: 1, src: SRC_CBO },
  { id: "item15", c: "indiv", g: "item", side: "rev", k: "indiv", t: "Cap the Value of Itemized Deductions at 22%", d: "High earners can still deduct, but each dollar saves at most 22 cents.", b: 711, who: { hi: 0.85, mid: 0.15 }, heat: 3, src: SRC_CBO },
  { id: "char2", c: "indiv", g: "item", side: "rev", k: "indiv", t: "Charitable Deduction Only Above 2% of Income", d: "Keeps the incentive for big gifts, trims small ones.", b: 350, who: { hi: 0.70, mid: 0.20, net: 0.10 }, heat: 2, src: SRC_CBO24 },
  { id: "ehi50", c: "indiv", g: "ehi", side: "rev", k: "indiv", t: "Cap Tax-Free Employer Health Insurance at Median Premium", d: "Premiums above the 50th percentile become taxable starting in 2030.", b: 1206, who: { mid: 0.70, hi: 0.20, corp: 0.10 }, heat: 5, midTax: 1, src: SRC_CBO },
  { id: "ehi75", c: "indiv", g: "ehi", side: "rev", k: "indiv", t: "Cap Tax-Free Employer Health Insurance at 75th Percentile", d: "Only the most generous employer plans are affected.", b: 677, who: { mid: 0.55, hi: 0.35, corp: 0.10 }, heat: 4, midTax: 1, src: SRC_CBO },
  { id: "hoh", c: "indiv", side: "rev", k: "indiv", t: "Eliminate Head-of-Household Filing Status", d: "Single parents would file as singles.", b: 324, who: { mid: 0.60, net: 0.40 }, heat: 4, midTax: 1, src: SRC_CBO },
  { id: "bmt", c: "indiv", side: "rev", k: "indiv", t: "Billionaire Minimum Income Tax (25%, Including Unrealized Gains)", d: "Applies to households worth over $100M.", b: 500, rough: 1, who: { hi: 1 }, heat: 4, src: "Treasury FY2025 Green Book (~$500B)" },
  { id: "irs", c: "indiv", side: "rev", k: "indiv", t: "Restore IRS Enforcement Funding", d: "More audits of high-income filers. Net of the added cost.", b: 100, rough: 1, who: { hi: 0.70, corp: 0.30 }, heat: 3, src: "CBO estimates of IRS funding (net)" },
  // Payroll
  { id: "ss250", c: "payroll", g: "cap", side: "rev", k: "payroll", t: "Apply Social Security Tax to All Wages Above the Cap", d: "Taxes earnings above today's ~$192K cap with no extra benefits earned. Also delays Social Security's 2032 insolvency cliff by ~6 years.", b: 1893, who: { hi: 0.90, corp: 0.10 }, heat: 3, src: SRC_CBO },
  { id: "ss90", c: "payroll", g: "cap", side: "rev", k: "payroll", t: "Raise the Taxable Cap to Cover 90% of Wages", d: "Lifts the cap to roughly $330K, with higher benefits for those who pay.", b: 800, who: { hi: 0.85, corp: 0.15 }, heat: 2, src: SRC_CBO24 },
  { id: "hi", c: "payroll", side: "rev", k: "payroll", t: "Raise the Medicare Payroll Tax", d: "Today 2.9%, split between worker and employer. About $21B per 0.1 point in 2036.", type: "slider", per: 1350, min: 0, max: 1, step: 0.1, def: 0, unit: "pts", who: { mid: 0.55, hi: 0.25, corp: 0.20 }, heat: 4, midTax: 1, src: SRC_CBO24 },
  { id: "pnew", c: "payroll", side: "rev", k: "payroll", t: "New Payroll Tax on All Wages, No Cap", d: "About $214B per point in 2036.", type: "slider", per: 1366, min: 0, max: 3, step: 0.5, def: 0, unit: "pts", who: { mid: 0.55, hi: 0.25, corp: 0.20 }, heat: 5, midTax: 1, src: SRC_CBO },
  // Business
  { id: "corp", c: "corp", side: "rev", k: "corp", t: "Set the Corporate Tax Rate", d: "Currently 21% (it was 35% before 2018). About $22B per point in 2036.", type: "slider", per: 155, min: 15, max: 28, step: 1, def: 21, unit: "%", abs: 1, who: { corp: 0.75, hi: 0.20, mid: 0.05 }, heat: 3, src: SRC_CBO },
  { id: "glob", c: "corp", side: "rev", k: "corp", t: "Tax Foreign Profits More Uniformly", d: "Raises the tax rate on foreign income of U.S. multinationals.", b: 468, who: { corp: 0.85, hi: 0.15 }, heat: 2, src: SRC_CBO },
  { id: "lifo", c: "corp", side: "rev", k: "corp", t: "Repeal LIFO Inventory Accounting", d: "A favorite of oil companies and retailers.", b: 95, who: { corp: 0.90, mid: 0.10 }, heat: 2, src: SRC_CBO },
  { id: "adv", c: "corp", side: "rev", k: "corp", t: "Spread Half of Ad Costs Over 10 Years", d: "Companies deduct advertising more slowly.", b: 180, who: { corp: 1 }, heat: 2, src: SRC_CBO24 },
  { id: "lihtc", c: "corp", side: "rev", k: "corp", t: "Repeal the Low-Income Housing Tax Credit", d: "The main federal subsidy for building affordable rentals.", b: 95, who: { net: 0.60, corp: 0.40 }, heat: 4, src: SRC_CBO },
  // New taxes & tariffs
  { id: "vat", c: "newtax", side: "rev", k: "otherrev", t: "Value-Added Tax (Broad Base)", d: "A national sales-style tax most rich countries use. About $147B per point in 2036.", type: "slider", per: 880, min: 0, max: 10, step: 1, def: 0, unit: "%", who: { mid: 0.60, net: 0.25, hi: 0.15 }, heat: 5, midTax: 1, src: SRC_CBO },
  { id: "carb", c: "newtax", g: "carbon", side: "rev", k: "otherrev", t: "Carbon Tax: $25/Ton, Rising 5% a Year", d: "Prices greenhouse gas emissions. Raises energy costs.", b: 981, who: { mid: 0.50, corp: 0.30, net: 0.20 }, heat: 4, midTax: 1, src: SRC_CBO },
  { id: "carbg", c: "newtax", g: "carbon", side: "rev", k: "otherrev", t: "Carbon Tax: $25/Ton, Rising 5%, Gasoline Exempt", d: "Spares drivers at the pump.", b: 761, who: { corp: 0.45, mid: 0.40, net: 0.15 }, heat: 3, midTax: 1, src: SRC_CBO },
  { id: "ftt", c: "newtax", side: "rev", k: "otherrev", t: "0.01% Tax on Financial Transactions", d: "A penny per $100 of stock, bond and derivative trades.", b: 340, who: { hi: 0.60, corp: 0.35, mid: 0.05 }, heat: 3, src: SRC_CBO },
  { id: "gas", c: "newtax", side: "rev", k: "otherrev", t: "Raise the Gas Tax and Index It to Inflation", d: "The federal gas tax has been 18.4 cents since 1993.", b: 284, who: { mid: 0.70, net: 0.20, corp: 0.10 }, heat: 4, midTax: 1, src: SRC_CBO },
  { id: "alc", c: "newtax", side: "rev", k: "otherrev", t: "Raise and Standardize Alcohol Taxes", d: "Taxes beer, wine and spirits at the same rate per drink.", b: 95, who: { mid: 0.75, net: 0.25 }, heat: 3, midTax: 1, src: SRC_CBO },
  { id: "tob", c: "newtax", side: "rev", k: "otherrev", t: "Raise Tobacco Taxes", d: "Also expected to reduce smoking.", b: 50, who: { mid: 0.50, net: 0.50 }, heat: 2, midTax: 1, src: SRC_CBO },
  { id: "tar10", c: "newtax", g: "tariff", side: "rev", k: "customs", t: "Congress Enacts a 10% Tariff on All Imports", d: "After the Supreme Court struck down IEEPA tariffs in Feb. 2026, this would need a law. Paid mostly by US buyers; estimates vary.", b: 1800, rough: 1, who: { mid: 0.55, corp: 0.25, net: 0.20 }, heat: 4, midTax: 1, src: "Range of Tax Foundation / Yale Budget Lab estimates" },
  { id: "tar0", c: "newtax", g: "tariff", side: "rev", k: "customs", t: "Roll Back Remaining Tariffs Added Since 2025", d: "Returns customs revenue to its pre-2025 level of roughly $80B a year.", b: -900, rough: 1, who: { mid: 0.55, corp: 0.25, net: 0.20 }, heat: 2, src: "Arithmetic on Treasury FY2026 customs receipts" },
  // Social Security
  { id: "cpi", c: "ss", side: "spend", k: "ss", t: "Use 'Chained CPI' for Social Security Raises", d: "A slightly slower inflation measure. Benefits grow a bit less each year.", b: 230, who: { sen: 0.90, net: 0.10 }, heat: 4, entCut: 1, src: SRC_CBO },
  { id: "fra70", c: "ss", side: "spend", k: "ss", t: "Raise the Full Retirement Age to 70", d: "Rises 2 months per year. Big long-run savings, small in the first decade.", b: 127, who: { mid: 0.70, sen: 0.30 }, heat: 5, entCut: 1, src: SRC_CBO },
  { id: "pi50", c: "ss", g: "form", side: "spend", k: "ss", t: "Slow Benefit Growth for the Top Half of Earners", d: "Phased in over 5 years. Closes a large share of Social Security's 75-year shortfall.", b: 212, who: { hi: 0.60, mid: 0.25, sen: 0.15 }, heat: 3, entCut: 1, src: SRC_CBO },
  { id: "pi30", c: "ss", g: "form", side: "spend", k: "ss", t: "Slow Benefit Growth for the Top 30% of Earners", d: "Phased in over 9 years.", b: 53, who: { hi: 0.80, sen: 0.20 }, heat: 2, entCut: 1, src: SRC_CBO },
  { id: "flat", c: "ss", g: "form", side: "spend", k: "ss", t: "Flat Benefit at 150% of the Poverty Line", d: "Turns Social Security into an anti-poverty floor rather than wage replacement.", b: 324, who: { sen: 0.55, mid: 0.35, hi: 0.10 }, heat: 5, entCut: 1, src: SRC_CBO },
  { id: "slg", c: "ss", side: "rev", k: "payroll", t: "Cover Newly Hired State and Local Workers", d: "About a quarter of these workers are outside Social Security today. Brings in payroll tax revenue.", b: 158, who: { mid: 0.60, net: 0.40 }, heat: 2, src: SRC_CBO },
  { id: "ssdi", c: "ss", side: "spend", k: "ss", t: "Tighten the Recent-Work Test for Disability", d: "Applicants must have worked 4 of the last 6 years.", b: 59, who: { net: 0.85, mid: 0.15 }, heat: 3, entCut: 1, src: SRC_CBO },
  // Health
  { id: "ma10", c: "health", g: "ma", side: "spend", k: "medicare", t: "Cut Medicare Advantage Benchmarks 10%", d: "Private Medicare plans get paid less per enrollee.", b: 524, who: { sen: 0.55, corp: 0.45 }, heat: 4, entCut: 1, src: SRC_CBO },
  { id: "maup", c: "health", g: "ma", side: "spend", k: "medicare", t: "Crack Down on Medicare Advantage 'Upcoding'", d: "Raises the adjustment for plans that make patients look sicker on paper.", b: 136, who: { corp: 0.80, sen: 0.20 }, heat: 2, entCut: 1, src: SRC_CBO },
  { id: "site", c: "health", side: "spend", k: "medicare", t: "Site-Neutral Payments", d: "Medicare pays the same for a service whether it's done in a hospital outpatient department or a doctor's office.", b: 183, who: { corp: 0.85, sen: 0.15 }, heat: 2, entCut: 1, src: SRC_CBO },
  { id: "partb", c: "health", side: "spend", k: "medicare", t: "Raise Part B Premiums From 25% to 35% of Costs", d: "Seniors pay more for doctor coverage.", b: 575, who: { sen: 0.95, hi: 0.05 }, heat: 5, entCut: 1, src: SRC_CBO },
  { id: "medig", c: "health", side: "spend", k: "medicare", t: "Limit Medigap First-Dollar Coverage", d: "Supplemental plans can't cover the first $850 of costs.", b: 165, who: { sen: 0.90, corp: 0.10 }, heat: 3, entCut: 1, src: SRC_CBO24 },
  { id: "gme", c: "health", side: "spend", k: "medicare", t: "Turn Medical Residency Payments Into a Capped Grant", d: "Replaces open-ended graduate medical education payments.", b: 140, who: { corp: 0.65, net: 0.35 }, heat: 2, entCut: 1, src: SRC_CBO },
  { id: "340b", c: "health", side: "spend", k: "medicare", t: "Cut 340B Hospital Drug Payments", d: "Pays 340B hospitals less for Part B drugs.", b: 101, who: { corp: 0.60, net: 0.40 }, heat: 3, entCut: 1, src: SRC_CBO },
  { id: "bad", c: "health", side: "spend", k: "medicare", t: "End Medicare Reimbursement of Hospital Bad Debt", d: "", b: 51, who: { corp: 0.75, net: 0.25 }, heat: 2, entCut: 1, src: SRC_CBO },
  { id: "mcap", c: "health", g: "mcd", side: "spend", k: "medicaid", t: "Per-Person Caps on Federal Medicaid Funding", d: "Comes on top of the roughly $1T in Medicaid cuts in the 2025 tax and spending law.", b: 500, who: { net: 0.85, corp: 0.15 }, heat: 5, src: "Between CBO's Dec. 2026 versions: $324B or $729B, depending on how fast the cap grows" },
  { id: "fmap", c: "health", g: "mcd", side: "spend", k: "medicaid", t: "Remove the 50% Floor on Medicaid Matching", d: "Washington covers at least half of every state's costs today. Wealthier states would get a smaller share.", b: 651, who: { net: 0.70, mid: 0.30 }, heat: 4, src: SRC_CBO },
  // Defense
  { id: "defx", c: "defense", side: "spend", k: "defense", t: "Change the Defense Budget Across the Board", d: "Defense will cost about $11.5T over the decade. Each 1% is about $18B in 2036.", type: "slider", per: 115, min: -20, max: 20, step: 1, def: 0, unit: "%", neg: 1, rough: 1, who: { corp: 0.45, net: 0.55 }, heat: 4, src: "Arithmetic on CBO baseline" },
  { id: "mil17", c: "defense", side: "spend", k: "defense", t: "Shrink Active-Duty Forces 17% by 2034", d: "Or find equal savings elsewhere in the Pentagon. Overlaps with the slider above.", b: 1145, who: { net: 0.60, corp: 0.40 }, heat: 5, src: SRC_CBO24 },
  { id: "f22", c: "defense", side: "spend", k: "defense", t: "Retire the F-22 Fleet", d: "", b: 44, who: { corp: 0.70, net: 0.30 }, heat: 2, src: SRC_CBO },
  { id: "ford", c: "defense", side: "spend", k: "defense", t: "Stop Building Ford-Class Carriers After 2030", d: "", b: 24, who: { corp: 0.75, net: 0.25 }, heat: 3, src: SRC_CBO },
  { id: "lrso", c: "defense", side: "spend", k: "defense", t: "Cancel the Nuclear Long-Range Standoff Weapon", d: "", b: 15, who: { corp: 0.80, net: 0.20 }, heat: 2, src: SRC_CBO },
  { id: "tricare", c: "defense", side: "spend", k: "defense", t: "Add TRICARE for Life Enrollment Fees", d: "Military retirees pay modest yearly enrollment fees.", b: 15, who: { sen: 0.80, net: 0.20 }, heat: 4, src: SRC_CBO },
  // Other programs
  { id: "ndd", c: "other", side: "spend", k: "other", t: "Change Non-Defense Discretionary Spending", d: "Everything Congress funds yearly outside defense: NIH, parks, FBI, air traffic control, education grants. About $17B per 1% in 2036.", type: "slider", per: 110, min: -20, max: 20, step: 1, def: 0, unit: "%", neg: 1, rough: 1, who: { net: 0.60, mid: 0.40 }, heat: 4, src: "Arithmetic on CBO baseline" },
  { id: "aid", c: "other", side: "spend", k: "other", t: "Cut International Affairs Spending 25%", d: "Foreign aid is under 1% of the budget, and even smaller after 2025 cuts.", b: 106, who: { net: 1 }, heat: 2, src: SRC_CBO },
  { id: "grant", c: "other", side: "spend", k: "other", t: "Cut Transportation and Education Grants to States by One Third", d: "", b: 353, who: { net: 0.55, mid: 0.45 }, heat: 4, src: SRC_CBO },
  { id: "vamt", c: "other", side: "spend", k: "other", t: "Means-Test VA Disability Pay", d: "Benefits shrink for veterans with high incomes.", b: 511, who: { hi: 0.45, mid: 0.35, net: 0.20 }, heat: 5, src: SRC_CBO },
  { id: "vaiu", c: "other", side: "spend", k: "other", t: "End 'Unemployability' Payments for Veterans 67+", d: "", b: 70, who: { sen: 0.70, net: 0.30 }, heat: 4, src: SRC_CBO24 },
  { id: "chain2", c: "other", side: "spend", k: "other", t: "Chained CPI for Other Federal Programs", d: "Federal pensions, SSI and others, excluding Social Security.", b: 71, who: { sen: 0.50, net: 0.50 }, heat: 3, src: SRC_CBO },
  { id: "pay", c: "other", side: "spend", k: "other", t: "Smaller Raises for Federal Civilian Workers", d: "0.5 points less per year.", b: 48, who: { mid: 0.80, net: 0.20 }, heat: 2, src: SRC_CBO },
  { id: "fers", c: "other", side: "spend", k: "other", t: "Federal Workers Contribute More to Pensions", d: "", b: 35, who: { mid: 0.85, sen: 0.15 }, heat: 2, src: SRC_CBO },
  { id: "crop", c: "other", side: "spend", k: "other", t: "Cut Crop Insurance Premium Subsidies", d: "Federal share drops to 40%.", b: 35, who: { corp: 0.70, mid: 0.30 }, heat: 3, src: SRC_CBO24 },
  { id: "cdbg", c: "other", side: "spend", k: "other", t: "Halve Community Development Block Grants", d: "", b: 25, who: { net: 1 }, heat: 2, src: SRC_CBO24 },
  { id: "amc", c: "other", side: "spend", k: "other", t: "Eliminate AmeriCorps", d: "", b: 10, who: { net: 1 }, heat: 2, src: SRC_CBO },
  { id: "gse", c: "other", side: "spend", k: "other", t: "Raise Fannie Mae and Freddie Mac Fees", d: "", b: 23, who: { mid: 0.75, corp: 0.25 }, heat: 2, src: SRC_CBO },
  // New spending & tax cuts
  { id: "ctc", c: "new", side: "rev", k: "indiv", t: "Bring Back the 2021 Expanded Child Tax Credit", d: "Up to $3,600 per young child, fully refundable. Cut child poverty sharply when it ran.", b: -1100, rough: 1, who: { net: 0.55, mid: 0.45 }, heat: 2, src: "CBO/JCT-based estimates" },
  { id: "nossb", c: "new", side: "rev", k: "indiv", t: "End Income Taxes on Social Security Benefits", d: "Would also speed up the trust funds' depletion.", b: -1500, rough: 1, who: { sen: 0.85, hi: 0.15 }, heat: 1, src: "CRFB estimate" },
  { id: "prek", c: "new", side: "spend", k: "other", t: "Universal Pre-K for 3- and 4-Year-Olds", d: "", b: -400, rough: 1, who: { mid: 0.55, net: 0.45 }, heat: 2, src: "Scaled from CBO score of 2021 proposal" },
  { id: "leave", c: "new", side: "spend", k: "other", t: "12 Weeks of National Paid Family Leave", d: "", b: -500, rough: 1, who: { mid: 0.60, net: 0.40 }, heat: 2, src: "Scaled from CBO score of 2021 proposal" },
  { id: "infra", c: "new", side: "spend", k: "other", t: "Extra $50B a Year for Infrastructure", d: "Roads, bridges, transit, water, broadband.", b: -500, rough: 1, who: { mid: 0.50, net: 0.30, corp: 0.20 }, heat: 1, src: "Arithmetic" },
  { id: "sci", c: "new", side: "spend", k: "other", t: "Boost NIH and Science Funding 25%", d: "", b: -250, rough: 1, who: { net: 0.70, corp: 0.30 }, heat: 1, src: "Arithmetic on current budgets" },
  { id: "aca", c: "new", side: "spend", k: "medicaid", t: "Restore the Enhanced ACA Premium Subsidies", d: "They lapsed at the end of 2025, raising premiums for millions.", b: -350, rough: 1, who: { mid: 0.50, net: 0.50 }, heat: 2, src: "CBO estimate" },
  { id: "dvh", c: "new", side: "spend", k: "medicare", t: "Add Dental, Vision and Hearing to Medicare", d: "", b: -360, rough: 1, who: { sen: 1 }, heat: 1, src: "CBO score of 2021 proposal" },
  { id: "ss5", c: "new", side: "spend", k: "ss", t: "Raise Social Security Benefits 5% Across the Board", d: "", b: -1100, rough: 1, who: { sen: 0.90, net: 0.10 }, heat: 1, src: "Arithmetic on CBO baseline" },
  { id: "loans", c: "new", side: "spend", k: "other", t: "Cancel $10,000 of Student Debt per Borrower", d: "One-time cost. By 2036 you're just paying interest on it.", b: -400, rough: 1, who: { mid: 0.65, net: 0.35 }, heat: 3, src: "CBO estimate of 2022 plan" },
  // Wealth tax (custom panel)
  { id: "wt", c: "wealth", side: "rev", k: "indiv", type: "wealth", t: "National Wealth Tax", d: "A yearly tax on net worth (stocks, businesses, real estate, everything, minus debts) above a threshold. Set the line, the rate, an extra rate on billionaires, and how much wealth you think slips away through avoidance and evasion.", who: { hi: 1 }, heat: 4, src: "Model: Forbes billionaire data and Saez-Zucman tax bases, checked against Tax Foundation and AEI estimates" },
  // 2025 tax law (One Big Beautiful Bill Act)
  { id: "l_rates", c: "law25", side: "rev", k: "indiv", t: "Let the 2017 Income Tax Rate Cuts Expire After All", d: "The 2025 law made them permanent. Undoing it puts the top rate back at 39.6% and raises most brackets a few points.", b: 2193, who: { hi: 0.55, mid: 0.45 }, heat: 5, midTax: 1, src: SRC_LAW },
  { id: "l_std", c: "law25", side: "rev", k: "indiv", t: "Undo the Bigger Standard Deduction", d: "It roughly doubled in 2018 and the 2025 law kept it and raised it.", b: 1425, who: { mid: 0.75, hi: 0.15, net: 0.10 }, heat: 5, midTax: 1, src: SRC_LAW },
  { id: "l_ctc", c: "law25", side: "rev", k: "indiv", t: "Shrink the Child Tax Credit Back to $1,000", d: "The 2025 law set it at $2,200 per child.", b: 817, who: { mid: 0.60, net: 0.40 }, heat: 5, midTax: 1, src: SRC_LAW },
  { id: "l_199a", c: "law25", side: "rev", k: "indiv", t: "Repeal the 20% Pass-Through Business Deduction", d: "Helps owners of partnerships, S corporations and sole proprietorships, mostly higher earners.", b: 737, who: { hi: 0.75, corp: 0.25 }, heat: 3, src: SRC_LAW },
  { id: "l_estate", c: "law25", side: "rev", k: "indiv", t: "Undo the Estate Tax Cut", d: "The law set the exemption at $15M per person.", b: 212, who: { hi: 1 }, heat: 2, src: SRC_LAW },
  { id: "l_amt", c: "law25", side: "rev", k: "indiv", t: "Undo the AMT and Itemized Deduction Changes", d: "", b: 289, who: { hi: 0.80, mid: 0.20 }, heat: 3, src: SRC_LAW },
  { id: "l_salt", c: "law25", g: "salt", side: "rev", k: "indiv", t: "Repeal the SALT Cap Increase", d: "The cap on deducting state and local taxes drops from $40,000 back to $10,000. That happens in 2030 anyway, so by 2036 all that's left is the interest you saved.", b: 145, who: { hi: 0.80, mid: 0.20 }, heat: 3, src: SRC_LAW },
  { id: "l_saltp", c: "law25", g: "salt", side: "rev", k: "indiv", t: "Make the $40,000 SALT Cap Permanent", d: "It's set to fall back to $10,000 after 2029. A big deal in California and New York.", b: -165, who: { hi: 0.80, mid: 0.20 }, heat: 2, src: SRC_LAW },
  { id: "l_brk", c: "law25", g: "breaks", side: "rev", k: "indiv", t: "Repeal Tips, Overtime, Senior and Car-Loan Tax Breaks", d: "All four end after 2028 anyway, so by 2036 all that's left is the interest you saved.", b: 246, who: { mid: 0.65, sen: 0.35 }, heat: 4, midTax: 1, src: SRC_LAW },
  { id: "l_brkp", c: "law25", g: "breaks", side: "rev", k: "indiv", t: "Make Tips, Overtime, Senior and Car-Loan Breaks Permanent", d: "Extra 2036 cost: overtime $26B, seniors $24B, car loans $12B, tips $10B.", b: -384, who: { mid: 0.65, sen: 0.35 }, heat: 1, src: SRC_LAW },
  { id: "l_bonus", c: "law25", side: "rev", k: "corp", t: "Repeal Permanent 100% Bonus Depreciation", d: "Businesses would go back to writing off equipment over several years.", b: 363, who: { corp: 0.85, hi: 0.15 }, heat: 3, src: SRC_LAW },
  { id: "l_rd", c: "law25", side: "rev", k: "corp", t: "Repeal Immediate Write-Off of US Research Costs", d: "", b: 141, who: { corp: 0.90, hi: 0.10 }, heat: 3, src: SRC_LAW },
  { id: "l_fac", c: "law25", g: "fac", side: "rev", k: "corp", t: "Repeal the Factory-Building Write-Off", d: "It ends after 2028 anyway, so almost nothing is left by 2036.", b: 141, who: { corp: 0.90, hi: 0.10 }, heat: 2, src: SRC_LAW },
  { id: "l_facp", c: "law25", g: "fac", side: "rev", k: "corp", t: "Make the Factory-Building Write-Off Permanent", d: "It's set to end after 2028.", b: -163, who: { corp: 0.90, hi: 0.10 }, heat: 1, src: SRC_LAW },
  { id: "l_clean", c: "law25", side: "rev", k: "corp", t: "Restore the Clean Energy Tax Credits", d: "Brings back the EV, solar, wind and battery credits the law repealed or phased out.", b: -540, who: { corp: 0.55, mid: 0.35, net: 0.10 }, heat: 2, src: SRC_LAW },
  { id: "l_mcd", c: "law25", side: "spend", k: "medicaid", t: "Reverse the Law's Medicaid and ACA Cuts", d: "Undoes work requirements, limits on state provider taxes and marketplace changes. CBO expected the cuts to leave about 10 million more people uninsured.", b: -1102, who: { net: 0.90, corp: 0.10 }, heat: 2, src: SRC_LAW },
  { id: "l_snap", c: "law25", side: "spend", k: "other", t: "Reverse the Law's SNAP and Farm Program Cuts", d: "", b: -206, who: { net: 0.90, mid: 0.10 }, heat: 2, src: SRC_LAW },
  { id: "l_loans", c: "law25", side: "spend", k: "other", t: "Reverse the Law's Student Loan Changes", d: "Brings back income-driven plans like SAVE and the older borrowing limits.", b: -295, who: { mid: 0.55, net: 0.45 }, heat: 2, src: SRC_LAW },
  { id: "l_def", c: "law25", side: "spend", k: "defense", t: "Cancel the Law's Extra Defense Money", d: "Shipbuilding, missile defense and munitions. It's one-time money, so by 2036 all that's left is the interest you saved.", b: 173, who: { corp: 0.60, net: 0.40 }, heat: 3, src: SRC_LAW },
  { id: "l_bord", c: "law25", side: "spend", k: "other", t: "Cancel the Law's Extra Border and Immigration Enforcement Money", d: "Border wall, detention and more agents. It's one-time money, so by 2036 all that's left is the interest you saved.", b: 176, who: { net: 1 }, heat: 3, src: SRC_LAW },
  // Big ideas
  { id: "ubi", c: "big", side: "spend", k: "other", t: "Universal Basic Income for Every Adult", d: "A monthly check to all ~265 million adults, raised with inflation. Every $100 a month adds about $571B to the 2036 deficit.", type: "slider", per: 36.3, min: 0, max: 1500, step: 100, def: 0, neg: 1, lab: v => "$" + v.toLocaleString("en-US") + "/mo", rough: 1, who: { mid: 0.45, net: 0.40, sen: 0.15 }, heat: 4, src: "Arithmetic: Census adult population × payment" },
  { id: "ubiph", offset: "ubi", c: "big", side: "spend", k: "other", t: "Phase the UBI Out Above $75K Single / $150K Married", d: "Higher earners pay it back through their taxes, which cuts the cost by roughly 30%. Does nothing unless the UBI slider is above $0.", fn: (S = {}) => Math.round(0.30 * 36.3 * (S.ubi || 0)), rough: 1, who: { hi: 0.80, mid: 0.20 }, heat: 2, src: "Rough share of adults above those incomes" },
  { id: "pubopt", c: "big", side: "spend", k: "medicaid", t: "Add a Government-Run Public Option to the ACA Marketplaces", d: "Pays providers near Medicare rates, so premiums run 7–8% below private plans. That lowers federal premium subsidies, so it actually saves money.", b: 400, rough: 1, who: { corp: 0.75, mid: -0.25 }, heat: 3, src: "Scaled from CBO's 2013 budget option ($158B over 2014–23)" },
  { id: "cfa", c: "big", g: "college", side: "spend", k: "other", t: "Tuition-Free Public College (College for All Act)", d: "Free tuition at public colleges for families under $300K and free community college for everyone. Washington pays at least 80%, states the rest.", b: -800, rough: 1, who: { mid: 0.55, net: 0.45 }, heat: 3, src: "Arithmetic: ~10M full-time public students × average tuition; the bill has no official score" },
  { id: "cc", c: "big", g: "college", side: "spend", k: "other", t: "Free Community College Only", d: "The 2021 American Families Plan version.", b: -150, rough: 1, who: { net: 0.60, mid: 0.40 }, heat: 2, src: "White House 2021 estimate (~$109B), grown to today" },
  { id: "pell2", c: "big", side: "spend", k: "other", t: "Double the Maximum Pell Grant", d: "From $7,395 to about $14,800 a year, so lower-income students can cover living costs too. Part of College for All.", b: -350, rough: 1, who: { net: 0.80, mid: 0.20 }, heat: 2, src: "Arithmetic on current Pell spending (~$30B a year)" }
];

// ---------- When the Savings Arrive ----------
// Yearly savings, 2027–2036 ($ billions), from the same tables as the 10-year scores. Only the shape
// is used: each path is scaled to its policy's 10-year total. Policies without a published path grow
// with the economy (W).
const PATHS = {
  // CBO, Dec. 2026
  brk: [174.7, 248.4, 267.4, 282.9, 295, 306.9, 319.2, 332.3, 346, 360.2],
  top4: [47.5, 62.3, 68.5, 72.8, 76.4, 79.6, 83, 86.9, 91.1, 95.4],
  sur: [66.3, 102.6, 107.4, 114.6, 119.3, 124.5, 129.8, 135.8, 142.1, 148.7],
  cgd: [12.4, 63.9, 65.3, 68.3, 72.8, 78.5, 85.3, 93.4, 103.3, 114.5],
  carry: [3.5, 10.8, 16.2, 21.2, 26.3, 30.3, 35, 40.1, 45.5, 51.5],
  cg2: [2.6, 9.2, 10.2, 13.4, 14.1, 14.6, 15.2, 15.9, 16.5, 17.2],
  cint: [13.4, 18.1, 18.5, 19.1, 19.6, 20.2, 20.8, 21.5, 22.2, 22.9],
  niit: [17.9, 33.7, 33.5, 33.6, 33.5, 34.6, 36, 37.8, 39.7, 41.9],
  item0: [104.9, 151, 156, 137.9, 138.2, 146.3, 152.7, 158.7, 165.3, 172.4],
  item15: [47.3, 71.9, 73.8, 68.1, 67.8, 70.7, 73.5, 76.4, 79.3, 82.4],
  ehi50: [0, 0, 0, 94.3, 141.1, 156.4, 173.6, 192.7, 213, 235.3],
  ehi75: [0, 0, 0, 49.1, 74.7, 84.8, 96.1, 109.2, 123.5, 139.7],
  hoh: [17.9, 26.3, 28.5, 30.9, 32.6, 34.2, 35.9, 37.5, 39.3, 41.2],
  ss250: [54.4, 184.3, 190.1, 194.9, 199.2, 203.7, 208.4, 213.4, 219.4, 225.6],
  pnew: [121, 252.2, 261.2, 270.4, 279.8, 289.4, 299.2, 309.2, 319.7, 330.3],
  corp: [18.1, 30.6, 32.6, 31.9, 31.9, 32.8, 32.9, 32.9, 33, 33],
  glob: [22.6, 45.5, 46.3, 46.9, 47.7, 49.1, 50.6, 51.9, 53, 54.1],
  lifo: [10.1, 20.6, 21, 21, 11.8, 2.3, 1.9, 2, 2, 2.1],
  lihtc: [0.2, 1, 2.6, 4.9, 7.3, 9.9, 12.7, 15.6, 18.6, 21.8],
  vat: [0, 290, 450, 470, 490, 500, 520, 540, 560, 580],
  carb: [53.2, 84.1, 88.2, 93, 97.6, 100.8, 105.4, 111.8, 119.1, 127.3],
  carbg: [41.9, 65.9, 68.9, 72.5, 76, 78, 81.2, 86.2, 91.8, 98.4],
  ftt: [-11.9, 16, 34, 38.1, 39.9, 41.5, 43.2, 44.8, 46.4, 48],
  gas: [16.9, 24.6, 25.8, 27.1, 28.3, 29.6, 30.9, 32.2, 33.5, 34.8],
  alc: [6, 8.4, 8.8, 9.2, 9.5, 9.9, 10.3, 10.6, 11, 11.4],
  tob: [3.2, 4.7, 5.1, 5.2, 5.3, 5.3, 5.3, 5.3, 5.3, 5.2],
  cpi: [0, 4.6, 10.9, 18.4, 25.3, 32.4, 40.5, 48.4, 56, 64.7],
  fra70: [0, 0.1, 0.3, 1, 2.4, 4.8, 12.6, 21.5, 34.4, 50],
  pi50: [0, 0, 2, 4, 9, 16, 25, 37, 51, 68],
  pi30: [0, 0, 0, 1, 2, 4, 6, 9, 13, 18],
  flat: [0, 1, 4, 9, 16, 25, 38, 55, 76, 100],
  slg: [1.4, 4.7, 8.1, 10.8, 14.3, 17.5, 20.6, 24, 26.7, 30.1],
  ssdi: [0, 0.6, 2.1, 3.7, 5.2, 6.7, 8.1, 9.6, 11, 12.3],
  ma10: [0, 0, 18, 51, 63, 67, 84, 79, 72, 89],
  maup: [0, 0, 9, 14, 15, 17, 20, 20, 18, 22],
  site: [0, 10, 14, 17, 18, 20, 24, 25, 25, 30],
  partb: [0, 12, 25, 40, 57, 76, 82, 88, 94, 101],
  gme: [0, 5, 7, 10, 12, 15, 18, 21, 24, 28],
  "340b": [0, 7, 9, 10, 10, 11, 13, 13, 13, 14],
  bad: [0, 2, 3.9, 5.9, 6.4, 6.5, 6.9, 6.6, 6.3, 6.8],
  mcap: [0, 0, 0, 47.5, 55.2, 63.2, 73.8, 84.2, 94.5, 107.7],
  fmap: [0, 61, 63.1, 65.8, 68.8, 71.9, 75.1, 78.3, 81.5, 85],
  f22: [0, 3, 4.5, 5, 5.3, 5.5, 5.5, 5.3, 5, 4.9],
  ford: [0, 0.1, 0.6, 1.2, 1.9, 2.8, 3.9, 4.7, 4.7, 4.5],
  lrso: [0, 0.7, 1.4, 1.9, 2.4, 2.7, 2.5, 1.9, 1.1, 0.6],
  tricare: [0, 0, 1.2, 1.7, 1.8, 1.9, 2.1, 2.1, 2.3, 2.3],
  aid: [0, 4, 8, 11, 12, 13, 14, 14, 15, 15],
  grant: [0, 13, 31, 38, 41, 43, 45, 46, 48, 49],
  vamt: [0, 40, 47, 54, 56, 58, 65, 63, 60, 68],
  pay: [0, 0.7, 1.7, 2.8, 3.9, 5.1, 6.4, 7.7, 9.1, 10.5],
  fers: [1.2, 2.4, 3.5, 4.5, 4.4, 4.2, 4, 3.9, 3.7, 3.5],
  amc: [0, 0.2, 0.8, 1.1, 1.2, 1.3, 1.3, 1.4, 1.5, 1.5],
  gse: [0, 0, 0.6, 0.9, 1.3, 1.7, 3.8, 4.2, 4.9, 5.6],
  // CBO, Dec. 2024 (2025–2034, shifted to start in 2027)
  char2: [3.6, 21.3, 34.2, 36, 37.7, 39.4, 41.1, 42.9, 44.8, 46.6],
  ss90: [22.5, 72.3, 73.9, 75.3, 77, 78.9, 80.2, 81.4, 82.5, 83.6],
  adv: [16.1, 26.5, 25, 22.9, 20.6, 18.3, 15.9, 13.3, 10.7, 7.9],
  medig: [0, 0, 0, 11, 15, 16, 17, 18, 19, 20],
  mil17: [0, 15, 38, 64, 93, 125, 143, 153, 161, 167],
  vaiu: [0, 4.3, 6.1, 7, 6, 6.9, 7.1, 7.4, 8.3, 8],
  crop: [1.7, 4.9, 4.9, 4.9, 5, 5, 5, 5.1, 5.1, 5.1],
  cdbg: [0, 0.4, 2.7, 5.6, 7.6, 9, 9.9, 10.2, 10.5, 10.8],
  // 2025 law. Breaks that expire: JCT's yearly figures for the House version, or the legal end date (SALT).
  l_brk: [76.8, 78.4, 40.8, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1],
  l_fac: [34.6, 34.2, 28.7, 18.5, 6.9, 0.6, -3.5, -4.8, -4.8, -4.8],
  l_salt: [1, 1.01, 1.02, 0.5, 0, 0, 0, 0, 0, 0],
  // Extending them costs nothing until the current end date.
  l_brkp: [0, 0, 0.5, 1, 1.045, 1.09, 1.14, 1.19, 1.25, 1.3],
  l_facp: [0, 0, 0.5, 1, 1.045, 1.09, 1.14, 1.19, 1.25, 1.3],
  l_saltp: [0, 0, 0, 0.5, 1, 1.045, 1.09, 1.14, 1.19, 1.25],
  // One-time money, assumed spent by the early 2030s.
  l_def: [30, 26, 20, 13, 7, 4, 0, 0, 0, 0],
  l_bord: [30, 26, 20, 13, 7, 4, 0, 0, 0, 0],
  // A one-time cost, and a flat $50B a year.
  loans: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  infra: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
};
PATHS.chain2 = PATHS.cpi; // CBO scored chained CPI once for all programs

function toShares(a) {
  const s = a.reduce((x, y) => x + y, 0);
  return a.map(x => x / s);
}
const SHAPES = Object.fromEntries(Object.entries(PATHS).map(([k, a]) => [k, toShares(a)]));

// Share of a policy's 10-year total that lands in each year.
export function shapeOf(o, S = {}) {
  if (o.type === "wealth" && wealthOn(S)) return toShares(wealthCalc(S).yrs);
  return SHAPES[o.offset || o.id] || W;
}

export const BY = {};
O.forEach(o => {
  BY[o.id] = o;
});

// ---------- Presets ----------
export const PRESETS = [
  {
    id: "bargain",
    n: "Bipartisan Grand Bargain",
    d: "A roughly 60/40 revenue and spending deal inspired by Simpson-Bowles and CRFB frameworks.",
    set: { top4: 2, item15: true, ehi75: true, niit: true, corp: 25, carb: true, ss90: true, cpi: true, pi50: true, fra70: true, ma10: true, site: true, partb: true, defx: -5, ndd: -5, chain2: true }
  },
  {
    id: "repeal25",
    n: "Repeal the 2025 Law",
    d: "Undoes the major tax cuts, spending cuts, and new outlays of the 2025 One Big Beautiful Bill Act.",
    set: { l_rates: true, l_std: true, l_ctc: true, l_199a: true, l_estate: true, l_amt: true, l_salt: true, l_brk: true, l_bonus: true, l_rd: true, l_fac: true, l_clean: true, l_mcd: true, l_snap: true, l_loans: true, l_def: true, l_bord: true }
  },
  {
    id: "cuts",
    n: "Spending Cuts Only",
    d: "Zero tax hikes—deep cuts across entitlements, defense, and discretionary programs.",
    set: { cpi: true, fra70: true, pi50: true, ssdi: true, ma10: true, site: true, partb: true, medig: true, gme: true, "340b": true, bad: true, mcap: true, defx: -15, ndd: -20, vamt: true, chain2: true, pay: true, fers: true, crop: true, l_bord: true }
  },
  {
    id: "prog",
    n: "Progressive Tax & Invest",
    d: "Taxes wealth, corporations, and top earners to fund health, family, and education investments.",
    set: { wt_thr: 1, wt_rate: 2, wt_sur: 1, wt_av: 15, top4: 3, cgd: true, cint: true, niit: true, ss250: true, corp: 28, glob: true, ftt: true, carb: true, l_199a: true, l_estate: true, defx: -10, pubopt: true, l_mcd: true, l_snap: true, l_clean: true, ctc: true, prek: true, leave: true, aca: true, dvh: true, cc: true, pell2: true }
  },
  {
    id: "pop",
    n: "Populist Wish List",
    d: "Says yes to popular tax breaks and benefit boosts, partially offset by tariffs.",
    set: { nossb: true, l_saltp: true, l_brkp: true, ss5: true, ctc: true, ubi: 500, ubiph: true, loans: true, aca: true, infra: true, tar10: true }
  }
];

// ---------- Formatting & Phrasing Helpers ----------
export function fmtB(b, sign = false) {
  const a = Math.abs(b);
  if (a < 0.5) return "$0B";
  const s = sign && b > 0 ? "+" : (b < 0 ? "−" : "");
  const t = a >= 1000
    ? "$" + (a / 1000).toFixed(a >= 10000 ? 1 : 2) + "T"
    : "$" + Math.round(a) + "B";
  return s + t;
}

// What a 10-year total does to the 2036 deficit when it follows the given yearly shape: that
// year's savings plus the interest avoided thanks to the earlier ones.
function atYear10(shape) {
  const p = savingsPath(shape);
  return p.sav[9] + p.intSav[9];
}
// The same for a policy that simply grows with the economy.
export const Y36_PER_10YR = atYear10(W);

function fmtRoundT(b) {
  return "$" + Math.round(b / 1000) + "T";
}

// Policy-menu figures show each policy's effect on the 2036 deficit, including the interest it
// saves along the way. compute() adds up the same yearly paths, so this is exactly how far the
// 2036 Deficit banner moves when the policy is toggled.
export function effect2036(o, b10, S = {}) {
  return b10 * atYear10(shapeOf(o, S));
}

export function fmt2036(b, sign = false) {
  const a = Math.abs(b);
  if (a < 0.05) return "$0B";
  const s = sign && b > 0 ? "+" : (b < 0 ? "−" : "");
  let t;
  if (a >= 999.5) t = "$" + (a / 1000).toFixed(2) + "T";
  else if (a < 9.95) t = "$" + a.toFixed(1).replace(/\.0$/, "") + "B";
  else t = "$" + Math.round(a) + "B";
  return s + t;
}

// Goals and badges are judged on the same rounded figures the user sees on screen, so a
// scoreboard reading "101%" always meets a "≤ 101%" target.
export const STABLE_DEBT_PCT = 101;

export function isDebtStable(debtPct) {
  return Math.round(debtPct) <= STABLE_DEBT_PCT;
}

// Whole-number share of the 2036 gap closed. Only a balanced budget reads as 100%.
export function gapClosedPct(d36) {
  if (d36 <= 0) return 100;
  return Math.max(0, Math.min(99, Math.round(((BASE_DEF_36 - d36) / BASE_DEF_36) * 100)));
}

export function savingsLabel(totNet, upper = false) {
  if (totNet < -0.5) return upper ? "10-YR ADDED COST" : "10-yr added cost";
  return upper ? "10-YR SAVINGS" : "10-yr savings";
}

export function interestSublabel(totInt, compact = false) {
  if (totInt > 0.5) {
    return compact
      ? "incl. " + fmtB(totInt) + " less int."
      : "incl. " + fmtB(totInt) + " less interest";
  }
  if (totInt < -0.5) {
    return compact
      ? "incl. " + fmtB(-totInt) + " more int."
      : "incl. " + fmtB(-totInt) + " more interest";
  }
  return compact ? "incl. $0B int." : "incl. $0B interest";
}

// ---------- Wealth Tax Helpers ----------
export function wState(S = {}) {
  return {
    thr: S.wt_thr !== undefined ? S.wt_thr : 1,
    rate: S.wt_rate || 0,
    sur: S.wt_sur || 0,
    av: S.wt_av !== undefined ? S.wt_av : 20
  };
}

export function wealthCalc(S = {}) {
  const w = wState(S);
  const T = WT_THR[w.thr];
  const r = w.rate / 100;
  const s = w.sur / 100;
  const keep = 1 - w.av / 100;
  let b = BIL_ABOVE * WT_G;
  let rr = (T.base - BIL_ABOVE) * WT_G;
  let tot = 0;
  const yrs = [];
  for (let t = 0; t < 10; t++) {
    const pay = (b * (r + s) + rr * r) * keep;
    yrs.push(pay);
    tot += pay;
    b *= WT_G - (r + s) * keep;
    rr *= WT_G - r * keep;
  }
  return { tot, first: yrs[0], yrs, T, w };
}

export function wealthOn(S = {}) {
  const w = wState(S);
  return w.rate > 0 || w.sur > 0;
}

// ---------- Potential, Impact & Activity ----------
const SS_CUTS = ["cpi", "fra70", "pi50", "pi30", "flat"];
const NDD_CUTS = ["aid", "grant", "cdbg", "amc"];

export function potential(o, S = {}) {
  return o.fn ? o.fn(S) : o.b;
}

export function impact(o, S = {}) {
  if (o.type === "wealth") return wealthOn(S) ? Math.round(wealthCalc(S).tot) : 0;
  if (o.id === "bmt" && S.bmt && wealthOn(S)) return 0;
  if (o.id === "pell2" && S.pell2 && S.cfa) return 0;
  if (o.id === "l_ctc" && S.l_ctc && S.ctc) return 0;
  if (o.id === "ss5" && S.ss5 && SS_CUTS.some(k => S[k])) return 0;
  if (o.id === "l_mcd" && S.l_mcd && (S.mcap || S.fmap)) return 0;
  if ((o.id === "l_salt" || o.id === "l_saltp") && S[o.id] && S.item0) return 0;
  if (o.fn) return S[o.id] ? o.fn(S) : 0;
  if (o.type === "slider") {
    const v = S[o.id] !== undefined ? S[o.id] : o.def;
    let x = (v - o.def) * o.per;
    if (o.neg) x = -x;
    return x;
  }
  return S[o.id] ? o.b : 0;
}

export function isOptionActive(o, S = {}) {
  if (o.type === "wealth") return wealthOn(S);
  if (o.type === "slider") return (S[o.id] !== undefined ? S[o.id] : o.def) !== o.def;
  return !!S[o.id];
}

export function totalActive(S = {}) {
  let n = 0;
  for (let i = 0; i < O.length; i++) {
    if (isOptionActive(O[i], S)) n++;
  }
  return n;
}

export function isOptionSuppressed(o, S = {}) {
  if (!o || o.type === "wealth" || o.type === "slider") return false;
  if (o.id === "bmt" && wealthOn(S)) return true;
  if (!S[o.id]) return false;
  return impact(o, S) === 0 && potential(o, S) !== 0;
}

export function getSuppressionReason(o, S = {}) {
  if (!isOptionSuppressed(o, S)) return "";
  if (o.id === "bmt" && wealthOn(S)) {
    return "Not counted while a wealth tax is active, since both hit the same households.";
  }
  const cf = conflictInfo(o, S);
  if (cf && cf.msg) return cf.msg;
  return "Not counted because another active option supersedes it.";
}

// Idle wealth tax stand-in, about what a 1–2% tax raises over 10 years.
const WEALTH_IDLE = 3000;

// Size of a policy's 2036 effect, for card bars and sorting.
export function optionMagnitude(o, S = {}) {
  let x;
  if (o.type === "wealth") x = wealthOn(S) ? impact(o, S) : WEALTH_IDLE;
  else if (o.type === "slider") {
    x = isOptionActive(o, S) ? impact(o, S) : Math.max(Math.abs(o.max - o.def), Math.abs(o.min - o.def)) * o.per;
  } else x = potential(o, S) || 0;
  return Math.abs(effect2036(o, x, S));
}

// The most a policy can take off the 2036 deficit.
export function topLeverPotential(o, S = {}) {
  if (!o || o.fn) return 0;
  if (o.type === "wealth") {
    return Math.max(effect2036(o, WEALTH_IDLE), wealthOn(S) ? effect2036(o, impact(o, S), S) : 0);
  }
  const x = o.type !== "slider" ? o.b || 0 : (o.neg ? o.def - o.min : o.max - o.def) * o.per;
  return Math.max(0, effect2036(o, x, S));
}

export const TOP_LEVER_2036 = 150;

export function isTopLever(o, S = {}) {
  return topLeverPotential(o, S) > TOP_LEVER_2036;
}

export function magScale(mag, maxMag = MAG_MAX) {
  if (mag <= 0 || maxMag <= 0) return 0;
  return Math.min(100, Math.max(4, Math.round(Math.sqrt(Math.min(mag, maxMag) / maxMag) * 100)));
}

export function netImpacts(S = {}) {
  const n = {};
  O.forEach(o => {
    const x = impact(o, S);
    if (!x) return;
    const k = o.offset || o.id;
    n[k] = (n[k] || 0) + x;
  });
  return n;
}

// ---------- Challenges (Hard-Locked) ----------
export const CHALLENGES = [
  {
    id: "stab",
    n: "Stabilize Debt",
    goal: "Keep 2036 Debt/GDP ≤ 101%",
    desc: "All options open. Stop the debt from growing faster than the economy.",
    lock: () => false,
    check: (r, d36, debtPct) => ({
      ok: isDebtStable(debtPct),
      txt: "2036 Debt/GDP: " + Math.round(debtPct) + "% (target ≤ 101%)"
    })
  },
  {
    id: "noent",
    n: "Hands Off Entitlements",
    goal: "Balance by 2036 with no Social Security or Medicare cuts",
    desc: "All Social Security and Medicare benefit/spending cuts are locked.",
    lock: o => !!o.entCut,
    check: (r, d36) => ({
      ok: d36 <= 0,
      txt: d36 <= 0 ? "Balanced! 2036 surplus " + fmtB(-d36) : "2036 gap left: " + fmtB(d36) + " (target $0)"
    })
  },
  {
    id: "nomid",
    n: "No Middle-Class Tax Hikes",
    goal: "Balance by 2036 without broad middle-class taxes",
    desc: "Broad tax brackets, VAT, new payroll taxes, gas/carbon/tariff hikes, and 2025 middle-class repeals are locked.",
    lock: o => !!o.midTax,
    sliderMax: o => (o.id === "brk" ? 0 : null),
    check: (r, d36) => ({
      ok: d36 <= 0,
      txt: d36 <= 0 ? "Balanced! 2036 surplus " + fmtB(-d36) : "2036 gap left: " + fmtB(d36) + " (target $0)"
    })
  },
  {
    id: "notax",
    n: "No New Taxes",
    impossible: true,
    goal: "Balance by 2036 using spending cuts only. Spoiler: you can't.",
    get desc() {
      return "Max out every cut on the menu and you're still " + fmtB(maxCutsGap()) + " short. Go ahead, try it.";
    },
    lock: (o, S = {}) =>
      o.type === "wealth" ||
      (o.side === "rev" &&
        ((o.type !== "slider" && potential(o, S) > 0) ||
          (o.type === "slider" && o.id !== "brk" && o.id !== "corp"))),
    sliderMax: o => (o.id === "brk" || o.id === "corp" ? o.def : null),
    check: (r, d36) => ({
      ok: d36 <= 0,
      txt: d36 <= 0 ? "Balanced! 2036 surplus " + fmtB(-d36) : "2036 gap left: " + fmtB(d36)
    })
  }
];

// 10-year savings (policy plus the interest it avoids) that zero out the 2036 deficit, for a plan
// that draws evenly on everything here that cuts the deficit. It's about what the "10-yr savings"
// box reads at balance: slow-building plans need a bit less, quick ones a bit more.
export const SAVINGS_TO_BALANCE = (() => {
  const yearly = YEARS.map(() => 0);
  O.forEach(o => {
    const x = topLeverPotential(o);
    if (!x || (o.g && O.some(p => p.g === o.g && topLeverPotential(p) > x))) return;
    const shape = shapeOf(o);
    shape.forEach((w, i) => { yearly[i] += (x / atYear10(shape)) * w; });
  });
  const p = savingsPath(yearly);
  const total = [...p.sav, ...p.intSav].reduce((a, b) => a + b, 0);
  return (total * BASE_DEF_36) / (p.sav[9] + p.intSav[9]);
})();

// ---------- "No New Taxes" Ceiling ----------
const CUTS = O.filter(o => o.side === "spend" && topLeverPotential(o) > 0);

// The 2036 deficit left after the biggest version of every spending cut.
export function maxCutsGap() {
  const S = {};
  CUTS.forEach(o => {
    const rival = o.g && CUTS.find(p => p.g === o.g && S[p.id]);
    if (rival && topLeverPotential(rival) >= topLeverPotential(o)) return;
    if (rival) delete S[rival.id];
    S[o.id] = o.type === "slider" ? o.min : true;
  });
  return compute(S).def[9];
}

// True once nothing is left to cut: every cut picked (one from each Pick One group), sliders at
// their lowest, and nothing in the plan adding to the deficit.
export function cutEverything(S = {}) {
  return CUTS.every(o => o.type === "slider" ? S[o.id] === o.min : S[o.id] || (o.g && CUTS.some(p => p.g === o.g && S[p.id]))) &&
    Object.values(netImpacts(S)).every(x => x > 0);
}

export function activeCh(curCh) {
  return curCh ? CHALLENGES.find(c => c.id === curCh) || null : null;
}

export function isLocked(o, curCh, S = {}) {
  const ch = activeCh(curCh);
  if (!ch) return false;
  if (ch.sliderMax && ch.sliderMax(o) !== null) return false; // slider is capped rather than fully locked
  return ch.lock(o, S);
}

export function effSliderMax(o, curCh) {
  const ch = activeCh(curCh);
  if (ch && ch.sliderMax) {
    const m = ch.sliderMax(o);
    if (m !== null) return m;
  }
  return o.max;
}

export function enforceChallenge(S, curCh) {
  const ch = activeCh(curCh);
  if (!ch) return { cleared: 0, msg: "" };
  let cleared = 0;
  if (isLocked(BY.wt, curCh, S) && wealthOn(S)) {
    S.wt_rate = 0;
    S.wt_sur = 0;
    cleared++;
  }
  O.forEach(o => {
    if (o.type === "wealth") return;
    if (isLocked(o, curCh, S)) {
      if (o.type === "slider") {
        if (S[o.id] !== undefined && S[o.id] !== o.def) {
          S[o.id] = o.def;
          cleared++;
        }
      } else if (S[o.id]) {
        delete S[o.id];
        cleared++;
      }
    } else if (o.type === "slider") {
      const mx = effSliderMax(o, curCh);
      if (S[o.id] !== undefined && S[o.id] > mx) {
        S[o.id] = mx;
        cleared++;
      }
    }
  });
  const msg = cleared
    ? cleared + " conflicting option" + (cleared > 1 ? "s were" : " was") + " reset to match this challenge."
    : "";
  return { cleared, msg };
}

// ---------- Conflict & Overlap Detection ----------
export function conflictInfo(o, S = {}) {
  const id = o.id;
  // Hard cross-tab contradictions (disabled with gold warning)
  if (id === "ctc" && S.l_ctc) return { block: true, msg: 'Disabled while "Shrink the Child Tax Credit Back to $1,000" is selected.' };
  if (id === "l_ctc" && S.ctc) return { block: true, msg: 'Disabled while "Bring Back the 2021 Expanded Child Tax Credit" is selected.' };
  if (id === "ss5" && SS_CUTS.some(k => S[k])) return { block: true, msg: "Disabled while a Social Security benefit reduction is selected." };
  if (SS_CUTS.includes(id) && S.ss5) return { block: true, msg: 'Disabled while "Raise Social Security Benefits 5% Across the Board" is selected.' };
  if (id === "l_mcd" && (S.mcap || S.fmap)) return { block: true, msg: "Disabled while new federal Medicaid cuts are selected." };
  if ((id === "mcap" || id === "fmap") && S.l_mcd) return { block: true, msg: 'Disabled while "Reverse the Law\'s Medicaid and ACA Cuts" is selected.' };
  if ((id === "l_salt" || id === "l_saltp") && S.item0) return { block: true, msg: 'Disabled while "Eliminate Itemized Deductions" is selected.' };
  if (id === "item0" && (S.l_salt || S.l_saltp)) {
    return {
      block: true,
      msg: S.l_saltp
        ? 'Disabled while "Make the $40,000 SALT Cap Permanent" is selected.'
        : 'Disabled while "Repeal the SALT Cap Increase" is selected.'
    };
  }
  // Pick One groups: whichever is selected locks the rest
  const peer = o.g && !S[id] && O.find(p => p.g === o.g && S[p.id]);
  if (peer) return { block: true, msg: `Disabled while "${peer.t}" is selected.` };
  // Duplicated / subsumed options (not double-counted)
  if (id === "bmt" && wealthOn(S)) return { block: false, msg: "Not counted while a wealth tax is set, since both hit the same people." };
  if (id === "pell2" && S.cfa) return { block: true, msg: 'Already included in "Tuition-Free Public College (College for All Act)," so disabled to avoid double-counting.' };
  if (id === "cfa" && S.pell2) return { block: true, msg: 'Disabled while "Double the Maximum Pell Grant" is selected (College for All already includes doubling Pell).' };
  // Non-blocking overlap / baseline-interaction warnings
  if (id === "l_rates" && (S.brk || 0) < 0) return { block: false, msg: "Contradiction note: Letting the 2017 cuts expire raises brackets while your Income Tax Bracket slider lowers them." };
  if (id === "l_rates" && ((S.brk || 0) > 0 || (S.top4 || 0) > 0)) return { block: false, msg: "Overlap note: Stacking with bracket sliders may double-count top-rate changes." };
  if ((id === "brk" || id === "top4") && S.l_rates && isOptionActive(o, S)) {
    return {
      block: false,
      msg: id === "brk" && (S.brk || 0) < 0
        ? "Contradiction note: Conflicts with letting the 2017 income tax rate cuts expire."
        : "Overlap note: Stacking with letting the 2017 rate cuts expire may double-count top-rate changes."
    };
  }
  if ((id === "item0" || id === "item15") && S.l_std) return { block: false, msg: "Baseline note: Undoing the bigger standard deduction increases itemizing, so actual savings would be larger than shown." };
  if (id === "l_std" && (S.item0 || S.item15)) return { block: false, msg: "Baseline note: Interacts with your itemized deduction changes, which were scored assuming the bigger standard deduction stays." };
  if (id === "l_amt" && S.item0) return { block: false, msg: "Overlap note: Eliminating itemized deductions overlaps with undoing the 2025 itemized deduction changes." };
  if (id === "item0" && S.l_amt) return { block: false, msg: 'Overlap note: Overlaps with "Undo the AMT and Itemized Deduction Changes."' };
  if ((id === "l_salt" || id === "l_saltp") && S.item15) return { block: false, msg: "Interaction note: Capping itemized deductions at 22% shrinks the revenue impact of changing the SALT cap." };
  if (id === "item15" && (S.l_salt || S.l_saltp)) return { block: false, msg: "Interaction note: Changing the SALT cap alters the base affected by the 22% itemized deduction cap." };
  if (id === "l_def" && (S.defx || 0) < 0) return { block: false, msg: "Overlap note: Overlaps slightly (~1.5%) with your across-the-board defense cut, since the 2025 law's funding is already in the baseline." };
  if (id === "l_def" && (S.defx || 0) > 0) return { block: false, msg: "Contradiction note: Canceling the 2025 law's extra defense money pulls in the opposite direction of your defense budget increase." };
  if (id === "mil17" && (S.defx || 0) < 0) return { block: false, msg: "Overlap note: Shrinking active-duty forces overlaps with your across-the-board defense cut." };
  if (id === "mil17" && (S.defx || 0) > 0) return { block: false, msg: "Contradiction note: Shrinking active-duty forces pulls in the opposite direction of your defense budget increase." };
  if (id === "defx" && S.mil17 && (S.defx || 0) < 0) return { block: false, msg: "Overlap note: Shrinking active-duty forces overlaps with your across-the-board defense cut." };
  if (id === "defx" && S.mil17 && (S.defx || 0) > 0) return { block: false, msg: "Contradiction note: Shrinking active-duty forces pulls in the opposite direction of your defense budget increase." };
  if (id === "defx" && S.l_def && (S.defx || 0) < 0) return { block: false, msg: 'Overlap note: Overlaps slightly (~1.5%) with "Cancel the Law\'s Extra Defense Money."' };
  if (id === "defx" && S.l_def && (S.defx || 0) > 0) return { block: false, msg: 'Contradiction note: Raising defense across the board pulls in the opposite direction of "Cancel the Law\'s Extra Defense Money."' };
  if (NDD_CUTS.includes(id) && (S.ndd || 0) < 0) return { block: false, msg: "Overlap note: Overlaps with your across-the-board non-defense discretionary cut." };
  if (NDD_CUTS.includes(id) && (S.ndd || 0) > 0) return { block: false, msg: "Contradiction note: Pulls in the opposite direction of your non-defense discretionary spending increase." };
  if (id === "ndd" && NDD_CUTS.some(k => S[k]) && (S.ndd || 0) < 0) return { block: false, msg: "Overlap note: Overlaps with specific non-defense discretionary cuts you selected." };
  if (id === "ndd" && NDD_CUTS.some(k => S[k]) && (S.ndd || 0) > 0) return { block: false, msg: "Contradiction note: Pulls in the opposite direction of specific non-defense discretionary cuts you selected." };
  return null;
}

// ---------- Core 10-Year Budget Computation ----------
// Adds the compounding interest saved on the debt that is no longer borrowed.
export function savingsPath(sav) {
  const intSav = [];
  let cum = 0;
  for (let i = 0; i < sav.length; i++) {
    const is = cum * RATE;
    intSav.push(is);
    cum += sav[i] + is;
  }
  return { sav, intSav };
}

export function compute(S = {}) {
  let tot = 0;
  let rev10 = 0;
  let spe10 = 0;
  const rev36 = { ...R36 };
  const spe36 = { ...S36 };
  const yearly = YEARS.map(() => 0);
  const nets = netImpacts(S);

  O.forEach(o => {
    const x = nets[o.id] || 0;
    if (!x) return;
    tot += x;
    if (x > 0) {
      if (o.side === "rev") rev10 += x;
      else spe10 += x;
    }
    const shape = shapeOf(o, S);
    shape.forEach((w, i) => { yearly[i] += x * w; });
    const y = x * shape[9];
    if (o.side === "rev") rev36[o.k] += y;
    else spe36[o.k] -= y;
  });

  const { sav, intSav } = savingsPath(yearly);
  const def = [];
  const debt = [];
  const base = [];
  let d = DEBT0;
  let bd = DEBT0;

  for (let i = 0; i < 10; i++) {
    const yd = BASE_DEF[i] - sav[i] - intSav[i];
    def.push(yd);
    d += yd;
    bd += BASE_DEF[i];
    debt.push(d);
    base.push(bd);
  }

  spe36.interest = Math.max(0, spe36.interest - intSav[9]);
  const totInt = intSav.reduce((a, b) => a + b, 0);
  const basePct = (base[9] / GDP[9]) * 100;
  const debtPct = (debt[9] / GDP[9]) * 100;

  return { tot, totInt, def, debt, base, rev36, spe36, rev10, spe10, basePct, debtPct };
}

// ---------- Who Feels It & Political Feasibility ----------
export const WHO_GROUPS = [
  { k: "hi", n: "High Earners" },
  { k: "mid", n: "Middle Class" },
  { k: "sen", n: "Seniors" },
  { k: "corp", n: "Corporations" },
  { k: "net", n: "Safety Net" }
];

// Graded on a curve: how painful each dollar is, not how many dollars there are.
// pct is the odds of passing (higher is better).
function gradeOdds(nets, r) {
  let cut = 0;
  let pain = 0;
  let rev = 0;
  let rails = 0;
  O.forEach(o => {
    const x = nets[o.id] || 0;
    if (x <= 0) return;
    cut += x;
    pain += x * o.heat;
    if (o.side === "rev") rev += x;
    if (o.heat >= 5 && x >= 100) rails++;
  });

  if (r.tot < -500) {
    return {
      tier: "Popular, Broke",
      color: "var(--red)",
      pct: 15,
      why: "Voters love it. The bond market doesn't: " + fmtB(-(r.tot + r.totInt)) + " more borrowing by " + TARGET_YEAR + "."
    };
  }

  const revShare = cut ? rev / cut : 0;
  const giveBack = Math.min(revShare, 1 - revShare); // the smaller side's share of the pain
  const small = cut <= 1000;
  let pct = 100;
  if (cut) pct -= 10 * (pain / cut - 1); // average difficulty, 1–5
  pct -= 5 * Math.min(4, rails);
  pct -= 20 * Math.min(1, cut / 8000);
  if (!small) pct -= 30 * (1 - Math.min(1, giveBack / 0.35)); // one-sided plans
  pct = Math.max(4, Math.min(96, Math.round(pct)));

  const [tier, color] = pct >= 70 ? ["Could Pass", "var(--green)"]
    : pct >= 40 ? ["Long Shot", "var(--gold-ink)"]
    : pct >= 20 ? ["Hail Mary", "var(--gold-ink)"]
    : ["DOA", "var(--red)"];

  let why;
  if (small && pct >= 70) why = "Small enough to slip into a must-pass bill at 2 a.m.";
  else if (small) why = "Small savings, loud enemies. Somebody's getting primaried over this.";
  else if (giveBack >= 0.25) {
    why = "Everyone hates part of it. That's what a deal looks like." + (rails > 1 ? " Still grabs " + rails + " third rails." : "");
  } else if (revShare > 0.5) why = Math.round(revShare * 100) + "% tax hikes. Good luck finding a single Republican.";
  else why = Math.round((1 - revShare) * 100) + "% spending cuts. Good luck finding a single Democrat.";

  return { tier, color, pct, why };
}

export function computeTradeoffs(S = {}, r = null) {
  const scores = { hi: 0, mid: 0, sen: 0, corp: 0, net: 0 };
  let activeCount = 0;
  const nets = netImpacts(S);

  O.forEach(o => {
    const x = nets[o.id] || 0;
    if (!x) return;
    activeCount++;
    // Positive x = deficit reduction (burden on group); negative x = spending/tax cut (relief for group)
    for (const g in o.who) scores[g] += x * o.who[g];
  });

  const odds = activeCount
    ? gradeOdds(nets, r || compute(S))
    : {
        tier: "Baseline",
        color: "var(--muted)",
        pct: 0,
        why: "Pick policies to see who bears the cost and how hard your plan would be to pass."
      };
  return { scores, activeCount, ...odds };
}

export function analystVerdict(S = {}, r = null, tr = null) {
  const run = r || compute(S);
  const trade = tr || computeTradeoffs(S, run);
  if (trade.activeCount === 0) {
    return "Social Security, Medicare, and interest make up over half of federal spending—closing ~" + fmtB(BASE_TEN_YR_DEF) + " over 10 years takes trillion-dollar levers.";
  }

  const d36 = run.def[9];
  const debtPct = run.debtPct;
  const debtRound = Math.round(debtPct);
  const tot = run.rev10 + run.spe10;
  const revShare = tot > 0 ? run.rev10 / tot : 0;
  const revPct = Math.round(revShare * 100);
  const cutPct = 100 - revPct;
  const closed = Math.max(0, ((BASE_DEF_36 - d36) / BASE_DEF_36) * 100);
  const closedPct = gapClosedPct(d36);
  const closedTxt = closed > 0 && closedPct === 0 ? "under 1%" : closedPct + "%";
  const totNet = run.tot + run.totInt;

  const hasEntCut = O.some(o => o.entCut && impact(o, S) > 0);
  const hasMidTax = O.some(o => o.midTax && impact(o, S) > 0);
  const tarImpact = BY.tar10 ? Math.max(0, impact(BY.tar10, S)) : 0;

  if (d36 <= 0) {
    if (revShare >= 0.7 && !hasMidTax) {
      return "Balanced! Closing the " + TARGET_YEAR + " gap mostly with high-earner and corporate taxes (" + revPct + "% revenue) cuts debt to " + debtRound + "% of GDP, though economists warn of steep base-erosion risk.";
    }
    if (revShare >= 0.7) {
      return "Balanced! Your tax-led plan (" + revPct + "% revenue) relies on broad-based taxes to close the " + TARGET_YEAR + " gap, lowering debt to " + debtRound + "% of GDP and saving " + fmtB(run.totInt) + " in interest.";
    }
    if (revShare <= 0.3 && !hasEntCut) {
      return "Balanced! Eliminating the " + TARGET_YEAR + " deficit mostly with cuts outside Social Security and Medicare (" + cutPct + "% cuts) pulls debt to " + debtRound + "% of GDP—a historically steep squeeze on everything else.";
    }
    if (revShare <= 0.3) {
      return "Balanced! Your spending-cut plan (" + cutPct + "% cuts, including entitlements) closes the " + TARGET_YEAR + " gap and lowers debt to " + debtRound + "% of GDP, saving " + fmtB(run.totInt) + " in interest.";
    }
    return "Balanced! Your bipartisan-style mix (" + revPct + "% revenue / " + cutPct + "% cuts) closes the " + TARGET_YEAR + " gap, brings debt to " + debtRound + "% of GDP, and saves " + fmtB(run.totInt) + " in interest.";
  }

  if (totNet < -100) {
    const extraInt = fmtB(Math.abs(run.totInt));
    if (tot >= 500) {
      return "Your offsets (" + fmtB(tot) + ") only dent the new spending and tax breaks—net deficits widen by " + fmtB(-totNet) + " (incl. " + extraInt + " extra interest), pushing debt to " + debtRound + "% of GDP.";
    }
    return "Your picks add " + fmtB(-totNet) + " to 10-year deficits (incl. " + extraInt + " in extra interest), pushing " + TARGET_YEAR + " debt to " + debtRound + "% of GDP—major offsets are needed to bend the curve.";
  }

  if (closed <= 0) {
    if (totNet < -0.5) {
      return "Your picks add " + fmtB(-totNet) + " to 10-year deficits, keeping " + TARGET_YEAR + " debt near " + debtRound + "% of GDP—pair new priorities with larger offsets.";
    }
    return "Your picks roughly offset each other, leaving the " + TARGET_YEAR + " deficit at " + fmtB(d36) + " and debt at " + debtRound + "% of GDP.";
  }

  if (closed < 15 && tot < 1200) {
    return "You've closed " + closedTxt + " of the gap—small targeted changes barely dent a " + fmtRoundT(SAVINGS_TO_BALANCE) + " shortfall compared to major tax brackets, healthcare, or retirement levers.";
  }

  if (tarImpact > 0 && run.rev10 > 0 && tarImpact >= 0.4 * tot && closed < 80) {
    return "You've closed " + closedTxt + " of the gap leaning heavily on tariffs—even a 10% universal tariff covers less than a tenth of the 10-year shortfall.";
  }

  if (revShare >= 0.65 && !hasEntCut && !hasMidTax) {
    return "You've closed " + closedTxt + " of the gap mostly via high-earner taxes. Reaching 100% almost always requires touching Social Security, Medicare, or broad-based taxes.";
  }

  if (revShare <= 0.35 && !hasEntCut) {
    return "You've closed " + closedTxt + " of the gap mostly with cuts outside Social Security and Medicare. Because those two plus interest drive over half the budget, balancing without touching them or taxes is nearly impossible.";
  }

  if (isDebtStable(debtPct)) {
    return "You've stabilized " + TARGET_YEAR + " debt at " + debtRound + "% of GDP (" + closedTxt + " of the gap closed)—many economists treat stabilizing debt-to-GDP as a realistic milestone even without hitting $0.";
  }

  if (hasEntCut && !hasMidTax && revShare <= 0.45) {
    return "You've closed " + closedTxt + " of the gap through spending and entitlement cuts without broad-based taxes—finishing the job usually requires pairing deeper cuts with new revenue.";
  }

  if (hasMidTax && !hasEntCut && revShare >= 0.55) {
    return "You've closed " + closedTxt + " of the gap with broad-based taxes while shielding Social Security and Medicare—keeping entitlements off limits forces heavier tax lifts.";
  }

  if (closed < 15) {
    return "You've closed " + closedTxt + " of the gap—small targeted changes barely dent a " + fmtRoundT(SAVINGS_TO_BALANCE) + " shortfall compared to major tax brackets, healthcare, or retirement levers.";
  }

  if (closed >= 65) {
    return "You're " + closedTxt + " of the way to balance (" + fmtB(d36) + " left), saving " + fmtB(run.totInt) + " in compound interest—Congressional outlook: " + trade.tier + ".";
  }

  return "You've closed " + closedTxt + " of the " + TARGET_YEAR + " gap with a " + revPct + "% revenue / " + cutPct + "% cuts mix—saving " + fmtB(run.totInt) + " in compound interest while leaving " + fmtB(d36) + " to go.";
}

// ---------- URL Plan Serialization & Scoring ----------
export function parsePlanParam(raw) {
  const S = {};
  let curCh = null;
  let loaded = false;

  if (raw) {
    for (const part of String(raw).split(",")) {
      const [id, v] = part.split("=");
      if (!id) continue;
      if (id === "ch" && CHALLENGES.some(c => c.id === v)) {
        curCh = v;
        loaded = true;
        continue;
      }
      const o = BY[id];
      if (!o) continue;
      if (o.type === "wealth") {
        const a = (v || "").split("_").map(Number);
        if (a.length === 4 && a.every(n => !isNaN(n))) {
          S.wt_thr = Math.max(0, Math.min(WT_THR.length - 1, Math.round(a[0])));
          S.wt_rate = Math.max(0, Math.min(8, a[1]));
          S.wt_sur = Math.max(0, Math.min(5, a[2]));
          S.wt_av = Math.max(10, Math.min(40, a[3]));
          loaded = true;
        }
        continue;
      }
      if (o.type === "slider") {
        const n = parseFloat(v);
        if (!isNaN(n)) {
          S[id] = Math.max(o.min, Math.min(o.max, n));
          loaded = true;
        }
      } else {
        if (o.g) {
          O.forEach(p => {
            if (p.g === o.g && p.id !== o.id) delete S[p.id];
          });
        }
        S[id] = true;
        loaded = true;
      }
    }
  }

  if (curCh) enforceChallenge(S, curCh);

  return { S, curCh, loaded };
}

export function serializePlanParam(S = {}, curCh = null) {
  const parts = [];
  if (curCh) parts.push("ch=" + curCh);
  if (wealthOn(S)) {
    const w = wState(S);
    parts.push("wt=" + [w.thr, w.rate, w.sur, w.av].join("_"));
  }
  O.forEach(o => {
    if (o.type === "wealth") return;
    if (o.type === "slider") {
      if (S[o.id] !== undefined && S[o.id] !== o.def) parts.push(o.id + "=" + S[o.id]);
    } else if (S[o.id]) {
      parts.push(o.id);
    }
  });
  return parts.join(",");
}

// Largest policy effects first, netting offsets (e.g. the UBI phase-out) into the policy they modify.
// Used by the downloadable cards and the link-preview image so the same plan always shows the same picks.
export function rankedPicks(S = {}) {
  const nets = netImpacts(S);
  return Object.keys(nets)
    .filter(id => nets[id] && BY[id])
    .map(id => {
      let t = BY[id].t;
      if (id === "wt") {
        const w = wState(S);
        t = `${t} (${w.rate}%${w.sur ? ` / +${w.sur}% >$1B` : ""})`;
      }
      return { id, t, x: nets[id] };
    })
    .sort((a, b) => Math.abs(b.x) - Math.abs(a.x));
}

export function scorePlan(raw) {
  const { S, curCh } = parsePlanParam(raw);
  const chObj = activeCh(curCh);
  const ch = chObj ? chObj.n : null;
  const chId = chObj ? chObj.id : null;

  const r = compute(S);
  const tr = computeTradeoffs(S, r);
  const verdict = analystVerdict(S, r, tr);
  const picks = rankedPicks(S);

  const tot = r.tot;
  const totInt = r.totInt;
  const totNet = tot + totInt;
  const d36 = r.def[9];
  const debtPct = r.debtPct;
  const basePct = r.basePct;
  const closed = Math.max(0, ((BASE_DEF_36 - d36) / BASE_DEF_36) * 100);
  const mixTot = r.rev10 + r.spe10;
  const revPct = mixTot > 0 ? Math.round((r.rev10 / mixTot) * 100) : 0;
  const spePct = mixTot > 0 ? 100 - revPct : 0;

  return {
    ch,
    chId,
    tot,
    totInt,
    totNet,
    d36,
    debtPct,
    basePct,
    closed,
    closedPct: gapClosedPct(d36),
    def: r.def,
    rev10: r.rev10,
    spe10: r.spe10,
    revPct,
    spePct,
    mixTot,
    pickCount: totalActive(S),
    topPicks: picks.slice(0, 4),
    savingsLbl: savingsLabel(totNet),
    interestTxt: interestSublabel(totInt),
    tradeoffs: tr,
    verdict,
    baseDef: BASE_DEF,
    baseDef36: BASE_DEF_36,
    years: YEARS,
    targetYear: TARGET_YEAR
  };
}
