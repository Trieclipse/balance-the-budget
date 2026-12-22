import satori, { init as initSatori } from "satori/standalone";
import layoutWasm from "satori/layout.wasm";
import { Resvg, initWasm as initResvg } from "@resvg/resvg-wasm";
import resvgWasm from "@resvg/resvg-wasm/index_bg.wasm";
import {
  scorePlan,
  fmtB,
  savingsLabel,
  interestSublabel,
  isDebtStable,
  BASE_DEF,
  BASE_DEF_36,
  BASE_DEBT_PCT,
  YEARS,
  TARGET_YEAR
} from "../public/js/budget-model.js";

import ubuntuBold from "./fonts/Ubuntu-Bold.ttf";
import sairaRegular from "./fonts/Saira-Regular.ttf";
import sairaSemiBold from "./fonts/Saira-SemiBold.ttf";
import sairaBold from "./fonts/Saira-Bold.ttf";
import sairaExtraBold from "./fonts/Saira-ExtraBold.ttf";

const FONTS = [
  { name: "Ubuntu", data: ubuntuBold, weight: 700, style: "normal" },
  { name: "Saira", data: sairaRegular, weight: 400, style: "normal" },
  { name: "Saira", data: sairaSemiBold, weight: 600, style: "normal" },
  { name: "Saira", data: sairaBold, weight: 700, style: "normal" },
  { name: "Saira", data: sairaExtraBold, weight: 800, style: "normal" }
];

let wasmReadyPromise = null;

function ensureWasmReady() {
  if (!wasmReadyPromise) {
    wasmReadyPromise = Promise.all([
      initSatori(layoutWasm),
      initResvg(resvgWasm)
    ]).catch((err) => {
      wasmReadyPromise = null;
      throw err;
    });
  }
  return wasmReadyPromise;
}

function h(type, style, ...children) {
  const flat = children.flat().filter((c) => c !== null && c !== undefined && c !== false);
  return {
    type,
    props: {
      style,
      children: flat.length === 0 ? undefined : (flat.length === 1 ? flat[0] : flat)
    }
  };
}

function resolveTierStyle(tr) {
  const tier = (tr && tr.tier) || "Baseline";
  const color = (tr && tr.color) || "";
  if (color === "var(--green)" || tier === "Plausible") {
    return {
      tier,
      fg: "#2b8a57",
      dot: "#2b8a57",
      bg: "rgba(43, 138, 87, 0.11)",
      border: "rgba(43, 138, 87, 0.55)"
    };
  }
  if (color === "var(--gold-ink)" || tier === "Uphill Battle" || tier === "Heavy Lift") {
    return {
      tier,
      fg: "#8a600f",
      dot: "#b8861f",
      bg: "rgba(184, 134, 31, 0.12)",
      border: "rgba(184, 134, 31, 0.58)"
    };
  }
  if (color === "var(--red)" || tier === "DOA in Congress") {
    return {
      tier,
      fg: "#c2413a",
      dot: "#c2413a",
      bg: "rgba(194, 65, 58, 0.10)",
      border: "rgba(194, 65, 58, 0.55)"
    };
  }
  return {
    tier,
    fg: "#5f6775",
    dot: "#8b929e",
    bg: "rgba(95, 103, 117, 0.08)",
    border: "#cbc4b6"
  };
}

