import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../firebaseApp";
import { validateInquiry, MESSAGE_MAX, REPLY_TO_MAX } from "../contact/inquiry";
import { pageStyle } from "./pageStyle";

const fieldStyle = {
  width: "100%",
  boxSizing: "border-box",
  padding: "10px",
  fontSize: "16px",
  border: "1px solid #ccc",
  borderRadius: "6px",
};

const ContactForm = () => {
  const [message, setMessage] = useState("");
  const [replyTo, setReplyTo] = useState("");
  const [status, setStatus] = useState("idle"); // idle | sending | sent
  const [error, setError] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    if (status === "sending") return;
    const v = validateInquiry({ message, replyTo });
    if (!v.ok) {
      setError(v.error);
      return;
    }
    setError(null);
    setStatus("sending");
    try {
      await addDoc(collection(db, "inquiries"), { ...v.data, createdAt: serverTimestamp() });
      setStatus("sent");
      setMessage("");
      setReplyTo("");
    } catch (err) {
      setStatus("idle");
      setError("送信できませんでした。時間をおいてもう一度お試しください。");
    }
  };

  if (status === "sent") {
    return <p role="status">送信しました。お問い合わせありがとうございます。</p>;
  }

  return (
    <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
      <label>
        お問い合わせ内容（必須）
        <textarea
          name="message"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          maxLength={MESSAGE_MAX}
          rows={6}
          style={fieldStyle}
        />
      </label>
      <label>
        返信先（任意：メールアドレスや X のアカウントなど）
        <input
          name="replyTo"
          value={replyTo}
          onChange={(e) => setReplyTo(e.target.value)}
          maxLength={REPLY_TO_MAX}
          style={fieldStyle}
        />
      </label>
      {error && (
        <p role="alert" style={{ color: "#c00", margin: 0 }}>
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={status === "sending"}
        style={{ padding: "12px", fontSize: "16px", fontWeight: "bold", borderRadius: "6px", border: "none", background: "#1259D6", color: "#fff", cursor: "pointer" }}
      >
        {status === "sending" ? "送信中…" : "送信する"}
      </button>
    </form>
  );
};

const About = () => (
  <div style={pageStyle}>
    <Helmet>
      <title>運営者情報・お問い合わせ｜横国偏差値換算サイト</title>
      <meta name="description" content="横国偏差値換算サイトの運営者情報とお問い合わせフォーム。" />
      <meta property="og:title" content="運営者情報・お問い合わせ｜横国偏差値換算サイト" />
      <meta property="og:description" content="横国偏差値換算サイトの運営者情報とお問い合わせフォーム。" />
    </Helmet>
    <h1>運営者情報</h1>
    <dl>
      <dt><strong>サイト名</strong></dt>
      <dd>横国偏差値換算サイト</dd>
      <dt><strong>URL</strong></dt>
      <dd>https://yokokoku-hensachi.com</dd>
      <dt><strong>運営者</strong></dt>
      <dd>横国偏差値換算サイト運営者</dd>
      <dt><strong>サイトの目的</strong></dt>
      <dd>
        横浜国立大学（経済学部・経営学部）を目指す受験生が、共通テストの得点から大まかな偏差値と、二次試験で必要な偏差値の目安を確認できるようにするためのサイトです。
      </dd>
    </dl>
    <p>
      個人情報の取り扱いについては<Link to="/privacy">プライバシーポリシー</Link>をご覧ください。
    </p>

    <h2>お問い合わせ</h2>
    <p>
      サイトへのご意見・誤りのご指摘・掲示板の投稿の削除依頼などは、以下のフォームからお送りください。
      返信が必要な場合は返信先をご記入ください。
    </p>
    <ContactForm />
  </div>
);

export default About;
