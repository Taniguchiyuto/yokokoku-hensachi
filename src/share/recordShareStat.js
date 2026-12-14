// 画面からシェアの回数を記録する。失敗しても画面の動きには影響させない
import { doc, setDoc, increment } from "firebase/firestore";
import { db } from "../firebaseApp";
import { SITE_URL } from "./shareLogic";
import { STAT_FIELDS, STATS_COLLECTION, jstDateKey, claimOncePerDay, releaseClaim, arrivalField } from "./shareStats";

// 本番ドメイン以外（localhost や e2e）では書き込まず、コンソールに出すだけにする
const isProductionSite = () => window.location.origin === SITE_URL;

export function recordShareStat(field) {
  if (!STAT_FIELDS.includes(field)) return;
  try {
    const dateKey = jstDateKey();
    if (!claimOncePerDay(window.localStorage, field, dateKey)) return;
    if (!isProductionSite()) {
      console.info(`[share-stat] ${field}`);
      return;
    }
    setDoc(doc(db, STATS_COLLECTION, dateKey), { [field]: increment(1) }, { merge: true }).catch(() =>
      releaseClaim(window.localStorage, field, dateKey)
    );
  } catch (e) {
    // 記録できなくても何もしない
  }
}

// /s から ?from=share&src=... 付きでトップに来たら1回数え、URLを元に戻す
export function recordShareArrival() {
  const params = new URLSearchParams(window.location.search);
  if (params.get("from") !== "share") return;
  recordShareStat(arrivalField({ src: params.get("src"), referrer: params.get("ref") || "" }));
  window.history.replaceState(null, "", window.location.pathname + window.location.hash);
}
