// src/pages/PostDetail.jsx
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { postApi } from "../api/posts.js";
import { useAuth } from "../context/AuthContext.jsx";
import Header from "./Header.jsx";

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const avatarUrl = (user) =>
  user?.avatarUrl ||
  `https://ui-avatars.com/api/?name=${encodeURIComponent(
    user?.username || "user"
  )}&background=af6a51&color=fff`;

const formatDate = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleDateString(undefined, {
        month: "long",
        day: "numeric",
        year: "numeric",
      });
};

const formatShortDate = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
};

const readStored = (key, fallback) => {
  try {
    return window.localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
};

const writeStored = (key, value) => {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* storage unavailable — ignore */
  }
};

const errorMessage = (err) =>
  err?.message || "Something went wrong. Please try again.";

/* ------------------------------------------------------------------ */
/* Follow button                                                       */
/* ------------------------------------------------------------------ */

function FollowButton({ account, author, onNeedAuth }) {
  const [following, setFollowing] = useState(false);

  // Reset when the author changes
  useEffect(() => {
    setFollowing(false);
  }, [author?.id]);

  // Hide when not logged in OR viewing your own post
  if (!account || !author || account.id === author.id) return null;

  const toggle = () => {
    // Local-only toggle for now — wire to your follow API later
    setFollowing((f) => !f);
  };

  return (
    <button
      type="button"
      className={`follow-btn ${following ? "following" : ""}`}
      onClick={toggle}
      title={following ? "Unfollow" : "Follow"}
      aria-pressed={following}
      aria-label={following ? "Unfollow author" : "Follow author"}
    >
      {following ? (
        <svg
          className="follow-icon"
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <polyline points="20 6 9 17 4 12" />
        </svg>
      ) : (
        <svg
          className="follow-icon"
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="8.5" cy="7" r="4" />
          <line x1="20" y1="8" x2="20" y2="14" />
          <line x1="23" y1="11" x2="17" y2="11" />
        </svg>
      )}
      <span>{following ? "Following" : "Follow"}</span>
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Heart button                                                        */
/* ------------------------------------------------------------------ */

function ReactButton({ post, account, token, onNeedAuth, onChange }) {
  const [liked, setLiked] = useState(Boolean(post.likedByMe));
  const [count, setCount] = useState(Number(post.likeCount ?? 0));
  const [busy, setBusy] = useState(false);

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
      const res = await postApi.reactToPost(post.id, token);
      const serverLiked = Boolean(res.data.liked);
      const serverCount = Number(res.data.likeCount);
      setLiked(serverLiked);
      setCount(serverCount);
      onChange?.(serverLiked, serverCount);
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
      className={`post-react-btn ${liked ? "liked" : ""}`}
      onClick={click}
      disabled={busy}
      aria-pressed={liked}
      aria-label={liked ? "Unlike this post" : "Like this post"}
    >
      <span className="post-react-icon" aria-hidden="true">
        {liked ? "❤️" : "🤍"}
      </span>
      <span className="post-react-count">{count}</span>
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Comment node (recursive)                                            */
/* ------------------------------------------------------------------ */

function CommentItem({
  comment,
  replyingTo,
  setReplyingTo,
  submitReply,
  isSubmitting,
  isNew = false,
  registerRef,
}) {
  const [replyText, setReplyText] = useState("");
  const isReplying = replyingTo === comment.id;

  const handleReplySubmit = (e) => {
    e.preventDefault();
    const text = replyText.trim();
    if (!text) return;

    submitReply(text, comment.id, () => {
      setReplyText("");
      setReplyingTo(null);
    });
  };

  return (
    <div
      className={`comment ${isNew ? "comment-new" : ""} ${
        comment._optimistic ? "comment-pending" : ""
      }`}
      ref={isNew ? registerRef : undefined}
    >
      <div className="comment-box">
        <div className="comment-meta">
          <img
            src={avatarUrl(comment.author)}
            alt=""
            className="comment-avatar"
          />
          <span className="comment-author">
            {comment.author?.displayName || comment.author?.username || "…"}
          </span>
          <span className="comment-date">
            • {formatShortDate(comment.createdAt)}
          </span>
          {comment._optimistic && (
            <span className="comment-pending-tag">sending…</span>
          )}
        </div>

        <div className="comment-body">{comment.content}</div>

        <button
          type="button"
          onClick={() => setReplyingTo(isReplying ? null : comment.id)}
          className="reply-btn"
          disabled={comment._optimistic}
        >
          {isReplying ? "Cancel" : "Reply"}
        </button>
      </div>

      {isReplying && (
        <form onSubmit={handleReplySubmit} className="reply-form">
          <input
            autoFocus
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            placeholder="Write a reply…"
            aria-label="Write a reply"
          />
          <button
            type="submit"
            className="btn btn-primary btn-sm"
            disabled={isSubmitting}
          >
            Send
          </button>
        </form>
      )}

      {comment.replies?.length > 0 && (
        <div className="reply-list">
          {comment.replies.map((reply) => (
            <CommentItem
              key={reply.id}
              comment={reply}
              replyingTo={replyingTo}
              setReplyingTo={setReplyingTo}
              submitReply={submitReply}
              isSubmitting={isSubmitting}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function PostDetail() {
  const { id } = useParams();
  const { account, token } = useAuth();
  const nav = useNavigate();

  const [post, setPost] = useState(null);
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState("");
  const [replyingTo, setReplyingTo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [newCommentId, setNewCommentId] = useState(null);

  // Reading experience
  const [scrollProgress, setScrollProgress] = useState(0);
  const [copied, setCopied] = useState(false);
  const [readTime, setReadTime] = useState(1);

  // Reader customizer
  const [showSettings, setShowSettings] = useState(false);
  const [theme, setTheme] = useState(() => readStored("reader-theme", "dark"));
  const [fontSize, setFontSize] = useState(() =>
    readStored("reader-fontSize", "19px")
  );
  const [fontFamily, setFontFamily] = useState(() =>
    readStored("reader-fontFamily", "var(--font-serif)")
  );

  const newCommentRef = useRef(null);
  const settingsRef = useRef(null);
  const copiedTimerRef = useRef(null);

  const shareUrl = useMemo(
    () => (typeof window !== "undefined" ? window.location.href : ""),
    [id]
  );

  const tweetUrl = useMemo(
    () =>
      `https://twitter.com/intent/tweet?text=${encodeURIComponent(
        post?.title || ""
      )}&url=${encodeURIComponent(shareUrl)}`,
    [post?.title, shareUrl]
  );

  /* ------------------------- effects ------------------------- */

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    writeStored("reader-theme", theme);
  }, [theme]);

  useEffect(() => {
    writeStored("reader-fontSize", fontSize);
    writeStored("reader-fontFamily", fontFamily);
  }, [fontSize, fontFamily]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    Promise.all([postApi.getPost(id, token), postApi.getComments(id)])
      .then(([postRes, commentsRes]) => {
        if (cancelled) return;

        const fetchedPost = postRes.data;
        setPost(fetchedPost);
        setComments(commentsRes.data || []);

        if (fetchedPost?.content) {
          const words = fetchedPost.content.trim().split(/\s+/).filter(Boolean)
            .length;
          setReadTime(Math.max(1, Math.ceil(words / 200)));
        }
      })
      .catch((err) => {
        if (!cancelled) console.error(err);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id, token]);

  useEffect(() => {
    const handleScroll = () => {
      const doc = document.documentElement;
      const total = doc.scrollHeight - doc.clientHeight;
      const progress =
        total > 0
          ? Math.min(100, Math.max(0, (window.scrollY / total) * 100))
          : 0;
      setScrollProgress(progress);
    };

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", handleScroll);

    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleScroll);
    };
  }, [post?.id]);

  useEffect(() => {
    if (newCommentId && newCommentRef.current) {
      newCommentRef.current.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
  }, [newCommentId]);

  useEffect(() => {
    if (!newCommentId) return;
    const t = setTimeout(() => setNewCommentId(null), 3000);
    return () => clearTimeout(t);
  }, [newCommentId]);

  useEffect(() => {
    if (!showSettings) return;

    const onPointerDown = (e) => {
      if (settingsRef.current && !settingsRef.current.contains(e.target)) {
        setShowSettings(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") setShowSettings(false);
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [showSettings]);

  useEffect(() => () => clearTimeout(copiedTimerRef.current), []);

  /* ------------------------- handlers ------------------------- */

  const countAll = (nodes = []) =>
    nodes.reduce((sum, n) => sum + 1 + countAll(n.replies || []), 0);

  const needAuth = () => nav("/signin", { state: { from: `/post/${id}` } });

  const handleReactionChange = useCallback((liked, likeCount) => {
    setPost((p) => (p ? { ...p, likedByMe: liked, likeCount } : p));
  }, []);

  const copyLink = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        const ta = document.createElement("textarea");
        ta.value = shareUrl;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      setCopied(true);
      clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked — silently ignore */
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    const text = newComment.trim();
    if (!text || !token || !account) return;

    const tempId = `temp-${Date.now()}`;
    const optimistic = {
      id: tempId,
      content: text,
      createdAt: new Date().toISOString(),
      author: {
        id: account.id,
        username: account.username,
        displayName: account.displayName,
        avatarUrl: account.avatarUrl,
      },
      replies: [],
      _optimistic: true,
    };

    setComments((prev) => [...prev, optimistic]);
    setNewComment("");
    setSubmitting(true);

    try {
      const res = await postApi.addComment(id, text, null, token);
      setComments((prev) =>
        prev.map((c) => (c.id === tempId ? res.data : c))
      );
      setNewCommentId(res.data.id);
    } catch (err) {
      setComments((prev) => prev.filter((c) => c.id !== tempId));
      alert(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const submitReply = async (content, parentId, onSuccess) => {
    if (!token) return;
    setSubmitting(true);

    try {
      const res = await postApi.addComment(id, content, parentId, token);

      const addReplyToTree = (nodes) =>
        nodes.map((node) => {
          if (node.id === parentId) {
            return { ...node, replies: [...(node.replies || []), res.data] };
          }
          if (node.replies?.length) {
            return { ...node, replies: addReplyToTree(node.replies) };
          }
          return node;
        });

      setComments((prev) => addReplyToTree(prev));
      onSuccess?.();
    } catch (err) {
      alert(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  /* ------------------------- render ------------------------- */

  if (loading) return <div className="center">Loading…</div>;

  if (!post) {
    return (
      <div className="center">
        Post not found. <Link to="/">Go back</Link>
      </div>
    );
  }

  return (
    <>
      <div className="reading-progress-container">
        <div
          className="reading-progress-bar"
          style={{ width: `${scrollProgress}%` }}
        />
      </div>

      <Header>
        <Link to="/" className="btn btn-ghost btn-sm">
          ← Back to Feed
        </Link>
      </Header>

      <main className="container reader reader-page">
        <article className="post-card">
          {post.media?.[0]?.url && (
            <img
              src={post.media[0].url}
              alt={post.title}
              className="post-cover"
            />
          )}

          <div className="post-body">
            <div className="reader-eyebrow">A STORY FROM THE ANYBLOG COMMUNITY</div>
            <h1 className="post-hero-title">{post.title}</h1>

            <div className="post-header-meta">
              <img
                src={avatarUrl(post.author)}
                alt={post.author?.username || "author"}
                className="post-header-avatar"
              />
              <div className="post-meta-text">
                <div className="post-author-line">
                  <span className="author">
                    {post.author?.displayName ||
                      post.author?.username ||
                      "Anonymous"}
                  </span>
                  <FollowButton
                    account={account}
                    author={post.author}
                    onNeedAuth={needAuth}
                  />
                </div>
                <div className="post-meta-sub">
                  <span>{formatDate(post.createdAt)}</span>
                  <span className="post-meta-sep">•</span>
                  <span>{readTime} min read</span>
                </div>
              </div>
            </div>

            <div
              className="prose"
              style={{
                "--user-font-size": fontSize,
                "--user-font-family": fontFamily,
              }}
            >
              {post.content}
            </div>
          </div>
        </article>

        {/* Floating reader settings */}
        <div className="reader-settings-floating" ref={settingsRef}>
          {showSettings && (
            <div
              className="reader-settings-panel"
              role="group"
              aria-label="Reading settings"
            >
              <div className="settings-group">
                <span className="settings-label">Theme</span>
                <div className="settings-options">
                  <button
                    type="button"
                    className={`icon-btn ${theme === "dark" ? "active" : ""}`}
                    onClick={() => setTheme("dark")}
                    title="Dark mode"
                    aria-pressed={theme === "dark"}
                  >
                    🌙
                  </button>
                  <button
                    type="button"
                    className={`icon-btn ${theme === "light" ? "active" : ""}`}
                    onClick={() => setTheme("light")}
                    title="Light mode"
                    aria-pressed={theme === "light"}
                  >
                    ☀️
                  </button>
                </div>
              </div>

              <div className="settings-group">
                <span className="settings-label">Font Size</span>
                <div className="settings-options">
                  <button
                    type="button"
                    className={`icon-btn ${fontSize === "17px" ? "active" : ""}`}
                    onClick={() => setFontSize("17px")}
                    title="Small text"
                    aria-pressed={fontSize === "17px"}
                  >
                    A-
                  </button>
                  <button
                    type="button"
                    className={`icon-btn ${fontSize === "19px" ? "active" : ""}`}
                    onClick={() => setFontSize("19px")}
                    title="Normal text"
                    aria-pressed={fontSize === "19px"}
                  >
                    A
                  </button>
                  <button
                    type="button"
                    className={`icon-btn ${fontSize === "22px" ? "active" : ""}`}
                    onClick={() => setFontSize("22px")}
                    title="Large text"
                    aria-pressed={fontSize === "22px"}
                  >
                    A+
                  </button>
                </div>
              </div>

              <div className="settings-group">
                <span className="settings-label">Font Style</span>
                <div className="settings-options">
                  <button
                    type="button"
                    className={`icon-btn ${
                      fontFamily === "var(--font-serif)" ? "active" : ""
                    }`}
                    onClick={() => setFontFamily("var(--font-serif)")}
                    style={{ fontFamily: "var(--font-serif)" }}
                    aria-pressed={fontFamily === "var(--font-serif)"}
                  >
                    Serif
                  </button>
                  <button
                    type="button"
                    className={`icon-btn ${
                      fontFamily === "var(--font-sans)" ? "active" : ""
                    }`}
                    onClick={() => setFontFamily("var(--font-sans)")}
                    style={{ fontFamily: "var(--font-sans)" }}
                    aria-pressed={fontFamily === "var(--font-sans)"}
                  >
                    Sans
                  </button>
                </div>
              </div>
            </div>
          )}

          <button
            type="button"
            className="settings-toggle-btn"
            onClick={() => setShowSettings((s) => !s)}
            title={showSettings ? "Close reading settings" : "Reading settings"}
            aria-label={
              showSettings ? "Close reading settings" : "Open reading settings"
            }
            aria-expanded={showSettings}
          >
            {showSettings ? "✕" : "Aa"}
          </button>
        </div>

        <div className="post-utility-bar">
          <button type="button" className="utility-btn" onClick={copyLink}>
            {copied ? "✅ Link Copied!" : "🔗 Copy Link"}
          </button>
          <a
            className="utility-btn"
            href={tweetUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            🐦 Share
          </a>
        </div>

        <div className="post-reactions-bar">
          <ReactButton
            post={post}
            account={account}
            token={token}
            onNeedAuth={needAuth}
            onChange={handleReactionChange}
          />
          <span className="post-reactions-hint">
            {post.likedByMe ? "You loved this" : "Love this post"}
          </span>
        </div>

        {account ? (
          <div className="card wide comment-form-card">
            <h4>Leave a comment</h4>
            <form onSubmit={handleAddComment} className="stack">
              <textarea
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder="Share your thoughts…"
                rows={4}
                required
                aria-label="Write a comment"
              />
              <button
                type="submit"
                className="btn btn-primary"
                disabled={submitting}
                style={{ alignSelf: "flex-start" }}
              >
                {submitting ? "Posting…" : "Post Comment"}
              </button>
            </form>
          </div>
        ) : (
          <div className="signin-prompt">
            <p>
              <Link to="/signin" state={{ from: `/post/${id}` }}>
                Sign in
              </Link>{" "}
              to join the discussion — or{" "}
              <Link to="/signup" state={{ from: `/post/${id}` }}>
                create an account
              </Link>
              .
            </p>
          </div>
        )}

        <section className="discussion">
          <div className="discussion-head">
            <h3>Discussion</h3>
            <span className="discussion-count">{countAll(comments)}</span>
          </div>

          {comments.length === 0 ? (
            <p className="muted">No comments yet. Start the conversation!</p>
          ) : (
            <div className="stack" style={{ gap: 18 }}>
              {comments.map((comment) => (
                <CommentItem
                  key={comment.id}
                  comment={comment}
                  replyingTo={replyingTo}
                  setReplyingTo={setReplyingTo}
                  submitReply={submitReply}
                  isSubmitting={submitting}
                  isNew={comment.id === newCommentId}
                  registerRef={newCommentRef}
                />
              ))}
            </div>
          )}
        </section>
      </main>
    </>
  );
}
