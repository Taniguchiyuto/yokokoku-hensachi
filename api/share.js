// シェア用URL /s?... の中身。Xなどのクローラーにはカード情報（OGP）を返し、
// 人が開いたときはトップページへ移動させる。
import { parseShareQuery, pickBest, judge, HASHTAG } from "../src/share/shareLogic.js";

export const config = { runtime: "edge" };

const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// 検証済みの値だけでクエリを組み直す（受け取った文字列をそのまま埋め込まない）
function canonicalQuery(data) {
  const params = new URLSearchParams();
  params.set("y", data.year);
  params.set("t", data.track === "文系" ? "b" : "r");
  for (const r of data.results) params.set(r.key, r.deviation.toFixed(1));
  return params.toString();
}

export default function handler(req) {
  const reqUrl = new URL(req.url);
  // 本番では https://yokokoku-hensachi.com、手元では http://localhost:3001 になる
  const origin = reqUrl.origin;
  const data = parseShareQuery(reqUrl.searchParams);
  if (!data) return Response.redirect(`${origin}/`, 302);

  const best = pickBest(data.results);
  const j = judge(best.required);
  const query = canonicalQuery(data);

  const title = `${best.label} 偏差値${best.deviation.toFixed(1)}「${j.label}」｜横国偏差値換算サイト`;
  const description = `共通テストの点数から横浜国立大学の偏差値を換算。あなたは何点？ #${HASHTAG}`;
  const image = `${origin}/api/og?${query}`;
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
<meta name="twitter:description" content="${escapeHtml(description)}">
<meta name="twitter:image" content="${escapeHtml(image)}">
<meta name="robots" content="noindex">
<meta http-equiv="refresh" content="0; url=/">
</head>
<body>
<p><a href="/">横国偏差値換算サイトへ移動します</a></p>
<script>location.replace("/");</script>
</body>
</html>`;

  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
