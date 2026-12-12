import React, { useState, useEffect, useRef, useCallback } from "react";
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import {
  getFirestore,
  collection,
  addDoc,
  getDocs,
  getCountFromServer,
  query,
  orderBy,
  limit,
  startAfter,
  QueryDocumentSnapshot,
  DocumentData,
} from "firebase/firestore";

const firebaseConfig = {
  apiKey: process.env.REACT_APP_FIREBASE_API_KEY,
  authDomain: process.env.REACT_APP_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.REACT_APP_FIREBASE_PROJECT_ID,
  storageBucket: process.env.REACT_APP_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.REACT_APP_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.REACT_APP_FIREBASE_APP_ID,
  measurementId: process.env.REACT_APP_FIREBASE_MEASUREMENT_ID,
};

const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
//Firestoreの初期化
const db = getFirestore(app);

class Post {
  id: string | null;
  content: string;
  timestamp: Date;

  constructor(data: { id?: string; content: string; timestamp: Date }) {
    this.id = data.id || null;
    this.content = data.content;
    this.timestamp = data.timestamp;
  }
}

const POSTS_PER_PAGE = 10; //1ページあたりの表示件数
const postsRef = collection(db, "posts");
// timestampを持つ投稿だけが並べ替え対象になるので、件数もこのクエリで数える
const sortedPostsQuery = query(postsRef, orderBy("timestamp", "desc"));

type PageData = {
  posts: Post[];
  // このページ最後のドキュメント。次ページのカーソルに使う（同じ日時の投稿があっても抜け・重複しない）
  last: QueryDocumentSnapshot<DocumentData> | null;
};

