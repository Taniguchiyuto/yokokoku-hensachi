import {
  judge,
  buildResults,
  pickBest,
  buildShareQuery,
  parseShareQuery,
  buildTweetText,
  buildShareUrl,
  buildTweetUrl,
  buildLineText,
  buildLineUrl,
  isMobileDevice,
  SITE_URL,
  canonicalQuery,
  buildOgQuery,
  CARD_VERSION,
} from "./shareLogic";

describe("judge", () => {
  test.each([
    [30, "横国が手招きしてる"],
    [45, "横国が手招きしてる"],
    [45.01, "あと一押しで横国生"],
    [52, "あと一押しで横国生"],
    [55, "二次で殴り合い"],
    [58, "二次で殴り合い"],
    [60, "ここから大逆転劇"],
    [65, "ここから大逆転劇"],
    [65.1, "伝説の始まり"],
  ])("required %p -> %p", (required, expected) => {
    expect(judge(required).label).toBe(expected);
  });
});

describe("buildResults", () => {
  test("画面と同じ式で二次の必要偏差値を出す", () => {
    const results = buildResults({ 経済前期: "60.00", 経済後期: "58.00", 経営前期: "55.00" });
    expect(results.map((r) => r.key)).toEqual(["ke", "kk", "me"]);
    expect(results[0].required).toBeCloseTo(110.859 - 60);
    expect(results[1].required).toBeCloseTo(115.863 - 58);
    expect(results[2].required).toBeCloseTo(164.12 - 110);
  });

  test("偏差値は小数1桁に丸めてから判定する（URL側と揃える）", () => {
    // 65.85 は URL では 65.9 になる。画面側も 65.9 で計算しないと判定がずれる
    const [r] = buildResults({ 経済前期: "65.85" });
    expect(r.deviation).toBe(65.9);
    expect(r.required).toBeCloseTo(110.859 - 65.9);
    expect(judge(r.required).label).toBe("横国が手招きしてる");
  });

  test("マイナスの偏差値も残す", () => {
    const [r] = buildResults({ 経済前期: "-3.20" });
    expect(r.deviation).toBe(-3.2);
  });

  test("計算できなかった学部は除く", () => {
    const results = buildResults({ 経済前期: "計算できませんでした", 経済後期: "58.00", 経営前期: "NaN" });
    expect(results.map((r) => r.key)).toEqual(["kk"]);
  });
});

describe("pickBest", () => {
  test("二次の必要偏差値が一番低いものを選ぶ", () => {
    const best = pickBest([
      { key: "ke", required: 55 },
      { key: "kk", required: 48 },
      { key: "me", required: 60 },
    ]);
    expect(best.key).toBe("kk");
  });

  test("空なら null", () => {
    expect(pickBest([])).toBeNull();
  });
});

