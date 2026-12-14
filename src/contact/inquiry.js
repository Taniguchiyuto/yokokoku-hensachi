// お問い合わせの入力チェック（Firestore のルールと同じ上限）
export const MESSAGE_MAX = 2000;
export const REPLY_TO_MAX = 200;

export function validateInquiry({ message, replyTo }) {
  const m = String(message ?? "").trim();
  const r = String(replyTo ?? "").trim();
  if (m === "") return { ok: false, error: "お問い合わせ内容を入力してください" };
  if (m.length > MESSAGE_MAX) return { ok: false, error: `お問い合わせ内容は${MESSAGE_MAX}文字以内にしてください` };
  if (r.length > REPLY_TO_MAX) return { ok: false, error: `連絡先は${REPLY_TO_MAX}文字以内にしてください` };
  return { ok: true, data: r === "" ? { message: m } : { message: m, replyTo: r } };
}
