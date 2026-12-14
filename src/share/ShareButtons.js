import React, { useState, useRef, useEffect } from "react";
import {
  buildResults,
  pickBest,
  buildShareQuery,
  buildShareUrl,
  buildTweetText,
  buildTweetUrl,
  buildLineText,
  buildLineUrl,
  isMobileDevice,
} from "./shareLogic";
import { recordShareStat } from "./recordShareStat";

const buttonStyle = {
  padding: "12px 20px",
  border: "none",
  borderRadius: "6px",
  fontSize: "16px",
  fontWeight: "bold",
  cursor: "pointer",
  flex: 1,
};

const ShareButtons = ({ year, track, deviation }) => {
  const [copied, setCopied] = useState(false);
  const timer = useRef(null);
  // 画面を離れたらタイマーを止める
  useEffect(() => () => clearTimeout(timer.current), []);

  const best = pickBest(buildResults(deviation));
  if (!best) return null; // 結果がない年度・入力ではシェアしない

  const shareUrl = buildShareUrl(buildShareQuery({ year, track, deviation }));
  // X に貼るリンクには src=x を付け、X から来た人を数えられるようにする
  const tweetUrl = buildTweetUrl(buildTweetText(best), `${shareUrl}&src=x`);
  const mobile = isMobileDevice(navigator.userAgent, navigator.maxTouchPoints);
  const lineUrl = buildLineUrl(buildLineText(best), `${shareUrl}&src=line`, { mobile });

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      recordShareStat("copy_click");
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      window.prompt("このリンクをコピーしてください", shareUrl);
    }
  };

  const linkButton = (bg, color) => ({
    ...buttonStyle,
    backgroundColor: bg,
    color,
    textAlign: "center",
    textDecoration: "none",
  });

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginTop: "20px" }}>
      <div style={{ display: "flex", gap: "10px" }}>
        <a
          href={tweetUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => recordShareStat("x_click")}
          style={linkButton("#000", "#fff")}
        >
          𝕏でシェア
        </a>
        <a
          href={lineUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => recordShareStat("line_click")}
          style={linkButton("#06C755", "#fff")}
        >
          LINEで送る
        </a>
      </div>
      <button
        type="button"
        onClick={copyLink}
        style={{ ...buttonStyle, backgroundColor: "#eee", color: "#333" }}
      >
        {copied ? "コピーしました" : "リンクをコピー"}
      </button>
    </div>
  );
};

export default ShareButtons;
