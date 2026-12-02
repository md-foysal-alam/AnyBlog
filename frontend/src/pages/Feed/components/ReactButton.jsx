import { useEffect, useState } from "react";
import { postApi } from "../../../api/posts.js";

// ❤️ reaction with optimistic update + rollback.
export default function ReactButton({ post, account, token, onNeedAuth }) {
  const [liked, setLiked] = useState(Boolean(post.likedByMe));
  const [count, setCount] = useState(Number(post.likeCount ?? 0));
  const [busy, setBusy] = useState(false);

  // Sync refreshed post data.
  useEffect(() => {
    setLiked(Boolean(post.likedByMe));
    setCount(Number(post.likeCount ?? 0));
  }, [post.id, post.likedByMe, post.likeCount]);

  const click = async () => {
    if (!account) {
      onNeedAuth();
      return;
    }

    if (busy) return;

    const wasLiked = liked;
    const previousCount = count;

    setLiked(!wasLiked);
    setCount(Math.max(0, previousCount + (wasLiked ? -1 : 1)));
    setBusy(true);

    try {
      const response = await postApi.reactToPost(post.id, token);
      const result = response?.data ?? {};

      setLiked(Boolean(result.liked));
      setCount(Number(result.likeCount ?? previousCount));
    } catch {
      setLiked(wasLiked);
      setCount(previousCount);
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      className={`action-btn action-like ${liked ? "liked" : ""}`}
      onClick={click}
      disabled={busy}
      aria-pressed={liked}
      aria-label={liked ? "Remove reaction" : "React with love"}
    >
      <span className="heart" aria-hidden="true">
        {liked ? "❤️" : "🤍"}
      </span>
      {count}
    </button>
  );
}
