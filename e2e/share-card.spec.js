// 結果画面からシェアし、Xがカードを作るのと同じ手順（クローラーとしてOGPを読む→画像を取る）を
// 手元で再現する。最後にXのタイムライン風に並べたスクリーンショットを e2e-results/ に保存する。
const { test, expect } = require("@playwright/test");

const PROD_ORIGIN = "https://yokokoku-hensachi.com";
const TWITTERBOT_UA = "Twitterbot/1.0";

const SCORES = {
  japanese: "160",
  socialStudies1: "80",
  socialStudies2: "75",
  math1: "80",
  math2: "75",
  englishR: "85",
  englishL: "80",
  information: "80",
  science: "80",
};

async function showResult(page) {
  await page.goto("/");
  await page.locator("select").nth(0).selectOption("2026");
  await page.locator("select").nth(1).selectOption("文系");
  await page.getByRole("button", { name: "次へ" }).click();
  for (const [name, value] of Object.entries(SCORES)) {
    await page.locator(`input[name="${name}"]`).fill(value);
  }
  await page.getByRole("button", { name: "次へ" }).click();
  await expect(page.getByRole("heading", { name: "③ 偏差値換算結果" })).toBeVisible();
}

// クローラーとしてシェアページを読み、OGPのmetaを取り出す
async function readCardMeta(request, shareUrl) {
  const res = await request.get(shareUrl, {
    headers: { "User-Agent": TWITTERBOT_UA },
    maxRedirects: 0,
  });
  expect(res.status()).toBe(200);
  const html = await res.text();
  const meta = {};
  for (const m of html.matchAll(/<meta (?:property|name)="([^"]+)" content="([^"]*)">/g)) {
    meta[m[1]] = m[2].replace(/&amp;/g, "&").replace(/&quot;/g, '"');
  }
  return meta;
}

test("結果をシェアすると、Xで大きな画像カードが出る", async ({ page, request }, testInfo) => {
  await showResult(page);

  // 1. シェアボタン
  const shareLink = page.getByRole("link", { name: "𝕏でシェア" });
  await expect(shareLink).toBeVisible();
  await expect(page.getByRole("button", { name: "リンクをコピー" })).toBeVisible();
  await page.screenshot({ path: "e2e-results/result-screen.png", fullPage: true });

  const intent = new URL(await shareLink.getAttribute("href"));
  expect(intent.origin).toBe("https://x.com");
  const tweetText = intent.searchParams.get("text");
  const prodShareUrl = intent.searchParams.get("url");
  expect(tweetText).toContain("#横国偏差値");
  expect(prodShareUrl.startsWith(`${PROD_ORIGIN}/s?`)).toBe(true);
  // 素点はURLに載らない
  expect(prodShareUrl).not.toMatch(/japanese|englishR|160/);

  // 2. 本番ドメインのURLを手元に向け替えて、クローラーとして読む
  const localShareUrl = prodShareUrl.replace(PROD_ORIGIN, testInfo.project.use.baseURL);
  const meta = await readCardMeta(request, localShareUrl);
  expect(meta["twitter:card"]).toBe("summary_large_image");
  expect(meta["og:title"]).toContain("偏差値");
  expect(meta["og:image:width"]).toBe("1200");
  expect(meta["og:image:height"]).toBe("630");

  // 3. カード画像（バージョン付きの決まった形のURL）
  expect(meta["twitter:image"]).toMatch(/\/api\/og\?y=2026&t=b&ke=[-\d.]+&kk=[-\d.]+&me=[-\d.]+&v=\d+$/);
  const img = await request.get(meta["twitter:image"], { headers: { "User-Agent": TWITTERBOT_UA }, maxRedirects: 0 });
  expect(img.status()).toBe(200);
  expect(img.headers()["content-type"]).toBe("image/png");
  const imgBase64 = (await img.body()).toString("base64");

  // 4. Xのタイムライン風に並べて撮影（見た目の確認用。Xそのものの描画ではない）
  const domain = new URL(PROD_ORIGIN).host;
  const textHtml = tweetText
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/#(\S+)/g, '<span class="link">#$1</span>');
  await page.setViewportSize({ width: 600, height: 700 });
  await page.setContent(`
    <style>
      body { margin: 0; background: #fff; font-family: -apple-system, "Hiragino Sans", sans-serif; color: #0f1419; }
      .tweet { display: flex; gap: 12px; padding: 12px 16px; border-bottom: 1px solid #eff3f4; }
      .avatar { width: 40px; height: 40px; border-radius: 50%; background: #cfd9de; flex: none; }
      .name { font-weight: 700; } .handle { color: #536471; }
      .text { margin: 2px 0 12px; font-size: 15px; line-height: 20px; white-space: pre-wrap; }
      .link { color: #1d9bf0; }
      .card { position: relative; border: 1px solid #cfd9de; border-radius: 16px; overflow: hidden; }
      .card img { display: block; width: 100%; aspect-ratio: 1.91 / 1; object-fit: cover; }
      .domain { position: absolute; left: 12px; bottom: 12px; background: rgba(0,0,0,.77); color: #fff;
                font-size: 13px; padding: 0 4px; border-radius: 4px; line-height: 20px; }
      .from { color: #536471; font-size: 13px; margin-top: 4px; }
    </style>
    <div class="tweet">
      <div class="avatar"></div>
      <div style="flex:1; min-width:0">
        <div><span class="name">受験生</span> <span class="handle">@juken_taro · 1分</span></div>
        <div class="text">${textHtml}</div>
        <div class="card">
          <img src="data:image/png;base64,${imgBase64}">
          <div class="domain">${domain}</div>
        </div>
        <div class="from">${domain} からのリンク</div>
      </div>
    </div>`);
  await page.locator(".tweet").screenshot({ path: "e2e-results/x-card-preview.png" });
});

