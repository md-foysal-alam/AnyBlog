import { useRef, useState } from "react";
import { ArrowBigUp } from "lucide-react";
import { postApi } from "../../../api/posts.js";
import "./VoteRail.css";

const getResponseData = (response) => response?.data ?? response;

export default function VoteRail({
  post,
  account,
  token,
  onNeedAuth,
  onChange,
}) {
  const [upvoted, setUpvoted] = useState(
    Boolean(post.upvotedByMe ?? post.likedByMe)
  );
  const [count, setCount] = useState(
    Number(post.voteCount ?? post.likeCount ?? 0)
  );
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);

  const toggleUpvote = async () => {
    if (!account) {
      onNeedAuth?.();
      return;
    }
    if (busyRef.current) return;

    const previousUpvoted = upvoted;
    const previousCount = count;
    setUpvoted(!previousUpvoted);
    setCount(Math.max(0, previousCount + (previousUpvoted ? -1 : 1)));
    setBusy(true);
    busyRef.current = true;

    try {
      const response = await postApi.upvotePost(post.id, token);
      const data = getResponseData(response);
      const serverUpvoted = Boolean(data?.upvoted ?? data?.liked);
      const serverCount = Number(data?.voteCount ?? data?.likeCount ?? 0);

      setUpvoted(serverUpvoted);
      setCount(serverCount);
      onChange?.(serverUpvoted, serverCount);
    } catch (error) {
      setUpvoted(previousUpvoted);
      setCount(previousCount);
      window.alert(error?.message || "Could not update your vote.");
    } finally {
      setBusy(false);
      busyRef.current = false;
    }
  };

  return (
    <div className="vote-rail" aria-label="Votes">
      <button
        type="button"
        className={`vote-btn vote-up ${upvoted ? "is-upvoted" : ""}`}
        onClick={(event) => {
          event.stopPropagation();
          toggleUpvote();
        }}
        disabled={busy}
        aria-pressed={upvoted}
        aria-label={upvoted ? "Remove upvote" : "Upvote"}
        title={upvoted ? "Remove your upvote" : "Upvote this post"}
      >
        <ArrowBigUp />
      </button>

      <span className="vote-count" aria-label={`${count} votes`}>
        {count}
      </span>
    </div>
  );
}