// Firestore ルールのテスト。エミュレーター上で動かす:
//   npm run test:rules
// 未ログイン（API キーのみ）の利用者として REST で書き込み、許可・拒否を確かめる。
import assert from "node:assert/strict";
import { test } from "node:test";

const HOST = process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8085";
const PROJECT = "demo-rules-test";
const DB = `projects/${PROJECT}/databases/(default)/documents`;
const BASE = `http://${HOST}/v1`;

const commit = (writes) =>
  fetch(`${BASE}/${DB}:commit`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ writes }) });
const inc = (day, field, by = "1") => commit([
  { transform: { document: `${DB}/share_stats/${day}`, fieldTransforms: [{ fieldPath: field, increment: { integerValue: by } }] } },
]);
const setDoc = (day, fields) => commit([{ update: { name: `${DB}/share_stats/${day}`, fields } }]);
const int = (n) => ({ integerValue: String(n) });
const get = (day) => fetch(`${BASE}/${DB}/share_stats/${day}`);
const del = (day) => fetch(`${BASE}/${DB}/share_stats/${day}`, { method: "DELETE" });
const reset = () => fetch(`http://${HOST}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: "DELETE" });

test("新しい日に1足せる・続けて足せる・誰でも読める", async () => {
  await reset();
  assert.equal((await inc("2026-12-13", "x_click")).status, 200);
  assert.equal((await inc("2026-12-13", "x_click")).status, 200);
  assert.equal((await inc("2026-12-13", "visit_x")).status, 200);
  assert.equal((await inc("2026-12-13", "line_click")).status, 200);
  assert.equal((await inc("2026-12-13", "visit_line")).status, 200);
  const doc = await (await get("2026-12-13")).json();
  assert.equal(doc.fields.x_click.integerValue, "2");
  assert.equal(doc.fields.visit_x.integerValue, "1");
  assert.equal(doc.fields.line_click.integerValue, "1");
  assert.equal(doc.fields.visit_line.integerValue, "1");
});

test("1以外の増やし方は拒否", async () => {
  await reset();
  assert.equal((await inc("2026-12-13", "x_click", "1000")).status, 403);
  await inc("2026-12-13", "x_click");
  assert.equal((await inc("2026-12-13", "x_click", "5")).status, 403);
  assert.equal((await inc("2026-12-13", "x_click", "-1")).status, 403);
  await inc("2026-12-13", "line_click");
  assert.equal((await inc("2026-12-13", "line_click", "2")).status, 403);
  assert.equal((await inc("2026-12-13", "visit_line", "100")).status, 403);
});

test("値の上書きは拒否", async () => {
  await reset();
  await inc("2026-12-13", "x_click");
  assert.equal((await setDoc("2026-12-13", { x_click: int(999) })).status, 403);
  assert.equal((await setDoc("2026-12-14", { x_click: int(999) })).status, 403);
});

test("決まっていない項目・複数項目・変な日付は拒否", async () => {
  await reset();
  assert.equal((await inc("2026-12-13", "hack")).status, 403);
  assert.equal((await inc("not-a-date", "x_click")).status, 403);
  const both = await commit([{ transform: { document: `${DB}/share_stats/2026-12-13`, fieldTransforms: [
    { fieldPath: "x_click", increment: { integerValue: "1" } },
    { fieldPath: "copy_click", increment: { integerValue: "1" } },
  ] } }]);
  assert.equal(both.status, 403);
});

test("削除は拒否", async () => {
  await reset();
  await inc("2026-12-13", "x_click");
  assert.equal((await del("2026-12-13")).status, 403);
});

// --- 掲示板・お問い合わせ ---
const str = (v) => ({ stringValue: v });
const withServerTime = (path, fields, timeField) => commit([{
  update: { name: `${DB}/${path}`, fields },
  updateTransforms: [{ fieldPath: timeField, setToServerValue: "REQUEST_TIME" }],
}]);
const docUrl = (path) => `${BASE}/${DB}/${path}`;

test("掲示板：本文＋サーバー時刻で投稿でき、誰でも読める", async () => {
  await reset();
  assert.equal((await withServerTime("posts/p1", { content: str("hi") }, "timestamp")).status, 200);
  assert.equal((await fetch(docUrl("posts/p1"))).status, 200);
});

test("掲示板：書き換え・削除・不正な投稿は拒否", async () => {
  await reset();
  await withServerTime("posts/p1", { content: str("hi") }, "timestamp");
  assert.equal((await withServerTime("posts/p1", { content: str("改ざん") }, "timestamp")).status, 403);
  assert.equal((await fetch(docUrl("posts/p1"), { method: "DELETE" })).status, 403);
  // 時刻の偽装
  assert.equal((await commit([{ update: { name: `${DB}/posts/p2`, fields: { content: str("x"), timestamp: { timestampValue: "2030-01-01T00:00:00Z" } } } }])).status, 403);
  // 空・長すぎる・余計な項目
  assert.equal((await withServerTime("posts/p3", { content: str("") }, "timestamp")).status, 403);
  assert.equal((await withServerTime("posts/p4", { content: str("あ".repeat(1001)) }, "timestamp")).status, 403);
  assert.equal((await withServerTime("posts/p5", { content: str("x"), admin: { booleanValue: true } }, "timestamp")).status, 403);
});

test("お問い合わせ：送れるが読めない", async () => {
  await reset();
  assert.equal((await withServerTime("inquiries/q1", { message: str("質問です") }, "createdAt")).status, 200);
  assert.equal((await withServerTime("inquiries/q2", { message: str("質問"), replyTo: str("@yoko") }, "createdAt")).status, 200);
  assert.equal((await fetch(docUrl("inquiries/q1"))).status, 403);
  assert.equal((await fetch(`${BASE}/${DB}/inquiries`)).status, 403);
});

test("お問い合わせ：不正な送信は拒否", async () => {
  await reset();
  assert.equal((await withServerTime("inquiries/q1", { message: str("") }, "createdAt")).status, 403);
  assert.equal((await withServerTime("inquiries/q2", { message: str("あ".repeat(2001)) }, "createdAt")).status, 403);
  assert.equal((await withServerTime("inquiries/q3", { message: str("x"), replyTo: str("a".repeat(201)) }, "createdAt")).status, 403);
  assert.equal((await withServerTime("inquiries/q4", { message: str("x"), extra: str("y") }, "createdAt")).status, 403);
  await withServerTime("inquiries/q5", { message: str("x") }, "createdAt");
  assert.equal((await fetch(docUrl("inquiries/q5"), { method: "DELETE" })).status, 403);
});
