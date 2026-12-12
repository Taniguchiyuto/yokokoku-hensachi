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

const BulletinBoard: React.FC = () => {
  // 読み込み済みのページをキャッシュ（ページ番号 -> 投稿）。戻ったときに再読み込みしない
  const [pages, setPages] = useState<Record<number, Post[]>>({});
  const [totalCount, setTotalCount] = useState<number>(0);
  const [newPost, setNewPost] = useState<string>("");
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(false);
  const [visible, setVisible] = useState<boolean>(false);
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

  // 指定ページの10件だけを取得する。カーソルは前ページ最後の投稿の日時
  const fetchPage = useCallback(async (page: number, after?: Date) => {
    setLoading(true);
    try {
      const q = after
        ? query(postsRef, orderBy("timestamp", "desc"), startAfter(after), limit(POSTS_PER_PAGE))
        : query(postsRef, orderBy("timestamp", "desc"), limit(POSTS_PER_PAGE));
      const snapshot = await getDocs(q);
      const fetched = snapshot.docs.map((doc) => {
        const data = doc.data();
        return new Post({
          id: doc.id,
          content: data.content,
          timestamp: data.timestamp.toDate(), // FirestoreのタイムスタンプをDate型に変換
        });
      });
      setPages((prev) => ({ ...prev, [page]: fetched }));
    } catch (error) {
      console.error("Firestoreからデータを取得中にエラーが発生しました:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  // 表示されたら件数（集計クエリ: 1000件ごとに1読み取り）と1ページ目を取得
  useEffect(() => {
    if (!visible) return;
    getCountFromServer(postsRef)
      .then((snap) => setTotalCount(snap.data().count))
      .catch((error) => console.error("投稿数の取得に失敗しました:", error));
    fetchPage(1);
  }, [visible, fetchPage]);

  // 未取得のページに移動したときだけ読み込む
  useEffect(() => {
    if (!visible || currentPage === 1 || pages[currentPage]) return;
    const prev = pages[currentPage - 1];
    if (!prev || prev.length === 0) return;
    fetchPage(currentPage, prev[prev.length - 1].timestamp);
  }, [visible, currentPage, pages, fetchPage]);

  //Firestoreにデータを追加する関数（追加後に再取得はしない）
  const addPost = async () => {
    if (newPost.trim() === "") return;

    const newPostObj = { content: newPost, timestamp: new Date() };
    try {
      const docRef = await addDoc(postsRef, newPostObj);
      const post = new Post({ id: docRef.id, ...newPostObj });
      // 1ページ目の先頭に追加。2ページ目以降は1件ずつずれるのでキャッシュを破棄（必要になったら再取得）
      setPages((prev) => ({
        1: [post, ...(prev[1] || [])].slice(0, POSTS_PER_PAGE),
      }));
      setTotalCount((c) => c + 1);
      setCurrentPage(1);
      setNewPost("");
    } catch (error) {
      console.error("Firestoreに投稿を保存中にエラーが発生しました:", error);
    }
  };

  const currentPosts = pages[currentPage] || [];
  const totalPages = Math.ceil(totalCount / POSTS_PER_PAGE);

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
          ページ {currentPage} / {totalPages || 1}
        </span>
        <button
          onClick={() => setCurrentPage(currentPage + 1)}
          disabled={loading || currentPage >= totalPages}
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
