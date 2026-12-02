import { ArrowBigDown, ArrowBigUp } from "lucide-react";

// Voting is not connected to the backend yet, so both buttons are disabled.
export default function VoteRail({ post }) {
  const count = Number(post.voteCount ?? 0);

  return (
    <div className="vote-rail" aria-label="Votes">
      <button
        type="button"
        className="vote-btn vote-up"
        disabled
        aria-label="Upvote (coming soon)"
        title="Voting is coming soon"
      >
        <ArrowBigUp />
      </button>

      <span className="vote-count" aria-label={`${count} votes`}>
        {count}
      </span>

      <button
        type="button"
        className="vote-btn vote-down"
        disabled
        aria-label="Downvote (coming soon)"
        title="Voting is coming soon"
      >
        <ArrowBigDown />
      </button>
    </div>
  );
}