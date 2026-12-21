import {
  scorePlan,
  fmtB,
  savingsLabel,
  BASE_DEF_36,
  BASE_DEBT_PCT,
  TARGET_YEAR
} from "../public/js/budget-model.js";

function esc(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function replaceMeta(html, attr, key, value) {
  const safeKey = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`(<meta\\s+${attr}="${safeKey}"\\s+content=")([^"]*)(")`, "i");
  return html.replace(re, (_, pre, _old, post) => pre + esc(value) + post);
}

export async function handleOgMeta(request, env) {
  const url = new URL(request.url);
  const p = url.searchParams.get("p");
  if (!p || p.length > 4096 || (request.method !== "GET" && request.method !== "HEAD")) {
    return env.ASSETS.fetch(request);
  }

  try {
    const plan = scorePlan(p);
    if (!plan.pickCount && !plan.ch) {
      return env.ASSETS.fetch(request);
    }

    // Fetch unmodified root HTML cleanly (GET without conditional headers so we never get 304)
    const assetUrl = new URL("/", request.url);
    const response = await env.ASSETS.fetch(new Request(assetUrl, { method: "GET" }));
    const contentType = response.headers.get("content-type") || "";
    if (!response.ok || !contentType.includes("text/html")) {
      return env.ASSETS.fetch(request);
    }

    const targetYear = plan.targetYear ?? TARGET_YEAR;
    const baseDef36 = plan.baseDef36 ?? BASE_DEF_36;
    const basePct = Math.round(plan.basePct ?? BASE_DEBT_PCT);
    const tier = plan.tradeoffs && plan.tradeoffs.tier ? plan.tradeoffs.tier : "";

    const title = plan.d36 <= 0
      ? `Balance the Budget: I balanced the ${targetYear} budget!${plan.ch ? ` (${plan.ch})` : ""}`
      : `Balance the Budget: ${Math.round(plan.closed)}% of the ${targetYear} gap closed${plan.ch ? ` (${plan.ch})` : ""}`;

    const defText = plan.d36 <= 0
      ? `+${fmtB(-plan.d36)} surplus`
      : `${fmtB(plan.d36)} deficit`;

    const mixText = plan.mixTot > 0
      ? ` · ${plan.revPct}% revenue / ${plan.spePct}% cuts`
      : "";

    const oddsText = tier ? ` · Odds: ${tier}` : "";
    const totNet = plan.tot + plan.totInt;
    const desc = `${targetYear}: ${defText} (baseline ${fmtB(baseDef36)}) · Debt/GDP: ${Math.round(plan.debtPct)}% (baseline ${basePct}%)${mixText}${oddsText}. Inspect or remix this plan.`;
    const imgUrl = `${url.origin}/og-image?p=${encodeURIComponent(p)}`;
    const pageUrl = `${url.origin}/?p=${encodeURIComponent(p)}`;
    const imgAlt = `Balance the Budget plan: ${targetYear} ${defText}, Debt/GDP ${Math.round(plan.debtPct)}%, ${savingsLabel(totNet).toLowerCase()} ${fmtB(Math.abs(totNet))}${oddsText}`;

    // SEO safeguard: intentionally leave <link rel="canonical" href="https://balance2036.us/">
    // unmodified on ?p=... URLs so search engines consolidate link equity on the homepage,
    // while social crawlers still receive customized <title>, og:*, and twitter:* metadata.
    let html = await response.text();
    html = html.replace(/<title>[^<]*<\/title>/i, () => `<title>${esc(title)}</title>`);
    html = replaceMeta(html, "property", "og:title", title);
    html = replaceMeta(html, "property", "og:description", desc);
    html = replaceMeta(html, "property", "og:url", pageUrl);
    html = replaceMeta(html, "property", "og:image", imgUrl);
    html = replaceMeta(html, "property", "og:image:alt", imgAlt);
    html = replaceMeta(html, "name", "twitter:title", title);
    html = replaceMeta(html, "name", "twitter:description", desc);
    html = replaceMeta(html, "name", "twitter:image", imgUrl);
    html = replaceMeta(html, "name", "twitter:image:alt", imgAlt);

    const headers = new Headers(response.headers);
    headers.delete("content-length");
    headers.delete("etag");
    return new Response(request.method === "HEAD" ? null : html, {
      status: response.status,
      headers
    });
  } catch (err) {
    console.error("og-meta rewrite error, failing open:", err);
    return env.ASSETS.fetch(request);
  }
}
