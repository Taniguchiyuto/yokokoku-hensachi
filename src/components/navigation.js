// navigation.js
import React from "react";
import "./navigation.css";

// ページ内の場所へなめらかに移動する（URL に #… も残す）
const scrollTo = (id) => (e) => {
  const el = document.getElementById(id);
  if (!el) return; // 見つからなければ通常のリンクとして動かす
  e.preventDefault();
  el.scrollIntoView({ behavior: "smooth", block: "start" });
  window.history.replaceState(null, "", `#${id}`);
};

const Navigation = () => {
  return (
    <nav className="navigation" aria-label="ページ内メニュー">
      <a href="#calculator" onClick={scrollTo("calculator")}>
        偏差値を計算する
      </a>
      <a href="#board" onClick={scrollTo("board")}>
        掲示板
      </a>
      <a
        href="https://www.ynu.ac.jp/exam/faculty/enforce/pdf/R5_01-3.pdf"
        target="_blank"
        rel="noopener noreferrer"
        className="hide-on-small"
      >
        得点開示（2023年度・大学公式）
      </a>
    </nav>
  );
};

export default Navigation;
