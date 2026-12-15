// AdSense 審査向けのページ（プライバシーポリシー・運営者情報）と ads.txt
const { test, expect } = require("@playwright/test");

test("フッターからプライバシーポリシーと運営者情報に移動できる", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "プライバシーポリシー" }).click();
  await expect(page).toHaveURL(/\/privacy$/);
  await expect(page.getByRole("heading", { name: "プライバシーポリシー", level: 1 })).toBeVisible();
  await expect(page.getByText("Google アドセンス")).toBeVisible();
  await expect(page).toHaveTitle(/プライバシーポリシー/);

  await page.getByRole("link", { name: "運営者情報・お問い合わせ" }).click();
  await expect(page).toHaveURL(/\/about$/);
  await expect(page.getByRole("heading", { name: "運営者情報" })).toBeVisible();

  // トップに戻ると計算画面がある
  await page.getByRole("link", { name: "トップ" }).click();
  await expect(page.getByRole("button", { name: "次へ" })).toBeVisible();
});

test("URLを直接開いてもページが出る", async ({ page }) => {
  await page.goto("/privacy");
  await expect(page.getByRole("heading", { name: "プライバシーポリシー", level: 1 })).toBeVisible();
  await page.goto("/about");
  await expect(page.getByRole("heading", { name: "お問い合わせ" })).toBeVisible();
});

test("お問い合わせは空では送れない（本番には送らない）", async ({ page }) => {
  await page.goto("/about");
  await page.getByRole("button", { name: "送信する" }).click();
  await expect(page.getByRole("alert")).toHaveText("お問い合わせ内容を入力してください");
});

test("ads.txt に運営者IDがある", async ({ request }) => {
  const res = await request.get("/ads.txt");
  expect(res.status()).toBe(200);
  expect(await res.text()).toContain("google.com, pub-5243433011671853, DIRECT, f08c47fec0942fa0");
});

test("存在しないURLは「ページが見つかりません」、偏差値計算のURLはトップと同じ", async ({ page }) => {
  await page.goto("/no-such-page");
  await expect(page.getByRole("heading", { name: "ページが見つかりません" })).toBeVisible();
  await page.goto("/calculate-score");
  await expect(page.getByRole("button", { name: "次へ" })).toBeVisible();
});

test("上のメニューは全部どこかに移動できる", async ({ page }) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "ページ内メニュー" });
  const links = nav.getByRole("link");
  await expect(links).toHaveCount(3);
  for (const href of await links.evaluateAll((as) => as.map((a) => a.getAttribute("href")))) {
    expect(href).toBeTruthy();
  }
  await nav.getByRole("link", { name: "掲示板" }).click();
  await expect(page).toHaveURL(/#board$/);
  await expect(page.getByRole("heading", { name: "掲示板" })).toBeInViewport();
  await nav.getByRole("link", { name: "偏差値を計算する" }).click();
  await expect(page).toHaveURL(/#calculator$/);
  await expect(page.getByRole("heading", { name: "① 年度・文理選択" })).toBeInViewport();
  // 古い説明文が残っていない
  await expect(page.getByText("2023年度における")).toHaveCount(0);
});
