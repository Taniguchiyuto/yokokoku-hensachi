import React from "react";
import { Link } from "react-router-dom";
import "./Footer.css";

const Footer = () => {
  return (
    <footer className="footer">
      <nav className="footer-links">
        <Link to="/">トップ</Link>
        <Link to="/about">運営者情報・お問い合わせ</Link>
        <Link to="/privacy">プライバシーポリシー</Link>
      </nav>
      <img src="/ynu.png" alt="横浜国立大学" className="footer-image" />
    </footer>
  );
};

export default Footer;
