import { X } from "lucide-react";

export default function SearchBanner({
  searchQuery,
  activeTag,
  resultCount,
  isFollowingTag,
  onToggleFollowTag,
  onClear,
}) {
  return (
    <div className="search-banner">
      <span>
        {searchQuery && (
          <>
            Results for <strong>“{searchQuery}”</strong>
          </>
        )}

        {searchQuery && activeTag && " in "}

        {activeTag && <strong>#{activeTag}</strong>}

        <span className="muted">
          {" "}
          · {resultCount} found in the loaded feed
        </span>
      </span>

      <span className="banner-actions">
        {activeTag && (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={onToggleFollowTag}
            aria-pressed={isFollowingTag}
          >
            {isFollowingTag ? "Following tag" : "Follow tag"}
          </button>
        )}

        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={onClear}
        >
          <X size={14} />
          Clear
        </button>
      </span>
    </div>
  );
}