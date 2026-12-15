// navigation.js
import React, { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import "./navigation.css";

const reducedMotion = () =>
  typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// ページ内の場所へ移動し、キーボード操作の位置もそこへ移す
export function scrollToSection(id, { smooth = true } = {}) {
  const el = document.getElementById(id);
  if (!el) return false;
  el.scrollIntoView({ behavior: smooth && !reducedMotion() ? "smooth" : "auto", block: "start" });
  el.focus({ preventScroll: true });
  return true;
}

// #board などで開かれたら、描画のあとにその場所へ移動する
export function useScrollToHashOnMount() {
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (id) scrollToSection(id, { smooth: false });
  }, []);
}

const Navigation = () => {
  const navigate = useNavigate();

  const onSectionClick = (id) => (e) => {
    // ⌘/Ctrl/Shift/Alt＋クリックや中ボタンは、普通のリンクとして新しいタブなどで開かせる
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (!document.getElementById(id)) return;
    e.preventDefault();
    scrollToSection(id);
    navigate({ hash: id }, { replace: true });
  };

  return (
    <nav className="navigation" aria-label="ページ内メニュー">
      <a href="#calculator" onClick={onSectionClick("calculator")}>
        偏差値を計算する
      </a>
      <a href="#board" onClick={onSectionClick("board")}>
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
