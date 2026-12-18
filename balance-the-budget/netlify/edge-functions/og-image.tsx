import React from "https://esm.sh/react@18.2.0";
import { ImageResponse } from "https://deno.land/x/og_edge/mod.ts";
import { scorePlan, fmtB } from "./lib/budget-math.js";

export default async (request) => {
  const url = new URL(request.url);
  const p = url.searchParams.get("p") || "";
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
  const debtCol = plan.debtPct <= 101 ? "#2b8a57" : (plan.debtPct < 120 ? "#b8861f" : "#1b1f27");

  const savVal = fmtB(plan.tot + plan.totInt);
  const savCol = plan.tot >= 0 ? "#2b8a57" : "#c2413a";

  const img = new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#f5f3ee",
          padding: "46px 56px 38px 56px",
          color: "#1b1f27",
          fontFamily: "sans-serif"
        }}
      >
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: "16px", fontWeight: 700, letterSpacing: "0.14em", color: "#b8861f" }}>
            {eyebrow}
          </div>
          <div style={{ display: "flex", fontSize: "52px", fontWeight: 700, marginTop: "8px", lineHeight: 1.08, color: "#1b1f27" }}>
            {headline}
          </div>
          <div style={{ display: "flex", fontSize: "21px", color: "#5f6775", marginTop: "8px" }}>
            {sub}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "row", gap: "18px", marginTop: "18px" }}>
          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              backgroundColor: "#ffffff",
              border: "1.5px solid #e2ddd2",
              borderRadius: "16px",
              padding: "18px 22px"
            }}
          >
            <div style={{ display: "flex", fontSize: "13px", fontWeight: 700, color: "#5f6775", letterSpacing: "0.06em" }}>
              2036 DEFICIT
            </div>
            <div style={{ display: "flex", fontSize: "40px", fontWeight: 800, color: defCol, marginTop: "4px" }}>
              {defVal}
            </div>
            <div style={{ display: "flex", fontSize: "14px", color: "#5f6775", marginTop: "4px" }}>
              {defSub}
            </div>
          </div>

          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              backgroundColor: "#ffffff",
              border: "1.5px solid #e2ddd2",
              borderRadius: "16px",
              padding: "18px 22px"
            }}
          >
            <div style={{ display: "flex", fontSize: "13px", fontWeight: 700, color: "#5f6775", letterSpacing: "0.06em" }}>
              2036 DEBT / GDP
            </div>
            <div style={{ display: "flex", fontSize: "40px", fontWeight: 800, color: debtCol, marginTop: "4px" }}>
              {debtVal}
            </div>
            <div style={{ display: "flex", fontSize: "14px", color: "#5f6775", marginTop: "4px" }}>
              baseline 121% · today ~100%
            </div>
          </div>

          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              backgroundColor: "#ffffff",
              border: "1.5px solid #e2ddd2",
              borderRadius: "16px",
              padding: "18px 22px"
            }}
          >
            <div style={{ display: "flex", fontSize: "13px", fontWeight: 700, color: "#5f6775", letterSpacing: "0.06em" }}>
              10-YR SAVINGS
            </div>
            <div style={{ display: "flex", fontSize: "40px", fontWeight: 800, color: savCol, marginTop: "4px" }}>
              {savVal}
            </div>
            <div style={{ display: "flex", fontSize: "14px", color: "#5f6775", marginTop: "4px" }}>
              incl. {fmtB(plan.totInt)} less interest
            </div>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            backgroundColor: "#ffffff",
            border: "1.5px solid #e2ddd2",
            borderRadius: "16px",
            padding: "18px 24px",
            marginTop: "16px"
          }}
        >
          <div style={{ display: "flex", fontSize: "13px", fontWeight: 700, color: "#b8861f", letterSpacing: "0.06em", marginBottom: "8px" }}>
            TOP POLICY PICKS (10-YEAR IMPACT)
          </div>
          {plan.topPicks.length === 0 ? (
            <div style={{ display: "flex", fontSize: "17px", color: "#5f6775" }}>
              CBO current-law baseline (no policy changes selected).
            </div>
          ) : (
            plan.topPicks.map((pk, idx) => (
              <div
                key={idx}
                style={{
                  display: "flex",
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                  fontSize: "17px",
                  paddingTop: "4px",
                  paddingBottom: "4px"
                }}
              >
                <div style={{ display: "flex", color: "#1b1f27", fontWeight: 600 }}>
                  {`${idx + 1}. ${pk.t.length > 64 ? pk.t.slice(0, 61) + "..." : pk.t}`}
                </div>
                <div style={{ display: "flex", fontWeight: 800, color: pk.x > 0 ? "#2b8a57" : "#c2413a" }}>
                  {fmtB(pk.x, true)}
                </div>
              </div>
            ))
          )}
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "14px", color: "#5f6775", marginTop: "10px" }}>
          <div style={{ display: "flex" }}>balance-the-budget.netlify.app</div>
          <div style={{ display: "flex" }}>Data: CBO (Feb. &amp; Dec. 2026) · U.S. Treasury FY2026</div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      headers: {
        "Cache-Control": "public, max-age=86400, s-maxage=86400"
      }
    }
  );

  return img;
};

export const config = {
  path: "/og-image",
  cache: "manual"
};