function miniDeficitChart(userDef, baseDef, years) {
  const count = Math.min(years.length, baseDef.length, userDef.length);
  const colW = 30;
  const chartW = count * colW;
  const aboveH = 82;
  const belowH = 20;

  let maxDef = 0.1;
  for (let i = 0; i < count; i++) {
    const bVal = Math.abs(baseDef[i]) / 1000;
    const uVal = Math.abs(userDef[i]) / 1000;
    if (bVal * 1.03 > maxDef) maxDef = bVal * 1.03;
    if (uVal > maxDef) maxDef = uVal;
  }

  const aboveCols = [];
  const belowCols = [];

  for (let i = 0; i < count; i++) {
    const bT = Math.max(0, baseDef[i] / 1000);
    const uT = userDef[i] / 1000;
    const bH = Math.max(2, Math.round((bT / maxDef) * aboveH));
    const uAboveH = uT > 0 ? Math.max(2, Math.min(aboveH, Math.round((uT / maxDef) * aboveH))) : 0;
    const uBelowH = uT < 0
      ? Math.min(belowH - 2, Math.max(4, Math.round((Math.abs(uT) / maxDef) * aboveH)))
      : (uT === 0 ? 3 : 0);

    aboveCols.push(
      h(
        "div",
        {
          position: "relative",
          display: "flex",
          width: `${colW}px`,
          height: `${aboveH}px`
        },
        h("div", {
          position: "absolute",
          bottom: "0px",
          left: "4px",
          display: "flex",
          width: "22px",
          height: `${bH}px`,
          backgroundColor: "rgba(194, 65, 58, 0.18)",
          borderTopLeftRadius: "3px",
          borderTopRightRadius: "3px"
        }),
        uAboveH > 0
          ? h("div", {
              position: "absolute",
              bottom: "0px",
              left: "8px",
              display: "flex",
              width: "14px",
              height: `${uAboveH}px`,
              backgroundColor: "#c2413a",
              borderTopLeftRadius: "3px",
              borderTopRightRadius: "3px"
            })
          : null
      )
    );

    belowCols.push(
      h(
        "div",
        {
          display: "flex",
          justifyContent: "center",
          alignItems: "flex-start",
          width: `${colW}px`,
          height: `${belowH}px`
        },
        uBelowH > 0
          ? h("div", {
              display: "flex",
              width: "14px",
              height: `${uBelowH}px`,
              backgroundColor: "#2b8a57",
              borderBottomLeftRadius: "3px",
              borderBottomRightRadius: "3px"
            })
          : null
      )
    );
  }

  const firstYear = years[0];
  const lastYear = years[count - 1];

  return h(
    "div",
    {
      display: "flex",
      flexDirection: "column",
      alignItems: "flex-end",
      width: `${chartW}px`,
      flexShrink: 0
    },
    h(
      "div",
      {
        display: "flex",
        flexDirection: "row",
        width: `${chartW}px`,
        height: `${aboveH}px`
      },
      ...aboveCols
    ),
    h("div", {
      display: "flex",
      width: `${chartW}px`,
      height: "1.5px",
      backgroundColor: "#cfc8ba"
    }),
    h(
      "div",
      {
        display: "flex",
        flexDirection: "row",
        width: `${chartW}px`,
        height: `${belowH}px`
      },
      ...belowCols
    ),
    h(
      "div",
      {
        display: "flex",
        justifyContent: "flex-end",
        width: `${chartW}px`,
        fontFamily: "Saira",
        fontSize: "11px",
        fontWeight: 700,
        letterSpacing: "0.06em",
        color: "#5f6775",
        marginTop: "2px"
      },
      `YEARLY DEFICIT, ${firstYear}–${lastYear}`
    )
  );
}

function statCard(label, value, valueColor, sub) {
  return h(
    "div",
    {
      flex: 1,
      display: "flex",
      flexDirection: "column",
      boxSizing: "border-box",
      backgroundColor: "#ffffff",
      border: "1.5px solid #e2ddd2",
      borderRadius: "16px",
      padding: "16px 22px"
    },
    h(
      "div",
      {
        display: "flex",
        fontFamily: "Saira",
        fontSize: "13px",
        fontWeight: 700,
        color: "#5f6775",
        letterSpacing: "0.06em"
      },
      label
    ),
    h(
      "div",
      {
        display: "flex",
        fontFamily: "Saira",
        fontSize: "40px",
        fontWeight: 800,
        color: valueColor,
        marginTop: "4px"
      },
      value
    ),
    h(
      "div",
      {
        display: "flex",
        fontFamily: "Saira",
        fontSize: "14px",
        fontWeight: 400,
        color: "#5f6775",
        marginTop: "4px"
      },
      sub
    )
  );
}

const OG_CACHE_VERSION = "v4";