test("不正なシェアURLはトップへ戻し、画像は作らない", async ({ request }) => {
  const share = await request.get("/s?y=1999&t=z&ke=60", { maxRedirects: 0 });
  expect(share.status()).toBe(302);
  const og = await request.get("/api/og?y=2026&t=b&ke=999");
  expect(og.status()).toBe(400);
});

test("画像URLは決まった形に揃え、共通画像も用意されている", async ({ request }) => {
  const res = await request.get("/api/og?z=1&ke=60.10&t=b&y=2026", { maxRedirects: 0 });
  expect(res.status()).toBe(308);
  expect(res.headers()["location"]).toMatch(/\/api\/og\?y=2026&t=b&ke=60\.1&v=\d+$/);

  const fallback = await request.get("/og-default.png");
  expect(fallback.status()).toBe(200);
  expect(fallback.headers()["content-type"]).toBe("image/png");
});

// シェアの集計：手元では本番に書き込まず、コンソールに [share-stat] 項目名 を出す
test("シェアの各タイミングで集計が呼ばれる", async ({ page, context }, testInfo) => {
  const stats = [];
  page.on("console", (msg) => {
    const m = msg.text().match(/^\[share-stat\] (\w+)$/);
    if (m) stats.push(m[1]);
  });

  await showResult(page);
  const shareLink = page.getByRole("link", { name: "𝕏でシェア" });
  const intent = new URL(await shareLink.getAttribute("href"));
  // X に貼るリンクには src=x が付く
  const tweetedUrl = new URL(intent.searchParams.get("url"));
  expect(tweetedUrl.searchParams.get("src")).toBe("x");

  // 𝕏でシェア（新しいタブは開かせない）
  await context.route("https://x.com/**", (route) => route.abort());
  await shareLink.click();
  await expect.poll(() => stats).toContain("x_click");

  // LINEで送る：文とリンク（src=line）が入り、押すと数える
  // （e2e は PC のブラウザなので、Web 版の共有ページになる）
  await context.route("https://social-plugins.line.me/**", (route) => route.abort());
  const lineLink = page.getByRole("link", { name: "LINEで送る" });
  const lineIntent = new URL(await lineLink.getAttribute("href"));
  expect(lineIntent.origin + lineIntent.pathname).toBe("https://social-plugins.line.me/lineit/share");
  const lineText = lineIntent.searchParams.get("text");
  expect(lineText).toContain("あなたは何点？");
  expect(lineText).not.toContain("#横国偏差値");
  const lineSharedUrl = new URL(lineIntent.searchParams.get("url"));
  expect(lineSharedUrl.searchParams.get("src")).toBe("line");
  await lineLink.click();
  await expect.poll(() => stats).toContain("line_click");

  // リンクをコピー
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: "リンクをコピー" }).click();
  await expect(page.getByRole("button", { name: "コピーしました" })).toBeVisible();
  await expect.poll(() => stats).toContain("copy_click");

  // X で投稿されたリンクを人が開いた → トップに戻り、X経由として数えて目印を消す
  const base = testInfo.project.use.baseURL;
  await page.goto(`${base}/s${tweetedUrl.search}`);
  await expect.poll(() => stats).toContain("visit_x");
  await expect(page).toHaveURL(`${base}/`);

  // LINE で送られたリンクを開いた → LINE経由
  await page.goto(`${base}/s${lineSharedUrl.search}`);
  await expect.poll(() => stats).toContain("visit_line");

  // src なし（コピーしたリンクを開いた）→ その他
  const copiedUrl = new URL(await page.evaluate(() => navigator.clipboard.readText()).catch(() => tweetedUrl.href));
  copiedUrl.searchParams.delete("src");
  await page.goto(`${base}/s${copiedUrl.search}`);
  await expect.poll(() => stats).toContain("visit_other");
});

test("スマホでは LINE アプリの共有URLになる", async ({ browser }, testInfo) => {
  const ctx = await browser.newContext({
    baseURL: testInfo.project.use.baseURL,
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148",
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  try {
    const page = await ctx.newPage();
    await showResult(page);
    const href = await page.getByRole("link", { name: "LINEで送る" }).getAttribute("href");
    const url = new URL(href);
    expect(url.origin + url.pathname).toBe("https://line.me/R/share");
    const [text, link] = url.searchParams.get("text").split("\n");
    expect(text).toContain("あなたは何点？");
    expect(new URL(link).searchParams.get("src")).toBe("line");
    await page.screenshot({ path: "e2e-results/result-screen-mobile.png", fullPage: false });
    await page.getByRole("link", { name: "LINEで送る" }).scrollIntoViewIfNeeded();
    await page.screenshot({ path: "e2e-results/share-buttons-mobile.png" });
  } finally {
    await ctx.close();
  }
});