const BulletinBoard: React.FC = () => {
  // 読み込み済みのページをキャッシュ（ページ番号 -> 投稿）。戻ったときに再読み込みしない
  const [pages, setPages] = useState<Record<number, PageData>>({});
  // 件数の取得に失敗したときは null（その場合もページ送りはできる）
  const [totalCount, setTotalCount] = useState<number | null>(null);
  const [newPost, setNewPost] = useState<string>("");
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(false);
  const [posting, setPosting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [visible, setVisible] = useState<boolean>(false);
  // キャッシュを捨てるたびに進める。古いリクエストの結果が後から返ってきても捨てる
  const generation = useRef<number>(0);
  const containerRef = useRef<HTMLDivElement>(null);

  // 掲示板が画面に入るまでFirestoreを読まない
  useEffect(() => {
    const el = containerRef.current;
    if (!el || !("IntersectionObserver" in window)) {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "200px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // 件数（集計クエリ: 1000件ごとに1読み取り）
  const fetchCount = useCallback(async () => {
    const gen = generation.current;
    try {
      const snap = await getCountFromServer(sortedPostsQuery);
      if (gen === generation.current) setTotalCount(snap.data().count);
    } catch (e) {
      console.error("投稿数の取得に失敗しました:", e);
      if (gen === generation.current) setTotalCount(null);
    }
  }, []);

  // 指定ページの10件だけを取得する
  const fetchPage = useCallback(
    async (page: number, after: QueryDocumentSnapshot<DocumentData> | null) => {
      const gen = generation.current;
      setLoading(true);
      try {
        const q = after
          ? query(sortedPostsQuery, startAfter(after), limit(POSTS_PER_PAGE))
          : query(sortedPostsQuery, limit(POSTS_PER_PAGE));
        const snapshot = await getDocs(q);
        if (gen !== generation.current) return; // 途中でキャッシュが捨てられた
        const posts = snapshot.docs.map((doc) => {
          const data = doc.data();
          return new Post({
            id: doc.id,
            content: data.content,
            timestamp: data.timestamp.toDate(), // FirestoreのタイムスタンプをDate型に変換
          });
        });
        const last = snapshot.docs.length > 0 ? snapshot.docs[snapshot.docs.length - 1] : null;
        setPages((prev) => ({ ...prev, [page]: { posts, last } }));
      } catch (e) {
        console.error("Firestoreからデータを取得中にエラーが発生しました:", e);
        if (gen === generation.current) setError("投稿を読み込めませんでした。");
      } finally {
        if (gen === generation.current) setLoading(false);
      }
    },
    []
  );

  // 表示されたら件数を取得
  useEffect(() => {
    if (visible) fetchCount();
  }, [visible, fetchCount]);

  // 表示中のページが未取得のときだけ読み込む（エラー中は再読み込みボタンを待つ）
  useEffect(() => {
    if (!visible || loading || error || pages[currentPage]) return;
    if (currentPage === 1) {
      fetchPage(1, null);
      return;
    }
    const prev = pages[currentPage - 1];
    if (!prev) {
      setCurrentPage(1); // 前のページがキャッシュにない（リセット直後など）
      return;
    }
    if (prev.last) fetchPage(currentPage, prev.last);
  }, [visible, loading, error, currentPage, pages, fetchPage]);

  //Firestoreにデータを追加する関数
  const addPost = async () => {
    if (newPost.trim() === "" || posting) return;

    setPosting(true);
    const newPostObj = { content: newPost, timestamp: new Date() };
    try {
      const docRef = await addDoc(postsRef, newPostObj);
      console.log("投稿が保存されました:", docRef.id);
      // 並びが変わるのでキャッシュを捨て、1ページ目から読み直す（進行中の読み込みは結果を捨てる）
      generation.current += 1;
      setPages({});
      setLoading(false);
      setError(null);
      setCurrentPage(1);
      setVisible(true);
      fetchCount();
      setNewPost("");
    } catch (e) {
      console.error("Firestoreに投稿を保存中にエラーが発生しました:", e);
    } finally {
      setPosting(false);
    }
  };

  const currentPosts = pages[currentPage]?.posts || [];
  const totalPages =
    totalCount === null ? null : Math.max(1, Math.ceil(totalCount / POSTS_PER_PAGE));
  // 今のページが10件埋まっていれば続きがあり得る。件数が分かっていればそれも見る
  const hasNext =
    currentPosts.length === POSTS_PER_PAGE &&
    (totalPages === null || currentPage < totalPages);

  return (
    <div
      ref={containerRef}
      style={{
        display: "flex",
        flexDirection: "column", // 縦方向に配置
        justifyContent: "center", // 縦方向の中央揃え
        alignItems: "center", // 横方向の中央揃え
      }}
    >
      <h1>掲示板</h1>

      <ul
        style={{
          listStyle: "none",
          padding: 0,
          width: "80%", // リストの幅を調整
        }}
      >
        {currentPosts.map((post, index) => (
          <li
            key={post.id ?? index}
            style={{
              border: "1px solid #ccc",
              borderRadius: "5px",
              padding: "10px",
              marginBottom: "10px",
              textAlign: "left", // テキストは左寄せ（必要に応じて調整）
            }}
          >
            <div
              style={{
                marginTop: "10px",
                marginBottom: "20px",
              }}
            >
              {post.content}
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between", // 左右にスペースを確保
                alignItems: "center", // 垂直方向の中央揃え
              }}
            >
              <small>{post.timestamp.toLocaleString()}</small>
            </div>
          </li>
        ))}
      </ul>

      {error && (
        <div style={{ color: "#c00", marginBottom: "10px" }}>
          {error}
          <button onClick={() => setError(null)} style={{ marginLeft: "10px" }}>
            再読み込み
          </button>
        </div>
      )}

      {/*　ページネーションコントロール */}
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          marginTop: "20px",
        }}
      >
        <button
          onClick={() => setCurrentPage(currentPage - 1)}
          disabled={loading || currentPage === 1}
          style={{ marginRight: "10px" }}
        >
          前のページ
        </button>
        <span>
          ページ {currentPage} / {totalPages ?? "?"}
        </span>
        <button
          onClick={() => setCurrentPage(currentPage + 1)}
          disabled={loading || !hasNext}
          style={{ marginLeft: "10px" }}
        >
          次のページ
        </button>
      </div>
      <textarea
        value={newPost}
        onChange={(e) => setNewPost(e.target.value)}
        placeholder="新しい投稿を入力してください"
        rows={4}
        cols={50}
        style={{
          marginBottom: "10px", // ボタンと間隔を開ける
          height: "100px",
        }}
      />
      <button
        onClick={addPost}
        disabled={posting}
        style={{
          marginBottom: "20px", // リストと間隔を開ける
          padding: "10px 20px",
        }}
      >
        投稿する
      </button>
    </div>
  );
};

export default BulletinBoard;
