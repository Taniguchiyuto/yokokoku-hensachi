// シェア用の画像カード（1200x630）を作る。/api/og?y=2026&t=b&ke=60.1...
import { ImageResponse } from "@vercel/og";
import { parseShareQuery, pickBest, judge, buildOgQuery } from "../src/share/shareLogic.js";

const WIDTH = 1200;
const HEIGHT = 630;
// 配色（青基調）
const COLOR = {
  bg: "#EAF2FF",
  text: "#0B2A5B",
  sub: "#4A6491",
  accent: "#1259D6",
};
// フォントが取れないときに返す共通のカード画像（public/ に置いてある）
const FALLBACK_IMAGE = "/og-default.png";

// JSXを使わずに要素を組み立てる（api/ はCRAのビルド対象外のため）
const h = (type, style, children) => ({
  type,
  props: { style: { display: "flex", ...style }, children },
});

// 表示する文字だけを含む日本語フォントをGoogle Fontsから取得（TTFで返させる）
async function loadFont(text, weight) {
  const cssUrl = `https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@${weight}&text=${encodeURIComponent(text)}`;
  const cssRes = await fetch(cssUrl);
  if (!cssRes.ok) throw new Error(`font css ${cssRes.status}`);
  const match = (await cssRes.text()).match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/);
  if (!match) throw new Error("font url not found");
  const fontRes = await fetch(match[1]);
  if (!fontRes.ok) throw new Error(`font file ${fontRes.status}`);
  return fontRes.arrayBuffer();
}

function card(data) {
  const best = pickBest(data.results);
  const j = judge(best.required);

  const rows = data.results.map((r) =>
    h(
      "div",
      {
        justifyContent: "space-between",
        padding: "6px 0",
        borderBottom: `2px solid ${COLOR.text}`,
        fontSize: 26,
        color: r.key === best.key ? COLOR.accent : COLOR.text,
      },
      [
        h("div", {}, r.label),
        h("div", {}, `偏差値 ${r.deviation.toFixed(1)}　二次で必要 ${r.required.toFixed(1)}`),
      ]
    )
  );

  // 案C「判定ドーン」: ネタ判定を一番大きく、偏差値はハンコで押す
  return h(
    "div",
    {
      width: WIDTH,
      height: HEIGHT,
      flexDirection: "column",
      padding: "40px 64px",
      background: COLOR.bg,
      color: COLOR.text,
      fontFamily: "Noto Sans JP",
      position: "relative",
    },
    [
      h("div", { fontSize: 26, color: COLOR.sub }, `横国 共テ偏差値換算 ｜ ${data.year}年度・${data.track} ｜ ${best.label}`),
      h("div", { fontSize: 30, marginTop: 28, color: COLOR.sub }, "判定"),
      h(
        "div",
        {
          // 判定を必ず1行に収める（文字数＋絵文字1つ分で幅を割る）
          fontSize: Math.min(120, Math.floor(780 / ([...j.label].length + 1))),
          fontWeight: 900,
          lineHeight: 1.1,
          marginTop: 8,
          whiteSpace: "nowrap",
          letterSpacing: "-2px",
        },
        `${j.label}${j.emoji}`
      ),
      // ハンコ
      h(
        "div",
        {
          position: "absolute",
          top: 56,
          right: 56,
          width: 250,
          height: 250,
          borderRadius: 125,
          border: `10px solid ${COLOR.accent}`,
          color: COLOR.accent,
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          transform: "rotate(-12deg)",
        },
        [
          h("div", { fontSize: 34 }, "偏差値"),
          h("div", { fontSize: 88, fontWeight: 900, lineHeight: 1 }, best.deviation.toFixed(1)),
        ]
      ),
      h("div", { flexDirection: "column", marginTop: "auto" }, rows),
      // 左下はXがドメイン名のラベルを重ねるので空けておき、右下にまとめる
      h("div", { justifyContent: "flex-end", alignItems: "baseline", marginTop: 14 }, [
        h("div", { fontSize: 30, fontWeight: 900, color: COLOR.accent }, "あなたは何点？"),
        h("div", { fontSize: 20, color: COLOR.sub, marginLeft: 16 }, "yokokoku-hensachi.com ※概算"),
      ]),
    ]
  );
}

function collectText(node, out = []) {
  if (typeof node === "string") out.push(node);
  else if (Array.isArray(node)) node.forEach((n) => collectText(n, out));
  else if (node?.props) collectText(node.props.children, out);
  return out;
}

// Node.js ランタイムで動かす（@vercel/og の Edge 版はこの構成だとバンドルに失敗するため）
export async function GET(req) {
  const url = new URL(req.url);
  const data = parseShareQuery(url.searchParams);
  if (!data) return new Response("invalid parameters", { status: 400 });

  // 決まった形のURL以外は転送する（桁や余計な項目を変えて何度も画像を作らせないため）
  const canonical = buildOgQuery(data);
  if (url.searchParams.toString() !== canonical) {
    return Response.redirect(`${url.origin}${url.pathname}?${canonical}`, 308);
  }

  const element = card(data);
  const text = collectText(element).join("") + "0123456789.-";
  try {
    const [bold, black] = await Promise.all([loadFont(text, 700), loadFont(text, 900)]);
    return new ImageResponse(element, {
      width: WIDTH,
      height: HEIGHT,
      fonts: [
        { name: "Noto Sans JP", data: bold, weight: 700, style: "normal" },
        { name: "Noto Sans JP", data: black, weight: 900, style: "normal" },
      ],
      emoji: "twemoji",
      // URLにバージョンが入っているので長くキャッシュしてよい
      headers: { "Cache-Control": "public, max-age=31536000, immutable" },
    });
  } catch (e) {
    console.error("カード画像の生成に失敗しました:", e);
    // 失敗はキャッシュさせず、共通の画像を返す
    return new Response(null, {
      status: 302,
      headers: { Location: `${url.origin}${FALLBACK_IMAGE}`, "Cache-Control": "no-store" },
    });
  }
}
