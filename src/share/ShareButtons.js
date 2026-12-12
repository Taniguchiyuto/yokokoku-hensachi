import React, { useState, useRef, useEffect } from "react";
import {
  buildResults,
  pickBest,
  buildShareQuery,
  buildShareUrl,
  buildTweetText,
  buildTweetUrl,
} from "./shareLogic";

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
  const tweetUrl = buildTweetUrl(buildTweetText(best), shareUrl);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      window.prompt("このリンクをコピーしてください", shareUrl);
    }
  };

  return (
    <div style={{ display: "flex", gap: "10px", marginTop: "20px" }}>
      <a
        href={tweetUrl}
        target="_blank"
        rel="noopener noreferrer"
        style={{
          ...buttonStyle,
          backgroundColor: "#000",
          color: "#fff",
          textAlign: "center",
          textDecoration: "none",
        }}
      >
        𝕏でシェア
      </a>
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
