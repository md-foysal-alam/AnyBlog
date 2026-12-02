
import { Link } from "react-router-dom";
import {
  Award,
  Bookmark,
  BookmarkCheck,
  Eye,
  EyeOff,
  MessageCircleMore,
  Share2,
} from "lucide-react";

import FollowButton from "../../../Components/FollowButton.jsx";
import Highlight from "./Highlight.jsx";
import MoreMenu from "./MoreMenu.jsx";
import ReactButton from "./ReactButton.jsx";
import VoteRail from "./VoteRail.jsx";

import {
  authorKey,
  authorName,
  excerpt,
  formatDate,
  getAvatarUrl,
  getAwardTier,
  getPublicPostUrl,
  getPublicProfileUrl,
  getTags,
  getTimestamp,
  readingTime,
} from "../utils.js";

export default function PostCard({
  post,
  account,
  token,
  searchQuery,
  isActive,
  isRead,
  isSaved,
  isHidden,
  isMuted,
  featured,
  onSelect,
  onNeedAuth,
  onMarkRead,
  onToggleSaved,
  onHide,
  onUnhide,
  onMute,
  onUnmute,
  onCopyLink,
  onShare,
  onTagClick,
}) {
  const id = String(post.id);
  const author = post.author;
  const key = authorKey(post);
  const name = authorName(post);

  const profileUrl = getPublicProfileUrl(author);
  const postUrl = getPublicPostUrl(post);

  const tags = getTags(post).slice(0, 4);
  const cover = post.media?.[0]?.url;
  const commentCount = Number(post.commentCount ?? 0);
  const award = getAwardTier(post);

  const isNew =
    Date.now() - getTimestamp(post.createdAt) < 86_400_000;

  const stopCardClick = (event) => {
    event.stopPropagation();
  };

  return (
    <article
      id={`post-${id}`}
      className={[
        "feed-card",
        isActive && "kbd-active",
        isRead && "is-read",
        (isHidden || isMuted) && "is-hidden",
        featured && "featured",
      ].filter(Boolean).join(" ")}
      onClick={() => onSelect(id)}
    >
      {/* Featured cover */}
      {featured && cover && (
        <Link
          to={postUrl || "/"}
          className="featured-cover"
          tabIndex={-1}
          onClick={() => onMarkRead(id)}
        >
          <img
            src={cover}
            alt={post.title || "Story cover"}
            loading="lazy"
          />
        </Link>
      )}

      <div className="feed-card-layout">
        <VoteRail post={post} />

        <div className="feed-card-main">
          <div className="feed-card-body">

            {/* Author */}
            <div className="post-author">

              {profileUrl ? (
                <Link
                  to={profileUrl}
                  className="post-avatar-link"
                  onClick={stopCardClick}
                  aria-label={`Visit ${name}'s profile`}
                >
                  <img
                    src={getAvatarUrl(author)}
                    alt=""
                    className="post-avatar"
                    loading="lazy"
                  />
                </Link>
              ) : (
                <img
                  src={getAvatarUrl(author)}
                  alt=""
                  className="post-avatar"
                  loading="lazy"
                />
              )}

              <div className="post-author-info">
                {profileUrl ? (
                  <Link
                    to={profileUrl}
                    className="post-author-name"
                    onClick={stopCardClick}
                  >
                    {name}
                  </Link>
                ) : (
                  <span className="post-author-name">
                    {name}
                  </span>
                )}

                <div className="post-author-details">
                  {author?.username && (
                    <span>@{author.username}</span>
                  )}

                  <span className="post-meta-dot">·</span>

                  <time
                    dateTime={post.createdAt}
                    title={
                      new Date(
                        getTimestamp(post.createdAt)
                      ).toLocaleString()
                    }
                  >
                    {formatDate(post.createdAt)}
                  </time>

                  {isNew && (
                    <span className="post-new-badge">
                      NEW
                    </span>
                  )}
                </div>
              </div>

              {author?.username && (
                <div
                  className="post-follow"
                  onClick={stopCardClick}
                >
                  <FollowButton
                    username={author.username}
                    account={account}
                    token={token}
                    onNeedAuth={onNeedAuth}
                    initialIsFollowing={
                      author?.relationship?.isFollowing ??
                      author?.isFollowing
                    }
                    initialFollowersCount={
                      author?.stats?.followersCount ??
                      author?.followersCount
                    }
                    className="feed-follow-btn"
                  />
                </div>
              )}
            </div>

            {/* Hidden / muted status */}
            {(isHidden || isMuted) && (
              <div className="post-status">
                <EyeOff size={14} />
                {isMuted ? "Writer muted" : "Story hidden"}
              </div>
            )}

            {/* Title */}
            <h2 className="feed-card-title">
              <Link
                to={postUrl || "/"}
                onClick={() => onMarkRead(id)}
              >
                <Highlight
                  text={post.title || "Untitled story"}
                  query={searchQuery}
                />

                {award && (
                  <span
                    className={`award award-${award}`}
                    title={`${award} tier`}
                  >
                    <Award size={16} />
                  </span>
                )}
              </Link>
            </h2>

            {/* Tags */}
            {tags.length > 0 && (
              <div className="feed-tags">
                {tags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    className="feed-tag"
                    onClick={(event) => {
                      stopCardClick(event);
                      onTagClick(tag);
                    }}
                  >
                    #{tag}
                  </button>
                ))}
              </div>
            )}

            {/* Cover */}
            {!featured && cover && (
              <Link
                to={postUrl || "/"}
                className="feed-thumb-link"
                tabIndex={-1}
                onClick={() => onMarkRead(id)}
              >
                <img
                  src={cover}
                  alt={post.title || "Story cover"}
                  className="feed-thumb"
                  loading="lazy"
                />
              </Link>
            )}

            {/* Excerpt */}
            <p className="feed-card-excerpt">
              <Highlight
                text={excerpt(post.content)}
                query={searchQuery}
              />
            </p>
          </div>

          {/* Actions */}
          <div
            className="feed-actions"
            onClick={stopCardClick}
          >
            <ReactButton
              post={post}
              account={account}
              token={token}
              onNeedAuth={onNeedAuth}
            />

            <Link
              to={postUrl ? `${postUrl}#comments` : "/"}
              className="action-btn"
            >
              <MessageCircleMore />
              {commentCount > 0
                ? commentCount
                : "Comment"}
            </Link>

            <button
              type="button"
              className="action-btn"
              onClick={() => onShare(post)}
              aria-label="Share story"
              title="Share"
            >
              <Share2 />
            </button>

            <span className="read-time">
              {readingTime(post.content)} min read
            </span>

            {isHidden && (
              <button
                type="button"
                className="action-btn action-unhide"
                onClick={() => onUnhide(id)}
                title="Show this story again"
              >
                <Eye />
                Unhide
              </button>
            )}

            {isMuted && (
              <button
                type="button"
                className="action-btn action-unhide"
                onClick={() => onUnmute(key)}
                title={`Show stories from ${name} again`}
              >
                <Eye />
                Unmute
              </button>
            )}

            {!isHidden && !isMuted && (
              <button
                type="button"
                className="action-btn action-hide"
                onClick={() => onHide(id)}
                aria-label="Hide story"
                title="Hide story"
              >
                <EyeOff />
              </button>
            )}

            <MoreMenu
              post={post}
              canMute={key !== "" && !isMuted}
              onCopy={() => onCopyLink(post)}
              onMute={() => onMute(key, name)}
            />

            <button
              type="button"
              className={`action-btn action-save ${
                isSaved ? "liked" : ""
              }`}
              onClick={() => onToggleSaved(id)}
              aria-pressed={isSaved}
              aria-label={
                isSaved
                  ? "Remove from reading list"
                  : "Add to reading list"
              }
              title="Reading list"
            >
              {isSaved ? (
                <BookmarkCheck />
              ) : (
                <Bookmark />
              )}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
