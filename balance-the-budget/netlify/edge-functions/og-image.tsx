import React from "https://esm.sh/react@18.2.0";
import { ImageResponse } from "https://deno.land/x/og_edge/mod.ts";
import { scorePlan, fmtB, savingsLabel, interestSublabel } from "../../js/budget-model.js";

const FONT_SPECS = [
  {
    name: "Ubuntu",
    weight: 700,
    style: "normal",
    file: "./fonts/Ubuntu-Bold.ttf",
    fallbackUrl: "https://fonts.gstatic.com/s/ubuntu/v21/4iCv6KVjbNBYlgoCxCvTtw.ttf"
  },
  {
    name: "Saira",
    weight: 400,
    style: "normal",
    file: "./fonts/Saira-Regular.ttf",
    fallbackUrl: "https://fonts.gstatic.com/s/saira/v23/memWYa2wxmKQyPMrZX79wwYZQMhsyuShhKMjjbU9uXuA71rCosg.ttf"
  },
  {
    name: "Saira",
    weight: 600,
    style: "normal",
    file: "./fonts/Saira-SemiBold.ttf",
    fallbackUrl: "https://fonts.gstatic.com/s/saira/v23/memWYa2wxmKQyPMrZX79wwYZQMhsyuShhKMjjbU9uXuA74TFosg.ttf"
  },
  {
    name: "Saira",
    weight: 700,
    style: "normal",
    file: "./fonts/Saira-Bold.ttf",
    fallbackUrl: "https://fonts.gstatic.com/s/saira/v23/memWYa2wxmKQyPMrZX79wwYZQMhsyuShhKMjjbU9uXuA773Fosg.ttf"
  },
  {
    name: "Saira",
    weight: 800,
    style: "normal",
    file: "./fonts/Saira-ExtraBold.ttf",
    fallbackUrl: "https://fonts.gstatic.com/s/saira/v23/memWYa2wxmKQyPMrZX79wwYZQMhsyuShhKMjjbU9uXuA79rFosg.ttf"
  }
] as const;

type LoadedFont = {
  name: string;
  data: ArrayBuffer;
  weight: 400 | 600 | 700 | 800;
  style: "normal";
};

async function readFontBuffer(spec: (typeof FONT_SPECS)[number]): Promise<ArrayBuffer> {
  try {
    const bytes = await Deno.readFile(new URL(spec.file, import.meta.url));
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    return copy.buffer;
  } catch {
    const res = await fetch(spec.fallbackUrl);
    if (!res.ok) throw new Error(`Font fetch failed (${res.status}): ${spec.file}`);
    return await res.arrayBuffer();
  }
}

let fontsPromise: Promise<LoadedFont[] | undefined> | null = null;

function loadFonts(): Promise<LoadedFont[] | undefined> {
  if (!fontsPromise) {
    fontsPromise = Promise.all(
      FONT_SPECS.map(async (spec) => ({
        name: spec.name,
        data: await readFontBuffer(spec),
        weight: spec.weight,
        style: spec.style
      }))
    ).catch((err) => {
      console.error("Failed to load bundled Ubuntu/Saira fonts, using fallback:", err);
      fontsPromise = null;
      return undefined;
    });
  }
  return fontsPromise;
}

