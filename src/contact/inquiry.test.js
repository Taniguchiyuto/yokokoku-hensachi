import { validateInquiry, MESSAGE_MAX, REPLY_TO_MAX } from "./inquiry";

describe("validateInquiry", () => {
  test("本文だけでも送れる（前後の空白は除く）", () => {
    expect(validateInquiry({ message: "  こんにちは  ", replyTo: "" })).toEqual({
      ok: true,
      data: { message: "こんにちは" },
    });
  });
  test("連絡先があれば付ける", () => {
    expect(validateInquiry({ message: "質問", replyTo: " @yoko " }).data).toEqual({
      message: "質問",
      replyTo: "@yoko",
    });
  });
  test("本文が空なら送れない", () => {
    expect(validateInquiry({ message: "   ", replyTo: "" })).toEqual({ ok: false, error: "お問い合わせ内容を入力してください" });
  });
  test("長すぎる本文・連絡先は送れない", () => {
    expect(validateInquiry({ message: "あ".repeat(MESSAGE_MAX + 1), replyTo: "" }).ok).toBe(false);
    expect(validateInquiry({ message: "あ".repeat(MESSAGE_MAX), replyTo: "" }).ok).toBe(true);
    expect(validateInquiry({ message: "質問", replyTo: "a".repeat(REPLY_TO_MAX + 1) }).ok).toBe(false);
  });
});
