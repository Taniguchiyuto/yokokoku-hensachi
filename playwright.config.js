// E2Eテスト。API関数（/s, /api/og）も動かすため vercel dev を使う
const { defineConfig } = require("@playwright/test");

const PORT = 3001;

module.exports = defineConfig({
  testDir: "./e2e",
  timeout: 120_000,
  outputDir: "./e2e-results",
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: "ja-JP",
  },
  webServer: {
    command: `BROWSER=none npx vercel dev --listen ${PORT} --yes`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: true,
    timeout: 180_000,
  },
});
