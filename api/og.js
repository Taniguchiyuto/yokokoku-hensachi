// シェア用の画像カード（1200x630）を作る。/api/og?y=2026&t=b&ke=60.1...
import { ImageResponse } from "@vercel/og";
import { parseShareQuery, pickBest, judge } from "../src/share/shareLogic.js";

const WIDTH = 1200;
const HEIGHT = 630;

// JSXを使わずに要素を組み立てる（api/ はCRAのビルド対象外のため）
const h = (type, style, children) => ({
  type,
  props: { style: { display: "flex", ...style }, children },
});

// 表示する文字だけを含む日本語フォントをGoogle Fontsから取得（TTFで返させる）
async function loadFont(text) {
  const cssUrl = `https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@700&text=${encodeURIComponent(text)}`;
  const css = await (await fetch(cssUrl)).text();
  const match = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/);
  if (!match) throw new Error("font not found");
  return (await fetch(match[1])).arrayBuffer();
}

function card(data) {
  const best = pickBest(data.results);
  const j = judge(best.required);

  const rows = data.results.map((r) =>
    h(
      "div",
      {
        justifyContent: "space-between",
        padding: "10px 0",
        borderBottom: "1px solid rgba(255,255,255,0.2)",
        fontSize: 30,
        color: r.key === best.key ? "#FFD54F" : "#fff",
      },
      [
        h("div", {}, r.label),
        h("div", {}, `偏差値 ${r.deviation.toFixed(1)}　二次で必要 ${r.required.toFixed(1)}`),
      ]
    )
  );

  return h(
    "div",
    {
      width: WIDTH,
      height: HEIGHT,
      flexDirection: "column",
      padding: "48px 64px",
      background: "linear-gradient(135deg, #0B2A5B 0%, #123E85 100%)",
      color: "#fff",
      fontFamily: "Noto Sans JP",
    },
    [
      h("div", { fontSize: 28, opacity: 0.85 }, `横国 共テ偏差値換算 ｜ ${data.year}年度・${data.track}`),
      h("div", { alignItems: "baseline", marginTop: 16 }, [
        h("div", { fontSize: 44 }, best.label),
        h("div", { fontSize: 96, marginLeft: 24, color: "#FFD54F" }, best.deviation.toFixed(1)),
      ]),
      h("div", { fontSize: 56, marginTop: 4 }, `「${j.label}」${j.emoji}`),
      h("div", { flexDirection: "column", marginTop: 24 }, rows),
      // 左下はXがドメイン名のラベルを重ねるので空けておき、右下にまとめる
      h("div", { justifyContent: "flex-end", marginTop: "auto", fontSize: 22, opacity: 0.8 }, [
        h("div", {}, "yokokoku-hensachi.com　※公開データを元にした概算です"),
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
  const data = parseShareQuery(new URL(req.url).searchParams);
  if (!data) return new Response("invalid parameters", { status: 400 });

  const element = card(data);
  const text = collectText(element).join("") + "0123456789.";
  const font = await loadFont(text);

  return new ImageResponse(element, {
    width: WIDTH,
    height: HEIGHT,
    fonts: [{ name: "Noto Sans JP", data: font, weight: 700, style: "normal" }],
    emoji: "twemoji",
    headers: { "Cache-Control": "public, max-age=31536000, immutable" },
  });
}
