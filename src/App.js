import React, { useEffect } from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  useLocation,
} from "react-router-dom";
import { Analytics } from "@vercel/analytics/react";
import Navigation, { useScrollToHashOnMount } from "./components/navigation";
import Header from "./components/Header";
import Main from "./components/Main";
import Footer from "./components/Footer";
import "./App.css";
import { Helmet, HelmetProvider } from "react-helmet-async";
import BulletinBoard from "./coment.tsx";
import CalculateScore from "./CalculateScore.js";
import { CSSTransition } from "react-transition-group"; // 追加
import { recordShareArrival } from "./share/recordShareStat";
import PrivacyPolicy from "./pages/PrivacyPolicy";
import About from "./pages/About";
import NotFound from "./pages/NotFound";

const App = () => {
  // シェアURLから来た人を数える
  useEffect(() => {
    recordShareArrival();
  }, []);

  return (
    <HelmetProvider>
      <Router>
        <div className="App">
          <Helmet>
            <title>横国偏差値換算サイト</title>

            <meta
              name="description"
              content="横浜国立大学 経済学部・経営学部の入試データ（2023・2025・2026年度）をもとに、共通テストの得点から大まかな偏差値と、二次試験で必要な偏差値の目安を計算するサイトです。"
            />
            <meta
              name="keywords"
              content="横浜国立大学, 共通テスト, 偏差値, 経済学部, 経営学部"
            />
            <meta property="og:title" content="横国偏差値換算サイト" />
            <meta
              property="og:description"
              content="横浜国立大学 経済学部・経営学部の入試データ（2023・2025・2026年度）をもとに、共通テストの得点から大まかな偏差値と、二次試験で必要な偏差値の目安を計算するサイトです。"
            />
            <meta property="og:type" content="website" />
          </Helmet>
          <Analytics />
          <CSSTransition
            in={true}
            appear={true}
            timeout={500}
            classNames="header-fade"
          >
            <div>
              <Header />
            </div>
          </CSSTransition>
          <Routes>
            <Route path="/privacy" element={<PrivacyPolicy />} />
            <Route path="/about" element={<About />} />
            <Route path="/" element={<Home />} />
            {/* メニューの「偏差値計算」はこのURLに移動するので、トップと同じ内容を出す */}
            <Route path="/calculate-score" element={<Home />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
          <Footer />
        </div>
      </Router>
    </HelmetProvider>
  );
};


// トップページ（計算・掲示板）
const Home = () => {
  useScrollToHashOnMount();
  return (
  <>
    <Navigation />
    {/* Mainを条件付きで表示 */}

    {/* <Routes>
      <Route path="/calculate-score" element={<CalculateScore />} />
    </Routes> */}

    <p>
      横浜国立大学 経済学部・経営学部の入試データ（2023・2025・2026年度）をもとに、共通テストの得点から大まかな偏差値と、二次試験で必要な偏差値の目安を計算するサイトです。
    </p>
    {/* Mainを条件付きで表示 */}
    {/* <MainVisibilityManager /> */}
    <CalculateScore />
    {/* <Main /> */}
    <BulletinBoard />
    <p>
      当サイトは、公開されているデータネットの情報を元に作成しておりますが、多少の誤差が含まれている可能性がございます。そのため、情報の正確性については万全を期しておりますが、完全な保証はできかねますので、ご了承ください。
    </p>
    <p>
      横浜国立大学の図書館の写真:著者:
      <span>
        <a
          href="https://commons.wikimedia.org/wiki/User:On-chan"
          target="_blank"
          rel="noopener noreferrer"
        >
          On-chan
        </a>
      </span>
      CC 表示-継承 3.0
    </p>
  </>
  );
};

//パスに応じてMainを表示するか判定する関数

const MainVisibilityManager = () => {
  const location = useLocation(); // 現在のURLを取得
  const shouldShowMain = location.pathname !== "/calculate-score"; // Mainを表示するか判定

  return shouldShowMain ? <Main /> : null; // 条件付きでMainをレンダリング
};

export default App;
