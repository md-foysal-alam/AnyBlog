import { ArrowBigDown, ArrowBigUp } from "lucide-react";

// Voting is not connected to the backend yet, so both buttons are disabled.
export default function VoteRail({ post }) {
  const count = Number(post.voteCount ?? 0);

  return (
    <div className="vote-rail" role="group" aria-label={`${count} votes`}>
      <button
        type="button"
        className="vote-btn vote-up"
        aria-label="Upvote"
        title="Voting is not connected yet"
        disabled
      >
        <ArrowBigUp />
      </button>

      <span className="vote-count" aria-hidden="true">
        {count}
      </span>

      <button
        type="button"
        className="vote-btn vote-down"
        aria-label="Downvote"
        title="Voting is not connected yet"
        disabled
      >
        <ArrowBigDown />
      </button>
    </div>
  );
}
