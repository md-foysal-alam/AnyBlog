import { useRef, useState } from "react";
import { Heart } from "lucide-react";
import { postApi } from "../../../api/posts.js";

const getResponseData = (response) => response?.data ?? response;

export default function ReactButton({
  post,
  account,
  token,
  onNeedAuth,
  onChange,
  variant = "default",
  className = "",
}) {
  const [liked, setLiked] = useState(Boolean(post.likedByMe));
  const [count, setCount] = useState(Number(post.likeCount ?? 0));
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);

  const handleClick = async (event) => {
    event.stopPropagation();
    if (!account) {
      onNeedAuth?.();
      return;
    }
    if (busyRef.current) return;

    const previousLiked = liked;
    const previousCount = count;
    setLiked(!previousLiked);
    setCount(Math.max(0, previousCount + (previousLiked ? -1 : 1)));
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
    } catch (error) {
      setLiked(previousLiked);
      setCount(previousCount);
      window.alert(error?.message || "Could not update your reaction.");
    } finally {
      setBusy(false);
      busyRef.current = false;
    }
  };

  if (variant === "tweet") {
    const label = liked ? "Unlike this post" : "Like this post";
    return (
      <button
        type="button"
        className={`post-action post-action-react ${
          liked ? "is-liked" : ""
        } ${busy ? "is-busy" : ""} ${className}`}
        onClick={handleClick}
        disabled={busy}
        aria-pressed={liked}
        aria-label={label}
        title={`${label}${count > 0 ? ` · ${count} reactions` : ""}`}
      >
        <Heart fill={liked ? "currentColor" : "none"} />
        <span>{count > 0 ? count : ""}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      className={`post-react-btn ${liked ? "liked" : ""} ${
        busy ? "is-busy" : ""
      } ${className}`}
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
