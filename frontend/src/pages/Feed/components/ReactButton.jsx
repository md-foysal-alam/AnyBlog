// src/features/posts/ReactButton.jsx  (same folder as PostCard.jsx)

import { useEffect, useRef, useState } from "react";
import { Heart } from "lucide-react";
import { postApi } from "../../../api/posts.js";

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const getResponseData = (response) => response?.data ?? response;

/**
 * Reaction (like) button.
 *
 * Props
 *  - post           : post object (needs `id`, `likedByMe`, `likeCount`)
 *  - account        : current authenticated user (or null)
 *  - token          : auth token
 *  - onNeedAuth     : called when a guest tries to react
 *  - onChange       : optional (liked, likeCount) callback
 *  - variant        : "default" | "tweet"
 *                     "default" matches PostDetail's reader styling,
 *                     "tweet"   is a compact action-bar button for PostCard
 *  - className      : extra class names
 *  - size           : icon size for the "tweet" variant (default 18)
 * ------------------------------------------------------------------ */

export default function ReactButton({
  post,
  account,
  token,
  onNeedAuth,
  onChange,
  variant = "default",
  className = "",
  size,
}) {
  const [liked, setLiked] = useState(Boolean(post?.likedByMe));
  const [count, setCount] = useState(Number(post?.likeCount ?? 0));
  const [busy, setBusy] = useState(false);

  // Use a ref alongside state so rapid double-clicks can't slip through.
  const busyRef = useRef(false);
  useEffect(() => {
    busyRef.current = busy;
  }, [busy]);

  // Sync from prop changes (e.g. server refresh, navigation between cards).
  useEffect(() => {
    setLiked(Boolean(post?.likedByMe));
    setCount(Number(post?.likeCount ?? 0));
  }, [post?.id, post?.likedByMe, post?.likeCount]);

  const handleClick = async (event) => {
    // Stop the surrounding PostCard's onClick from firing.
    event?.stopPropagation?.();
    event?.preventDefault?.();

    if (!account) {
      onNeedAuth?.();
      return;
    }
    if (busyRef.current) return;

    const wasLiked = liked;
    const previousCount = count;

    // ----- Optimistic update -----
    setLiked(!wasLiked);
    setCount(Math.max(0, previousCount + (wasLiked ? -1 : 1)));
    setBusy(true);
    busyRef.current = true;

    try {
      const response = await postApi.reactToPost(post.id, token);
      const data = getResponseData(response);

      const serverLiked = Boolean(data?.liked);
      const serverCount = Number(data?.likeCount ?? 0);

      setLiked(serverLiked);
      setCount(serverCount);
      onChange?.(serverLiked, serverCount);
    } catch {
      // Roll back to the pre-click state.
      setLiked(wasLiked);
      setCount(previousCount);
    } finally {
      setBusy(false);
      busyRef.current = false;
    }
  };

  /* ------------------------------------------------------------------ */
  /* Render                                                              */
  /* ------------------------------------------------------------------ */

  // Compact "tweet" style used inside PostCard's footer action bar.
  if (variant === "tweet") {
    const label = liked ? "Unlike this post" : "Like this post";

    return (
      <button
        type="button"
        className={[
          "post-action",
          "post-action-react",
          liked && "is-liked",
          busy && "is-busy",
          className,
        ]
          .filter(Boolean)
          .join(" ")}
        onClick={handleClick}
        disabled={busy}
        aria-pressed={liked}
        aria-label={label}
        title={
          count > 0
            ? `${label} · ${count} ${count === 1 ? "reaction" : "reactions"}`
            : label
        }
      >
        <Heart size={size} fill={liked ? "currentColor" : "none"} />
        <span>{count > 0 ? count : ""}</span>
      </button>
    );
  }

  // Default style used inside PostDetail's reader rail.
  return (
    <button
      type="button"
      className={[
        "post-react-btn",
        liked && "liked",
        busy && "is-busy",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      onClick={handleClick}
      disabled={busy}
      aria-pressed={liked}
      aria-label={liked ? "Unlike this post" : "Like this post"}
      title={liked ? "You loved this" : "Love this post"}
    >
      <span className="post-react-icon" aria-hidden="true">
        {liked ? "❤️" : "🤍"}
      </span>
      <span className="post-react-count">{count}</span>
    </button>
  );
}