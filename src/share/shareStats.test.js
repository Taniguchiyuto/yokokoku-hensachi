import {
  STAT_FIELDS,
  STATS_COLLECTION,
  jstDateKey,
  claimOncePerDay,
  releaseClaim,
  isXReferrer,
  arrivalField,
  isTwitterbot,
  buildIncrementCommit,
} from "./shareStats";

const memoryStorage = () => {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
  };
};

describe("jstDateKey", () => {
  test("日本時間の日付になる（UTC 15:00 は翌日）", () => {
    expect(jstDateKey(new Date("2026-12-13T14:59:59Z"))).toBe("2026-12-13");
    expect(jstDateKey(new Date("2026-12-13T15:00:00Z"))).toBe("2026-12-14");
  });
});

describe("claimOncePerDay", () => {
  test("同じ日・同じ項目は1回だけ数える", () => {
    const s = memoryStorage();
    expect(claimOncePerDay(s, "x_click", "2026-12-13")).toBe(true);
    expect(claimOncePerDay(s, "x_click", "2026-12-13")).toBe(false);
  });
  test("別の項目・別の日は別に数える", () => {
    const s = memoryStorage();
    claimOncePerDay(s, "x_click", "2026-12-13");
    expect(claimOncePerDay(s, "copy_click", "2026-12-13")).toBe(true);
    expect(claimOncePerDay(s, "x_click", "2026-12-14")).toBe(true);
  });
  test("失敗して印を消すと、もう一度数えられる", () => {
    const s = memoryStorage();
    claimOncePerDay(s, "line_click", "2026-12-13");
    releaseClaim(s, "line_click", "2026-12-13");
    expect(claimOncePerDay(s, "line_click", "2026-12-13")).toBe(true);
  });
  test("保存できない環境では数える（落ちない）", () => {
    const broken = { getItem: () => { throw new Error("x"); }, setItem: () => { throw new Error("x"); } };
    expect(claimOncePerDay(broken, "x_click", "2026-12-13")).toBe(true);
  });
});

describe("isXReferrer", () => {
  test.each([
    ["https://t.co/abc", true],
    ["https://x.com/home", true],
    ["https://mobile.twitter.com/", true],
    ["https://line.me/", false],
    ["https://evilx.com/", false],
    ["", false],
    ["not a url", false],
  ])("%s → %s", (ref, expected) => {
    expect(isXReferrer(ref)).toBe(expected);
  });
});

describe("arrivalField", () => {
  test("src=line ならLINE経由", () => {
    expect(arrivalField({ src: "line", referrer: "" })).toBe("visit_line");
  });
  test("LINEからの参照元でもLINE経由", () => {
    expect(arrivalField({ src: null, referrer: "https://line.me" })).toBe("visit_line");
    expect(arrivalField({ src: null, referrer: "https://liff.line.me" })).toBe("visit_line");
    expect(arrivalField({ src: null, referrer: "https://evilline.me" })).toBe("visit_other");
  });
  test("src=x ならX経由", () => {
    expect(arrivalField({ src: "x", referrer: "" })).toBe("visit_x");
  });
  test("Xからの参照元でもX経由", () => {
    expect(arrivalField({ src: null, referrer: "https://t.co/a" })).toBe("visit_x");
  });
  test("それ以外はその他", () => {
    expect(arrivalField({ src: null, referrer: "https://www.google.com/" })).toBe("visit_other");
  });
});

describe("isTwitterbot", () => {
  test("Xのクローラーだけを判定する", () => {
    expect(isTwitterbot("Twitterbot/1.0")).toBe(true);
    expect(isTwitterbot("Mozilla/5.0 (iPhone)")).toBe(false);
    expect(isTwitterbot("Slackbot-LinkExpanding 1.0")).toBe(false);
    expect(isTwitterbot(null)).toBe(false);
  });
});

describe("buildIncrementCommit", () => {
  test("日付のドキュメントの項目を1増やす書き込みを作る", () => {
    const body = buildIncrementCommit("proj", "2026-12-13", "x_card_fetch");
    expect(body).toEqual({
      writes: [
        {
          transform: {
            document: `projects/proj/databases/(default)/documents/${STATS_COLLECTION}/2026-12-13`,
            fieldTransforms: [{ fieldPath: "x_card_fetch", increment: { integerValue: "1" } }],
          },
        },
      ],
    });
  });
  test("知らない項目は作らない", () => {
    expect(() => buildIncrementCommit("proj", "2026-12-13", "hack")).toThrow();
  });
  test("項目一覧", () => {
    expect(STAT_FIELDS).toEqual([
      "x_click",
      "line_click",
      "copy_click",
      "x_card_fetch",
      "visit_x",
      "visit_line",
      "visit_other",
    ]);
  });
});
