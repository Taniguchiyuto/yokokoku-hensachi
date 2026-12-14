// シェアの効果を数えるための共通処理（画面とサーバーの両方で使う）。
// Firestore の share_stats/{日本時間の日付} に、項目ごとの回数だけを記録する。
// 誰が・何点だったかは記録しない。
// 画面側の項目は同じブラウザから1日1回までしか数えないので、「その日に〜した人数（ブラウザ単位）」になる。

export const STATS_COLLECTION = "share_stats";

export const STAT_FIELDS = [
  "x_click", //       「𝕏でシェア」を押した人数
  "line_click", //    「LINEで送る」を押した人数
  "copy_click", //    「リンクをコピー」でコピーした人数
  "x_card_fetch", //  X がカードを読みに来た（投稿画面にURLが貼られた目安）
  "visit_x", //       シェアURLから来た人数（X経由）
  "visit_line", //    シェアURLから来た人数（LINE経由）
  "visit_other", //   シェアURLから来た人数（コピーしたリンクなど、それ以外）
];

export function jstDateKey(now = new Date()) {
  return new Date(now.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

// 同じブラウザからは項目ごとに1日1回だけ数える。数えてよければ true
export function claimOncePerDay(storage, field, dateKey) {
  const key = `share_stat:${dateKey}:${field}`;
  try {
    if (storage.getItem(key)) return false;
    storage.setItem(key, "1");
  } catch (e) {
    // 保存できない環境（プライベートモードなど）では毎回数える
  }
  return true;
}

// 書き込みに失敗したときに印を消し、後でもう一度数えられるようにする
export function releaseClaim(storage, field, dateKey) {
  try {
    storage.removeItem(`share_stat:${dateKey}:${field}`);
  } catch (e) {
    // 何もしない
  }
}

const X_HOSTS = ["t.co", "x.com", "twitter.com"];

const LINE_HOSTS = ["line.me", "line-apps.com"];

function referrerHostIn(referrer, hosts) {
  let host;
  try {
    host = new URL(referrer).hostname;
  } catch (e) {
    return false;
  }
  return hosts.some((h) => host === h || host.endsWith(`.${h}`));
}

export function isXReferrer(referrer) {
  return referrerHostIn(referrer, X_HOSTS);
}

export function isLineReferrer(referrer) {
  return referrerHostIn(referrer, LINE_HOSTS);
}

export function arrivalField({ src, referrer }) {
  if (src === "line" || isLineReferrer(referrer)) return "visit_line";
  return src === "x" || isXReferrer(referrer) ? "visit_x" : "visit_other";
}

export function isTwitterbot(userAgent) {
  return typeof userAgent === "string" && userAgent.includes("Twitterbot");
}

// Firestore REST API（documents:commit）で項目を1増やすための本文
export function buildIncrementCommit(projectId, dateKey, field) {
  if (!STAT_FIELDS.includes(field)) throw new Error(`unknown stat field: ${field}`);
  return {
    writes: [
      {
        transform: {
          document: `projects/${projectId}/databases/(default)/documents/${STATS_COLLECTION}/${dateKey}`,
          fieldTransforms: [{ fieldPath: field, increment: { integerValue: "1" } }],
        },
      },
    ],
  };
}
