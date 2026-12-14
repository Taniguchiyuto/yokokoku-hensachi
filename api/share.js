// シェア用URL /s?... の中身。Xなどのクローラーにはカード情報（OGP）を返し、
// 人が開いたときはトップページへ移動させる。
import { parseShareQuery, pickBest, judge, HASHTAG, canonicalQuery, buildOgQuery } from "../src/share/shareLogic.js";
import { isTwitterbot, jstDateKey, buildIncrementCommit } from "../src/share/shareStats.js";

export const config = { runtime: "edge" };

const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// X のクローラーが来た回数を Firestore に1足す。失敗しても応答には影響させない
async function countXCardFetch() {
  const projectId = process.env.REACT_APP_FIREBASE_PROJECT_ID;
  const apiKey = process.env.REACT_APP_FIREBASE_API_KEY;
  if (!projectId || !apiKey) return;
  try {
    const res = await fetch(
      `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents:commit?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildIncrementCommit(projectId, jstDateKey(), "x_card_fetch")),
        signal: AbortSignal.timeout(3000),
      }
    );
    if (!res.ok) console.warn(`[share-stat] x_card_fetch failed: ${res.status}`);
  } catch (e) {
    console.warn(`[share-stat] x_card_fetch failed: ${e}`);
  }
}

// 人が開いたとき、トップへ移る前に「シェアから来た」目印を付ける（参照元はドメインだけ渡す）
const REDIRECT_SCRIPT = `var p=new URLSearchParams(location.search),q=new URLSearchParams({from:"share"});
var src=p.get("src");if(src==="x"||src==="line")q.set("src",src);
try{if(document.referrer)q.set("ref",new URL(document.referrer).origin)}catch(e){}
location.replace("/?"+q.toString());`;

export default function handler(req, context) {
  const reqUrl = new URL(req.url);
  // 本番では https://yokokoku-hensachi.com、手元では http://localhost:3001 になる
  const origin = reqUrl.origin;
  const data = parseShareQuery(reqUrl.searchParams);
  if (!data) return Response.redirect(`${origin}/`, 302);

  if (isTwitterbot(req.headers.get("user-agent"))) {
    // 本番以外（vercel dev や e2e）では本番の数字を汚さないよう書き込まない
    const p =
      process.env.VERCEL_ENV === "production"
        ? countXCardFetch()
        : Promise.resolve(console.info("[share-stat] x_card_fetch"));
    if (context && typeof context.waitUntil === "function") context.waitUntil(p);
  }

  const best = pickBest(data.results);
  const j = judge(best.required);
  const query = canonicalQuery(data);

  const title = `${best.label} 偏差値${best.deviation.toFixed(1)}「${j.label}」｜横国偏差値換算サイト`;
  // LINE などはハッシュタグが意味を持たないので、X 用の説明文にだけ付ける
  const description = "共通テストの点数から横浜国立大学の偏差値を換算。あなたは何点？";
  const twitterDescription = `${description} #${HASHTAG}`;
  const image = `${origin}/api/og?${buildOgQuery(data)}`;
  const url = `${origin}/s?${query}`;

  const html = `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(description)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="横国偏差値換算サイト">
<meta property="og:title" content="${escapeHtml(title)}">
<meta property="og:description" content="${escapeHtml(description)}">
<meta property="og:url" content="${escapeHtml(url)}">
<meta property="og:image" content="${escapeHtml(image)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${escapeHtml(title)}">
<meta name="twitter:description" content="${escapeHtml(twitterDescription)}">
<meta name="twitter:image" content="${escapeHtml(image)}">
<meta name="robots" content="noindex">
<noscript><meta http-equiv="refresh" content="0; url=/"></noscript>
</head>
<body>
<p><a href="/">横国偏差値換算サイトへ移動します</a></p>
<script>${REDIRECT_SCRIPT}</script>
</body>
</html>`;

  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
