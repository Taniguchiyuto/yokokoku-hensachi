// Xシェア用の共通ロジック。画面（src/）と画像・シェアページ（api/）の両方から使う。
// ここにはブラウザやNode固有のAPIを使わないこと。

export const SITE_URL = "https://yokokoku-hensachi.com";
export const HASHTAG = "横国偏差値";
// カード画像のデザインや判定を変えたら上げる（画像URLが変わり、古いキャッシュが使われなくなる）
export const CARD_VERSION = "1";

// 結果画面に表示している学部・日程と、二次試験で必要な偏差値の式（CalculateScore.js と同じ）
export const DEPARTMENTS = [
  { key: "ke", label: "経済（前期）", devKey: "経済前期", required: (d) => 110.859 - d },
  { key: "kk", label: "経済（後期）", devKey: "経済後期", required: (d) => 115.863 - d },
  { key: "me", label: "経営（前期）", devKey: "経営前期", required: (d) => 164.12 - 2 * d },
];

const YEARS = ["2023", "2025", "2026"];
const TRACKS = { b: "文系", r: "理系" };

// 二次で必要な偏差値（低いほど有利）からネタ判定を決める
const JUDGES = [
  { max: 45, label: "横国が手招きしてる", emoji: "🙌" },
  { max: 52, label: "あと一押しで横国生", emoji: "💪" },
  { max: 58, label: "二次で殴り合い", emoji: "🥊" },
  { max: 65, label: "ここから大逆転劇", emoji: "🔥" },
  { max: Infinity, label: "伝説の始まり", emoji: "🌋" },
];

export function judge(required) {
  return JUDGES.find((j) => required <= j.max);
}

// 低得点だと偏差値はマイナスにもなるので、ありえる範囲を広めに取る
const isValidDeviation = (d) => Number.isFinite(d) && d >= -50 && d <= 150;

// URLに載せるのと同じ小数1桁に丸める（画面側とURL側で判定がずれないように）
const round1 = (d) => Math.round(d * 10) / 10;

const toResult = (dep, d) => ({ key: dep.key, label: dep.label, deviation: d, required: dep.required(d) });

// 画面の deviation（{ 経済前期: "60.12", ... } 文字列）から表示用の結果を作る
export function buildResults(deviation) {
  return DEPARTMENTS.flatMap((dep) => {
    const raw = Number.parseFloat(deviation?.[dep.devKey]);
    if (!Number.isFinite(raw)) return [];
    const d = round1(raw);
    return isValidDeviation(d) ? [toResult(dep, d)] : [];
  });
}

export function pickBest(results) {
  if (!results || results.length === 0) return null;
  return results.reduce((best, r) => (r.required < best.required ? r : best));
}

// シェアURLのクエリ。偏差値だけを小数1桁で載せる（素点は載せない）
export function buildShareQuery({ year, track, deviation }) {
  const params = new URLSearchParams();
  params.set("y", year);
  const trackCode = Object.keys(TRACKS).find((k) => TRACKS[k] === track);
  if (trackCode) params.set("t", trackCode);
  for (const r of buildResults(deviation)) {
    params.set(r.key, r.deviation.toFixed(1));
  }
  return params.toString();
}

// シェアURLのクエリを検証して読み戻す。不正なら null
export function parseShareQuery(searchParams) {
  const year = searchParams.get("y");
  const track = TRACKS[searchParams.get("t")];
  if (!YEARS.includes(year) || !track) return null;

  const results = DEPARTMENTS.flatMap((dep) => {
    const raw = searchParams.get(dep.key);
    if (raw === null || !/^-?\d{1,3}(\.\d+)?$/.test(raw)) return [];
    const d = round1(Number.parseFloat(raw));
    return isValidDeviation(d) ? [toResult(dep, d)] : [];
  });
  if (results.length === 0) return null;

  return { year, track, results };
}

// 検証済みのデータから決まった形のクエリを作る（受け取った文字列をそのまま使わない）
export function canonicalQuery(data) {
  const params = new URLSearchParams();
  params.set("y", data.year);
  params.set("t", data.track === "文系" ? "b" : "r");
  for (const r of data.results) params.set(r.key, r.deviation.toFixed(1));
  return params.toString();
}

// カード画像のクエリ。バージョンを付けてキャッシュを切り替えられるようにする
export function buildOgQuery(data) {
  return `${canonicalQuery(data)}&v=${CARD_VERSION}`;
}

// X と LINE で共通の文（ハッシュタグなし）
function shareMessage(best) {
  const j = judge(best.required);
  return `横国の共テ偏差値、出た。「${j.label}」らしい${j.emoji} あなたは何点？`;
}

export function buildTweetText(best) {
  return `${shareMessage(best)} #${HASHTAG}`;
}

// LINE ではハッシュタグが意味を持たないので付けない
export function buildLineText(best) {
  return shareMessage(best);
}

export function buildShareUrl(query) {
  return `${SITE_URL}/s?${query}`;
}

export function buildTweetUrl(text, url) {
  const params = new URLSearchParams({ text, url });
  return `https://x.com/intent/tweet?${params.toString()}`;
}

// LINE の公式の共有URL。
// スマホ: LINE アプリが開き、文とリンクが入った状態で送り先を選べる。
// PC: line.me/R/share はトップページに飛ばされるだけなので、Web 版の共有ページを使う（ログイン後に送り先を選ぶ）。
export function buildLineUrl(text, url, { mobile = true } = {}) {
  if (!mobile) {
    const params = new URLSearchParams({ url, text });
    return `https://social-plugins.line.me/lineit/share?${params.toString()}`;
  }
  return `https://line.me/R/share?text=${encodeURIComponent(`${text}\n${url}`)}`;
}

// スマホ・タブレットか（iPadOS は Mac と名乗るので、タッチ操作できるかも見る）
export function isMobileDevice(userAgent = "", maxTouchPoints = 0) {
  if (/Android|iPhone|iPad|iPod/i.test(userAgent)) return true;
  return /Macintosh/.test(userAgent) && maxTouchPoints > 1;
}
