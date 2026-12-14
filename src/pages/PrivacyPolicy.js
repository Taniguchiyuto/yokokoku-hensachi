import React from "react";
import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { pageStyle } from "./pageStyle";

const UPDATED = "2026年12月14日";

const PrivacyPolicy = () => (
  <div style={pageStyle}>
    <Helmet>
      <title>プライバシーポリシー｜横国偏差値換算サイト</title>
      <meta name="description" content="横国偏差値換算サイトのプライバシーポリシー。広告・アクセス解析のCookie、掲示板への投稿、お問い合わせの取り扱いについて。" />
      <meta property="og:title" content="プライバシーポリシー｜横国偏差値換算サイト" />
      <meta property="og:description" content="横国偏差値換算サイトのプライバシーポリシー。広告・アクセス解析のCookie、掲示板への投稿、お問い合わせの取り扱いについて。" />
    </Helmet>
    <h1>プライバシーポリシー</h1>
    <p>
      横国偏差値換算サイト（以下「当サイト」）における、利用者の情報の取り扱いについて定めます。
    </p>

    <h2>広告の配信について</h2>
    <p>
      当サイトは、第三者配信の広告サービス「Google アドセンス」を利用しています（利用予定を含みます）。
      Google を含む第三者配信事業者は、Cookie を使用して、利用者が当サイトや他のウェブサイトに過去にアクセスした際の情報に基づいて広告を配信します。
    </p>
    <p>
      Google が広告 Cookie を使用することにより、Google やそのパートナーは、当サイトや他のサイトへのアクセス情報に基づいて利用者に広告を表示できます。
      利用者は、
      <a href="https://adssettings.google.com/" target="_blank" rel="noopener noreferrer">広告設定</a>
      でパーソナライズ広告を無効にできます。また、
      <a href="https://www.aboutads.info/" target="_blank" rel="noopener noreferrer">www.aboutads.info</a>
      にアクセスすれば、第三者配信事業者の Cookie を無効にできます。
    </p>
    <p>
      詳しくは
      <a href="https://policies.google.com/technologies/ads?hl=ja" target="_blank" rel="noopener noreferrer">
        Google の広告に関するポリシー
      </a>
      をご覧ください。
    </p>

    <h2>アクセス解析について</h2>
    <p>
      当サイトは、サイトの改善のために「Vercel Web Analytics」および「Google アナリティクス（Firebase）」を利用しています。
      これらはページの閲覧数や利用環境などの情報を収集しますが、個人を特定する情報は含みません。
      Google アナリティクスは Cookie を使用します。データの扱いは
      <a href="https://policies.google.com/technologies/partner-sites?hl=ja" target="_blank" rel="noopener noreferrer">
        Google のポリシー
      </a>
      をご覧ください。
    </p>

    <h2>入力された点数について</h2>
    <p>
      偏差値の計算に入力された点数は、利用者のブラウザ内で計算に使うだけで、当サイトのサーバーには保存しません。
      結果をシェアする場合、シェア用のリンクには換算後の偏差値のみが含まれ、入力した点数は含まれません。
    </p>

    <h2>シェア機能の集計について</h2>
    <p>
      シェアボタンの利用回数や、シェアされたリンクからの訪問数を日ごとに集計しています。
      集計するのは回数のみで、誰がシェアしたか・どのような結果だったかは記録しません。
      同じ端末からの重複を数えないよう、ブラウザの保存領域（localStorage）に集計済みの印を保存します。
    </p>

    <h2>掲示板への投稿について</h2>
    <p>
      掲示板に投稿した内容は、投稿日時とともに当サイト上で公開されます。氏名・連絡先などの個人情報は投稿しないでください。
      法令や公序良俗に反する投稿、他者を誹謗中傷する投稿、宣伝目的の投稿などは、運営者の判断で予告なく削除することがあります。
      削除してほしい投稿がある場合は、<Link to="/about">お問い合わせ</Link>からご連絡ください。
    </p>

    <h2>お問い合わせについて</h2>
    <p>
      お問い合わせフォームに入力された内容と連絡先（任意）は、お問い合わせへの対応のためにのみ使用し、法令に基づく場合を除き第三者に提供しません。
    </p>

    <h2>免責事項</h2>
    <p>
      当サイトの偏差値は、公開されている情報をもとにした概算であり、正確性を保証するものではありません。
      当サイトの情報を利用したことによって生じた損害について、運営者は責任を負いません。
      また、当サイトからリンクする外部サイトの内容について、運営者は責任を負いません。
    </p>

    <h2>改定</h2>
    <p>
      本ポリシーは、必要に応じて予告なく改定することがあります。改定後の内容は本ページに掲載した時点から有効とします。
    </p>
    <p>制定日：{UPDATED}</p>
  </div>
);

export default PrivacyPolicy;
