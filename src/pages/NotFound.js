import React from "react";
import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { pageStyle } from "./pageStyle";

const NotFound = () => (
  <div style={pageStyle}>
    <Helmet>
      <title>ページが見つかりません｜横国偏差値換算サイト</title>
      <meta name="robots" content="noindex" />
    </Helmet>
    <h1>ページが見つかりません</h1>
    <p>
      お探しのページは存在しないか、移動した可能性があります。
      <Link to="/">トップページ</Link>から偏差値を計算できます。
    </p>
  </div>
);

export default NotFound;