describe("share query", () => {
  const input = {
    year: "2026",
    track: "文系",
    deviation: { 経済前期: "60.123", 経済後期: "58.00", 経営前期: "計算できませんでした" },
  };

  test("偏差値を小数1桁で載せ、素点は載せない", () => {
    const q = buildShareQuery(input);
    const params = new URLSearchParams(q);
    expect(params.get("y")).toBe("2026");
    expect(params.get("t")).toBe("b");
    expect(params.get("ke")).toBe("60.1");
    expect(params.get("kk")).toBe("58.0");
    expect(params.has("me")).toBe(false);
  });

  test("組み立てたものを読み戻せる", () => {
    const parsed = parseShareQuery(new URLSearchParams(buildShareQuery(input)));
    expect(parsed.year).toBe("2026");
    expect(parsed.track).toBe("文系");
    expect(parsed.results.map((r) => [r.key, r.deviation])).toEqual([
      ["ke", 60.1],
      ["kk", 58.0],
    ]);
  });

  test("画面側とURL側で同じ結果になる", () => {
    const deviation = { 経済前期: "65.85", 経済後期: "58.04", 経営前期: "55.55" };
    const screen = buildResults(deviation);
    const parsed = parseShareQuery(new URLSearchParams(buildShareQuery({ year: "2026", track: "文系", deviation })));
    expect(parsed.results).toEqual(screen);
    expect(pickBest(parsed.results).key).toBe(pickBest(screen).key);
  });

  test("マイナスの偏差値も読み戻せる", () => {
    const parsed = parseShareQuery(new URLSearchParams("y=2026&t=b&ke=-3.2"));
    expect(parsed.results[0].deviation).toBe(-3.2);
  });

  test("決まった形のクエリを作る（余計な桁や項目を落とす）", () => {
    const parsed = parseShareQuery(new URLSearchParams("z=1&ke=60.10&t=b&y=2026"));
    expect(canonicalQuery(parsed)).toBe("y=2026&t=b&ke=60.1");
    expect(buildOgQuery(parsed)).toBe(`y=2026&t=b&ke=60.1&v=${CARD_VERSION}`);
  });

  test("知らない年度・文理は null", () => {
    expect(parseShareQuery(new URLSearchParams("y=1999&t=b&ke=60"))).toBeNull();
    expect(parseShareQuery(new URLSearchParams("y=2026&t=x&ke=60"))).toBeNull();
  });

  test("範囲外や数字でない偏差値は捨てる", () => {
    const parsed = parseShareQuery(new URLSearchParams("y=2026&t=r&ke=abc&kk=500&me=-99&x=<script>"));
    expect(parsed).toBeNull();
    const ok = parseShareQuery(new URLSearchParams("y=2026&t=r&ke=abc&kk=61.24"));
    expect(ok.track).toBe("理系");
    expect(ok.results.map((r) => r.key)).toEqual(["kk"]);
    expect(ok.results[0].deviation).toBe(61.2);
  });
});

describe("tweet", () => {
  test("判定と問いかけとハッシュタグを入れる", () => {
    const text = buildTweetText({ required: 55 });
    expect(text).toContain("「二次で殴り合い」");
    expect(text).toContain("あなたは何点？");
    expect(text).toContain("#横国偏差値");
  });

  test("シェアURLは独自ドメインの /s", () => {
    expect(buildShareUrl("y=2026&t=b&ke=60.0")).toBe(`${SITE_URL}/s?y=2026&t=b&ke=60.0`);
  });

  test("Xの投稿画面URLに文面とURLを入れる", () => {
    const url = new URL(buildTweetUrl("本文", "https://example.com/s?a=1"));
    expect(url.origin).toBe("https://x.com");
    expect(url.searchParams.get("text")).toBe("本文");
    expect(url.searchParams.get("url")).toBe("https://example.com/s?a=1");
  });
});

describe("line", () => {
  test("文はXと同じ判定で、ハッシュタグは付けない", () => {
    const text = buildLineText({ required: 55 });
    expect(text).toContain("二次で殴り合い");
    expect(text).toContain("あなたは何点？");
    expect(text).not.toContain("#");
  });
  test("LINEの共有URLに、文とリンクを改行でつないで入れる", () => {
    const url = new URL(buildLineUrl("本文", "https://example.com/s?a=1&src=line"));
    expect(url.origin + url.pathname).toBe("https://line.me/R/share");
    expect(url.searchParams.get("text")).toBe("本文\nhttps://example.com/s?a=1&src=line");
  });
});

describe("line on PC", () => {
  test("PCでは Web 版の共有ページに、リンクと文を渡す", () => {
    const url = new URL(buildLineUrl("本文", "https://example.com/s?a=1&src=line", { mobile: false }));
    expect(url.origin + url.pathname).toBe("https://social-plugins.line.me/lineit/share");
    expect(url.searchParams.get("url")).toBe("https://example.com/s?a=1&src=line");
    expect(url.searchParams.get("text")).toBe("本文");
  });
});

describe("isMobileDevice", () => {
  test.each([
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)", 5, true],
    ["Mozilla/5.0 (Linux; Android 14; Pixel 8)", 5, true],
    ["Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 5, true], // iPadOS
    ["Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 0, false],
    ["Mozilla/5.0 (Windows NT 10.0; Win64; x64)", 0, false],
  ])("%s / touch %d → %s", (ua, touch, expected) => {
    expect(isMobileDevice(ua, touch)).toBe(expected);
  });
});
