import {
  judge,
  buildResults,
  pickBest,
  buildShareQuery,
  parseShareQuery,
  buildTweetText,
  buildShareUrl,
  buildTweetUrl,
  SITE_URL,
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

  test("知らない年度・文理は null", () => {
    expect(parseShareQuery(new URLSearchParams("y=1999&t=b&ke=60"))).toBeNull();
    expect(parseShareQuery(new URLSearchParams("y=2026&t=x&ke=60"))).toBeNull();
  });

  test("範囲外や数字でない偏差値は捨てる", () => {
    const parsed = parseShareQuery(new URLSearchParams("y=2026&t=r&ke=abc&kk=500&me=-3&x=<script>"));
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