export default async (request: Request) => {
  const url = new URL(request.url);
  const p = url.searchParams.get("p") || "";
  const plan = scorePlan(p);
  const fonts = await loadFonts();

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

  const imgOptions: {
    width: number;
    height: number;
    fonts?: LoadedFont[];
    headers: Record<string, string>;
  } = {
    width: 1200,
    height: 630,
    headers: {
      "Cache-Control": "public, max-age=86400, s-maxage=86400"
    }
  };
  if (fonts && fonts.length > 0) {
    imgOptions.fonts = fonts;
  }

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
          fontFamily: "Saira",
          fontWeight: 400
        }}
      >
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontFamily: "Ubuntu", fontSize: "16px", fontWeight: 700, letterSpacing: "0.14em", color: "#b8861f" }}>
            {eyebrow}
          </div>
          <div style={{ display: "flex", fontFamily: "Ubuntu", fontSize: "52px", fontWeight: 700, letterSpacing: "-0.015em", marginTop: "8px", lineHeight: 1.08, color: "#1b1f27" }}>
            {headline}
          </div>
          <div style={{ display: "flex", fontFamily: "Saira", fontSize: "21px", fontWeight: 400, color: "#5f6775", marginTop: "8px" }}>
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
            <div style={{ display: "flex", fontFamily: "Saira", fontSize: "13px", fontWeight: 700, color: "#5f6775", letterSpacing: "0.06em" }}>
              2036 DEFICIT
            </div>
            <div style={{ display: "flex", fontFamily: "Saira", fontSize: "40px", fontWeight: 800, color: defCol, marginTop: "4px" }}>
              {defVal}
            </div>
            <div style={{ display: "flex", fontFamily: "Saira", fontSize: "14px", fontWeight: 400, color: "#5f6775", marginTop: "4px" }}>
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
            <div style={{ display: "flex", fontFamily: "Saira", fontSize: "13px", fontWeight: 700, color: "#5f6775", letterSpacing: "0.06em" }}>
              2036 DEBT / GDP
            </div>
            <div style={{ display: "flex", fontFamily: "Saira", fontSize: "40px", fontWeight: 800, color: debtCol, marginTop: "4px" }}>
              {debtVal}
            </div>
            <div style={{ display: "flex", fontFamily: "Saira", fontSize: "14px", fontWeight: 400, color: "#5f6775", marginTop: "4px" }}>
              {debtSub}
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
            <div style={{ display: "flex", fontFamily: "Saira", fontSize: "13px", fontWeight: 700, color: "#5f6775", letterSpacing: "0.06em" }}>
              {savTitle}
            </div>
            <div style={{ display: "flex", fontFamily: "Saira", fontSize: "40px", fontWeight: 800, color: savCol, marginTop: "4px" }}>
              {savVal}
            </div>
            <div style={{ display: "flex", fontFamily: "Saira", fontSize: "14px", fontWeight: 400, color: "#5f6775", marginTop: "4px" }}>
              {savSub}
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
          <div style={{ display: "flex", fontFamily: "Saira", fontSize: "13px", fontWeight: 700, color: "#b8861f", letterSpacing: "0.06em", marginBottom: "8px" }}>
            TOP POLICY PICKS (10-YEAR IMPACT)
          </div>
          {plan.topPicks.length === 0 ? (
            <div style={{ display: "flex", fontFamily: "Saira", fontSize: "17px", fontWeight: 400, color: "#5f6775" }}>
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
                  fontFamily: "Saira",
                  fontSize: "17px",
                  paddingTop: "4px",
                  paddingBottom: "4px"
                }}
              >
                <div style={{ display: "flex", fontFamily: "Saira", color: "#1b1f27", fontWeight: 600 }}>
                  {`${idx + 1}. ${pk.t.length > 64 ? pk.t.slice(0, 61) + "..." : pk.t}`}
                </div>
                <div style={{ display: "flex", fontFamily: "Saira", fontWeight: 800, color: pk.x > 0 ? "#2b8a57" : "#c2413a" }}>
                  {fmtB(pk.x, true)}
                </div>
              </div>
            ))
          )}
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", fontFamily: "Saira", fontSize: "14px", fontWeight: 400, color: "#5f6775", marginTop: "10px" }}>
          <div style={{ display: "flex" }}>balance2036.us</div>
          <div style={{ display: "flex" }}>Data: CBO (Feb. &amp; Dec. 2026) · U.S. Treasury FY2026</div>
        </div>
      </div>
    ),
    imgOptions
  );

  return img;
};

export const config = {
  path: "/og-image",
  cache: "manual"
};