export async function renderOgImage(request, ctx) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method Not Allowed", {
      status: 405,
      headers: { Allow: "GET, HEAD" }
    });
  }

  const url = new URL(request.url);
  const cache = typeof caches !== "undefined" ? caches.default : null;
  const cacheUrl = new URL(url.toString());
  cacheUrl.searchParams.set("__v", OG_CACHE_VERSION);
  const cacheKey = new Request(cacheUrl.toString(), { method: "GET" });

  if (cache) {
    try {
      const cached = await cache.match(cacheKey);
      if (cached) {
        return request.method === "HEAD"
          ? new Response(null, { status: cached.status, headers: cached.headers })
          : cached;
      }
    } catch {
      // Proceed to render if edge cache lookup is unavailable
    }
  }

  const p = (url.searchParams.get("p") || "").slice(0, 4096);
  const plan = scorePlan(p);

  const targetYear = plan.targetYear ?? TARGET_YEAR;
  const baseDef36 = plan.baseDef36 ?? BASE_DEF_36;
  const basePct = Math.round(plan.basePct ?? BASE_DEBT_PCT);
  const baseDef = Array.isArray(plan.baseDef) && plan.baseDef.length ? plan.baseDef : BASE_DEF;
  const years = Array.isArray(plan.years) && plan.years.length ? plan.years : YEARS;
  const baseDefStr = fmtB(baseDef36);
  const tierStyle = resolveTierStyle(plan.tradeoffs);

  const headline = plan.d36 <= 0
    ? "I Balanced the Budget"
    : `${plan.closedPct}% of the ${targetYear} Gap Closed`;

  const eyebrow = plan.ch
    ? `BALANCE THE BUDGET · ${plan.ch.toUpperCase()}`
    : `BALANCE THE BUDGET · SHARED ${targetYear} PLAN`;

  const sub = plan.mixTot > 0
    ? `${plan.revPct}% new revenue · ${plan.spePct}% spending cuts · ${plan.pickCount} ${plan.pickCount === 1 ? "pick" : "picks"}`
    : `${plan.pickCount} policy ${plan.pickCount === 1 ? "pick" : "picks"} selected`;

  const defVal = plan.d36 <= 0 ? `+${fmtB(-plan.d36)}` : fmtB(plan.d36);
  const defSub = plan.d36 <= 0 ? `${targetYear} surplus (baseline ${baseDefStr})` : `baseline ${baseDefStr}`;
  const defCol = plan.d36 <= 0 ? "#2b8a57" : "#c2413a";

  const debtVal = `${Math.round(plan.debtPct)}%`;
  const debtSub = `baseline ${basePct}% · today ~100%`;
  const debtCol = isDebtStable(plan.debtPct) ? "#2b8a57" : (plan.debtPct < basePct - 0.5 ? "#8a600f" : "#1b1f27");

  const totNet = plan.tot + plan.totInt;
  const savTitle = savingsLabel(totNet, true);
  const savVal = fmtB(Math.abs(totNet));
  const savCol = totNet > 0.5 ? "#2b8a57" : (totNet < -0.5 ? "#c2413a" : "#1b1f27");
  const savSub = interestSublabel(plan.totInt, false);

  const pickRows = plan.topPicks.length === 0
    ? [
        h(
          "div",
          {
            display: "flex",
            fontFamily: "Saira",
            fontSize: "17px",
            fontWeight: 400,
            color: "#5f6775",
            marginTop: "6px"
          },
          "CBO current-law baseline (no policy changes selected)."
        )
      ]
    : plan.topPicks.map((pk, idx) =>
        h(
          "div",
          {
            display: "flex",
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
            fontFamily: "Saira",
            fontSize: "17px",
            paddingTop: "5px",
            paddingBottom: "5px"
          },
          h(
            "div",
            {
              display: "flex",
              fontFamily: "Saira",
              color: "#1b1f27",
              fontWeight: 600
            },
            `${idx + 1}. ${pk.t.length > 64 ? pk.t.slice(0, 61) + "..." : pk.t}`
          ),
          h(
            "div",
            {
              display: "flex",
              fontFamily: "Saira",
              fontWeight: 800,
              color: pk.x > 0 ? "#2b8a57" : "#c2413a"
            },
            fmtB(pk.x, true)
          )
        )
      );

  const tree = h(
    "div",
    {
      width: "1200px",
      height: "630px",
      boxSizing: "border-box",
      display: "flex",
      flexDirection: "column",
      backgroundColor: "#f5f3ee",
      padding: "42px 56px 34px 56px",
      color: "#1b1f27",
      fontFamily: "Saira",
      fontWeight: 400
    },
    h(
      "div",
      {
        display: "flex",
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "flex-start",
        gap: "24px"
      },
      h(
        "div",
        {
          display: "flex",
          flexDirection: "column",
          flex: 1,
          minWidth: "0px"
        },
        h(
          "div",
          {
            display: "flex",
            fontFamily: "Ubuntu",
            fontSize: "15px",
            fontWeight: 700,
            letterSpacing: "0.13em",
            color: "#8a600f"
          },
          eyebrow
        ),
        h(
          "div",
          {
            display: "flex",
            fontFamily: "Ubuntu",
            fontSize: "48px",
            fontWeight: 700,
            letterSpacing: "-0.015em",
            marginTop: "6px",
            lineHeight: 1.08,
            color: "#1b1f27"
          },
          headline
        ),
        h(
          "div",
          {
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "12px",
            marginTop: "12px"
          },
          h(
            "div",
            {
              display: "flex",
              fontFamily: "Saira",
              fontSize: "19px",
              fontWeight: 400,
              color: "#5f6775"
            },
            sub
          ),
          h(
            "div",
            {
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              gap: "6px",
              padding: "3px 12px",
              borderRadius: "999px",
              border: `1.5px solid ${tierStyle.border}`,
              backgroundColor: tierStyle.bg,
              fontFamily: "Saira",
              fontSize: "14px",
              fontWeight: 700,
              color: tierStyle.fg
            },
            h("div", {
              display: "flex",
              width: "7px",
              height: "7px",
              borderRadius: "999px",
              backgroundColor: tierStyle.dot
            }),
            tierStyle.tier
          )
        )
      ),
      miniDeficitChart(plan.def, baseDef, years)
    ),
    h(
      "div",
      {
        display: "flex",
        flexDirection: "row",
        gap: "18px",
        marginTop: "16px"
      },
      statCard(`${targetYear} DEFICIT`, defVal, defCol, defSub),
      statCard(`${targetYear} DEBT / GDP`, debtVal, debtCol, debtSub),
      statCard(savTitle, savVal, savCol, savSub)
    ),
    h(
      "div",
      {
        display: "flex",
        flexDirection: "column",
        flex: 1,
        boxSizing: "border-box",
        backgroundColor: "#ffffff",
        border: "1.5px solid #e2ddd2",
        borderRadius: "16px",
        padding: "18px 24px",
        marginTop: "16px"
      },
      h(
        "div",
        {
          display: "flex",
          fontFamily: "Saira",
          fontSize: "13px",
          fontWeight: 700,
          color: "#8a600f",
          letterSpacing: "0.06em",
          marginBottom: "8px"
        },
        "TOP POLICY PICKS (10-YEAR IMPACT)"
      ),
      ...pickRows
    ),
    h(
      "div",
      {
        display: "flex",
        justifyContent: "space-between",
        fontFamily: "Saira",
        fontSize: "14px",
        fontWeight: 400,
        color: "#5f6775",
        marginTop: "12px"
      },
      h("div", { display: "flex" }, "balance2036.us"),
      h("div", { display: "flex" }, "Data: CBO (Feb. & Dec. 2026) · U.S. Treasury FY2026")
    )
  );

  await ensureWasmReady();

  const svg = await satori(tree, {
    width: 1200,
    height: 630,
    fonts: FONTS,
    legacyCompatibility: {
      boxSizing: "border-box",
      display: "flex",
      flexShrink: 0,
      minSize: 0
    }
  });

  const resvg = new Resvg(svg, {
    fitTo: { mode: "width", value: 1200 },
    font: { loadSystemFonts: false }
  });
  let rendered;
  let png;
  try {
    rendered = resvg.render();
    png = new Uint8Array(rendered.asPng());
  } finally {
    if (rendered) rendered.free();
    resvg.free();
  }

  const response = new Response(png, {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=86400, s-maxage=86400",
      "X-Robots-Tag": "noindex"
    }
  });

  if (cache && ctx && typeof ctx.waitUntil === "function") {
    ctx.waitUntil(cache.put(cacheKey, response.clone()).catch(() => {}));
  }

  return request.method === "HEAD"
    ? new Response(null, { status: 200, headers: response.headers })
    : response;
}
