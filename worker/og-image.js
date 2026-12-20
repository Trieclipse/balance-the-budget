import satori, { init as initSatori } from "satori/standalone";
import layoutWasm from "satori/layout.wasm";
import { Resvg, initWasm as initResvg } from "@resvg/resvg-wasm";
import resvgWasm from "@resvg/resvg-wasm/index_bg.wasm";
import { scorePlan, fmtB, savingsLabel, interestSublabel } from "../balance-the-budget/js/budget-model.js";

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
      padding: "18px 22px"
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

export async function renderOgImage(request, ctx) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method Not Allowed", {
      status: 405,
      headers: { Allow: "GET, HEAD" }
    });
  }

  const url = new URL(request.url);
  const cache = typeof caches !== "undefined" ? caches.default : null;
  const cacheKey = new Request(url.toString(), { method: "GET" });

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

  const headline = plan.d36 <= 0
    ? "I Balanced the Budget"
    : `${Math.round(plan.closed)}% of the 2036 Gap Closed`;

  const eyebrow = plan.ch
    ? `BALANCE THE BUDGET · ${plan.ch.toUpperCase()}`
    : "BALANCE THE BUDGET · SHARED 2036 PLAN";

  const sub = plan.mixTot > 0
    ? `${plan.revPct}% new revenue · ${plan.spePct}% spending cuts · ${plan.pickCount} policy ${plan.pickCount === 1 ? "pick" : "picks"}`
    : `${plan.pickCount} policy ${plan.pickCount === 1 ? "pick" : "picks"} selected`;

  const defVal = plan.d36 <= 0 ? `+${fmtB(-plan.d36)}` : fmtB(plan.d36);
  const defSub = plan.d36 <= 0 ? "2036 surplus (baseline $3.10T)" : "baseline $3.10T";
  const defCol = plan.d36 <= 0 ? "#2b8a57" : "#c2413a";

  const debtVal = `${Math.round(plan.debtPct)}%`;
  const debtSub = `baseline ${Math.round(plan.basePct || 121)}% · today ~100%`;
  const debtCol = plan.debtPct <= 101 ? "#2b8a57" : (plan.debtPct < 120 ? "#b8861f" : "#1b1f27");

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
            color: "#5f6775"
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
            paddingTop: "4px",
            paddingBottom: "4px"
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
      justifyContent: "space-between",
      backgroundColor: "#f5f3ee",
      padding: "46px 56px 38px 56px",
      color: "#1b1f27",
      fontFamily: "Saira",
      fontWeight: 400
    },
    h(
      "div",
      { display: "flex", flexDirection: "column" },
      h(
        "div",
        {
          display: "flex",
          fontFamily: "Ubuntu",
          fontSize: "16px",
          fontWeight: 700,
          letterSpacing: "0.14em",
          color: "#b8861f"
        },
        eyebrow
      ),
      h(
        "div",
        {
          display: "flex",
          fontFamily: "Ubuntu",
          fontSize: "52px",
          fontWeight: 700,
          letterSpacing: "-0.015em",
          marginTop: "8px",
          lineHeight: 1.08,
          color: "#1b1f27"
        },
        headline
      ),
      h(
        "div",
        {
          display: "flex",
          fontFamily: "Saira",
          fontSize: "21px",
          fontWeight: 400,
          color: "#5f6775",
          marginTop: "8px"
        },
        sub
      )
    ),
    h(
      "div",
      {
        display: "flex",
        flexDirection: "row",
        gap: "18px",
        marginTop: "18px"
      },
      statCard("2036 DEFICIT", defVal, defCol, defSub),
      statCard("2036 DEBT / GDP", debtVal, debtCol, debtSub),
      statCard(savTitle, savVal, savCol, savSub)
    ),
    h(
      "div",
      {
        display: "flex",
        flexDirection: "column",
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
          color: "#b8861f",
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
        marginTop: "10px"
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
      "Cache-Control": "public, max-age=86400, s-maxage=86400"
    }
  });

  if (cache && ctx && typeof ctx.waitUntil === "function") {
    ctx.waitUntil(cache.put(cacheKey, response.clone()).catch(() => {}));
  }

  return request.method === "HEAD"
    ? new Response(null, { status: 200, headers: response.headers })
    : response;
}
