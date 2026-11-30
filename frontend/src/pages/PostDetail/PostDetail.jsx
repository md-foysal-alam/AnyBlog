import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  Check,
  ChevronDown,
  ChevronRight,
  Link2,
  MessageCircleMore,
  Share2,
} from "lucide-react";
import { postApi } from "../../api/posts.js";
import FollowButton from "../../Components/FollowButton.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import Header from "../../Components/Header.jsx";
import "./PostDetail.css";

const SAVED_POSTS_KEY = "anyblog:saved-posts";

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const avatarUrl = (user) =>
  user?.avatarUrl ||
  `https://ui-avatars.com/api/?name=${encodeURIComponent(
    user?.displayName || user?.username || "user"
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

const timeAgo = (iso) => {
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return "";
  const min = Math.floor((Date.now() - ts) / 60_000);
  if (min < 1) return "just now";
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  if (day < 7) return `${day}d ago`;
  return new Date(ts).toLocaleDateString(undefined, {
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

const countAll = (nodes = []) =>
  nodes.reduce((sum, node) => sum + 1 + countAll(node.replies || []), 0);

const COMMENT_SORTS = [
  { value: "oldest", label: "Oldest" },
  { value: "newest", label: "Newest" },
  { value: "replies", label: "Most replies" },
];

/* ------------------------------------------------------------------ */
/* Heart / reaction button (stacked in the left rail)                  */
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
      title={liked ? "You loved this" : "Love this post"}
    >
      <span className="post-react-icon" aria-hidden="true">
        {liked ? "❤️" : "🤍"}
      </span>
      <span className="post-react-count">{count}</span>
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Comment node (recursive, collapsible thread)                        */
/* ------------------------------------------------------------------ */

function CommentItem({
  comment,
  postAuthorUsername,
  replyingTo,
  setReplyingTo,
  submitReply,
  isSubmitting,
  isNew = false,
  registerRef,
  depth = 0,
}) {
  const [replyText, setReplyText] = useState("");
  const [collapsed, setCollapsed] = useState(false);
  const isReplying = replyingTo === comment.id;
  const replyCount = countAll(comment.replies || []);
  const isPostAuthor =
    postAuthorUsername && comment.author?.username === postAuthorUsername;

  const handleReplySubmit = (event) => {
    event.preventDefault();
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
      } ${collapsed ? "collapsed" : ""} ${depth >= 3 ? "deep" : ""}`}
      ref={isNew ? registerRef : undefined}
    >
      <div className="comment-rail">
        <img src={avatarUrl(comment.author)} alt="" className="comment-avatar" />
        {!collapsed && (
          <button
            type="button"
            className="thread-line"
            onClick={() => setCollapsed(true)}
            aria-label="Collapse thread"
            title="Collapse thread"
          />
        )}
      </div>

      <div className="comment-main">
        <div className="comment-box">
          <div className="comment-meta">
            <span className="comment-author">
              {comment.author?.displayName || comment.author?.username || "…"}
            </span>
            {isPostAuthor && <span className="post-author-tag">Author</span>}
            <span className="comment-date">{timeAgo(comment.createdAt)}</span>
            {comment._optimistic && (
              <span className="comment-pending-tag">sending…</span>
            )}
          </div>

          {collapsed ? (
            <div className="comment-actions">
              <button
                type="button"
                className="collapse-btn"
                onClick={() => setCollapsed(false)}
              >
                <ChevronRight />
                Expand
                {replyCount > 0 && (
                  <span className="collapsed-summary">
                    · {replyCount} {replyCount === 1 ? "reply" : "replies"}
                  </span>
                )}
              </button>
            </div>
          ) : (
            <>
              <div className="comment-body">{comment.content}</div>

              <div className="comment-actions">
                <button
                  type="button"
                  onClick={() => setReplyingTo(isReplying ? null : comment.id)}
                  className="reply-btn"
                  disabled={comment._optimistic}
                >
                  {isReplying ? "Cancel" : "Reply"}
                </button>
                <button
                  type="button"
                  className="collapse-btn"
                  onClick={() => setCollapsed(true)}
                  aria-label="Collapse thread"
                >
                  <ChevronDown />
                  Collapse
                </button>
              </div>
            </>
          )}
        </div>

        {!collapsed && isReplying && (
          <form onSubmit={handleReplySubmit} className="reply-form">
            <input
              autoFocus
              value={replyText}
              onChange={(event) => setReplyText(event.target.value)}
              placeholder="Write a reply…"
              aria-label="Write a reply"
            />
            <button
              type="submit"
              className="btn btn-primary btn-sm"
              disabled={isSubmitting || !replyText.trim()}
            >
              Send
            </button>
          </form>
        )}

        {!collapsed && comment.replies?.length > 0 && (
          <div className="reply-list">
            {comment.replies.map((reply) => (
              <CommentItem
                key={reply.id}
                comment={reply}
                postAuthorUsername={postAuthorUsername}
                replyingTo={replyingTo}
                setReplyingTo={setReplyingTo}
                submitReply={submitReply}
                isSubmitting={isSubmitting}
                depth={depth + 1}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Post detail page                                                    */
/* ------------------------------------------------------------------ */

export default function PostDetail() {
  const { id } = useParams();
  const { account, token } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [post, setPost] = useState(null);
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState("");
  const [replyingTo, setReplyingTo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [newCommentId, setNewCommentId] = useState(null);
  const [commentSort, setCommentSort] = useState("oldest");

  // Reading experience.
  const [scrollProgress, setScrollProgress] = useState(0);
  const [copied, setCopied] = useState(false);
  const [readTime, setReadTime] = useState(1);
  const [saved, setSaved] = useState(false);

  // Reader customizer.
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
  const submittingRef = useRef(false); // FIX: synchronous double-submit guard

  // FIX: canonical URL (no hash, stable across #comments navigation)
  const shareUrl = useMemo(() => {
    if (typeof window === "undefined") return "";
    return `${window.location.origin}/post/${id}`;
  }, [id]);

  const tweetUrl = useMemo(
    () =>
      `https://twitter.com/intent/tweet?text=${encodeURIComponent(
        post?.title || ""
      )}&url=${encodeURIComponent(shareUrl)}`,
    [post?.title, shareUrl]
  );

  const sortedComments = useMemo(() => {
    const list = [...comments];
    const time = (comment) => new Date(comment.createdAt || 0).getTime();
    if (commentSort === "newest") return list.sort((a, b) => time(b) - time(a));
    if (commentSort === "replies") {
      return list.sort(
        (a, b) =>
          countAll(b.replies || []) - countAll(a.replies || []) ||
          time(a) - time(b)
      );
    }
    return list.sort((a, b) => time(a) - time(b));
  }, [comments, commentSort]);

  const totalComments = useMemo(() => countAll(comments), [comments]);

  /* ------------------------- effects ------------------------- */

  // FIX: reader theme is page-scoped. Capture the host theme on mount
  // and restore it on unmount / on every change, so navigating away
  // doesn't leave the whole app stuck in the reader theme.
  useEffect(() => {
    const root = document.documentElement;
    const previous = root.getAttribute("data-theme");

    root.setAttribute("data-theme", theme);
    writeStored("reader-theme", theme);

    return () => {
      if (previous === null) root.removeAttribute("data-theme");
      else root.setAttribute("data-theme", previous);
    };
  }, [theme]);

  useEffect(() => {
    writeStored("reader-fontSize", fontSize);
    writeStored("reader-fontFamily", fontFamily);
  }, [fontSize, fontFamily]);

  // Reading-list state for this post.
  useEffect(() => {
    try {
      const list = JSON.parse(readStored(SAVED_POSTS_KEY, "[]"));
      setSaved(Array.isArray(list) && list.map(String).includes(String(id)));
    } catch {
      setSaved(false);
    }
  }, [id]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setPost(null);
    setComments([]);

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
        } else {
          setReadTime(1);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          console.error("Failed to load post:", err);
          setPost(null);
          setComments([]);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id, token]);

  // Feed links to /post/:id#comments, so jump to the discussion.
  useEffect(() => {
    if (!post || location.hash !== "#comments") return;
    const timer = setTimeout(() => {
      document.getElementById("comments")?.scrollIntoView({ block: "start" });
    }, 0);
    return () => clearTimeout(timer);
  }, [post?.id, location.hash]);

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
    if (!newCommentId) return undefined;
    const timer = setTimeout(() => setNewCommentId(null), 3000);
    return () => clearTimeout(timer);
  }, [newCommentId]);

  useEffect(() => {
    if (!showSettings) return undefined;

    const onPointerDown = (event) => {
      if (settingsRef.current && !settingsRef.current.contains(event.target)) {
        setShowSettings(false);
      }
    };

    const onKeyDown = (event) => {
      if (event.key === "Escape") setShowSettings(false);
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [showSettings]);

  useEffect(() => {
    return () => clearTimeout(copiedTimerRef.current);
  }, []);

  /* ------------------------- handlers ------------------------- */

  const needAuth = () =>
    navigate("/signin", { state: { from: `/post/${id}` } });

  const handleReactionChange = useCallback((liked, likeCount) => {
    setPost((current) =>
      current ? { ...current, likedByMe: liked, likeCount } : current
    );
  }, []);

  const toggleSaved = () => {
    const key = String(id);
    try {
      const list = JSON.parse(readStored(SAVED_POSTS_KEY, "[]"));
      const current = Array.isArray(list) ? list.map(String) : [];
      const next = current.includes(key)
        ? current.filter((item) => item !== key)
        : [...current, key];
      writeStored(SAVED_POSTS_KEY, JSON.stringify(next));
    } catch {
      /* ignore broken storage */
    }
    setSaved((value) => !value);
  };

  const scrollToComments = () =>
    document
      .getElementById("comments")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });

  const copyLink = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        const textarea = document.createElement("textarea");
        textarea.value = shareUrl;
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
      }

      setCopied(true);
      clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      /* Clipboard access may be blocked by the browser. */
    }
  };

  const handleAddComment = async (event) => {
    event?.preventDefault();
    const text = newComment.trim();
    // FIX: use a ref guard so rapid Ctrl+Enter double-fires can't slip
    // through the async setState window.
    if (!text || !token || !account || submittingRef.current) return;

    submittingRef.current = true;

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

    setComments((previous) => [...previous, optimistic]);
    setNewComment("");
    setSubmitting(true);

    try {
      const res = await postApi.addComment(id, text, null, token);
      setComments((previous) =>
        previous.map((comment) => (comment.id === tempId ? res.data : comment))
      );
      setNewCommentId(res.data.id);
    } catch (err) {
      setComments((previous) =>
        previous.filter((comment) => comment.id !== tempId)
      );
      // FIX: restore the user's text so it isn't lost on failure.
      setNewComment(text);
      window.alert(errorMessage(err));
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const submitReply = async (content, parentId, onSuccess) => {
    // FIX: ref guard for parity with handleAddComment.
    if (!token || submittingRef.current) return;
    submittingRef.current = true;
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

      setComments((previous) => addReplyToTree(previous));
      onSuccess?.();
    } catch (err) {
      window.alert(errorMessage(err));
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  /* ------------------------- render ------------------------- */

  if (loading) {
    return (
      <>
        <Header />
        <div className="center">Loading…</div>
      </>
    );
  }

  if (!post) {
    return (
      <>
        <Header />
        <div className="center">
          <div className="card center-text">
            <h2>Post not found</h2>
            <p className="muted">
              This story may have been removed or is temporarily unavailable.
            </p>
            <Link to="/" className="btn btn-primary">
              Go back to feed
            </Link>
          </div>
        </div>
      </>
    );
  }

  const authorLabel =
    post.author?.displayName || post.author?.username || "Anonymous";
  const followers =
    post.author?.stats?.followersCount ?? post.author?.followersCount;

  return (
    <>
      <div className="reading-progress-container" aria-hidden="true">
        <div
          className="reading-progress-bar"
          style={{ width: `${scrollProgress}%` }}
        />
      </div>

      <Header />

      <main className="container reader reader-page">
        {/* Left: sticky action rail (bottom bar on phones) */}
        <div className="post-rail" role="toolbar" aria-label="Post actions">
          <ReactButton
            key={`${post.id}:${token ?? "anon"}`}
            post={post}
            account={account}
            token={token}
            onNeedAuth={needAuth}
            onChange={handleReactionChange}
          />
          <button
            type="button"
            className="rail-btn"
            onClick={scrollToComments}
            aria-label={`${totalComments} comments`}
            title="Jump to comments"
          >
            <MessageCircleMore />
            <span>{totalComments}</span>
          </button>
          <button
            type="button"
            className={`rail-btn ${saved ? "active" : ""}`}
            onClick={toggleSaved}
            aria-pressed={saved}
            aria-label={saved ? "Remove from reading list" : "Add to reading list"}
            title="Reading list"
          >
            {saved ? <BookmarkCheck /> : <Bookmark />}
            <span>{saved ? "Saved" : "Save"}</span>
          </button>
          <button
            type="button"
            className={`rail-btn ${copied ? "active" : ""}`}
            onClick={copyLink}
            aria-label="Copy link"
            title="Copy link"
          >
            {copied ? <Check /> : <Link2 />}
            <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
          </button>
          <a
            className="rail-btn"
            href={tweetUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Share on X"
            title="Share on X"
          >
            <Share2 />
            <span>Share</span>
          </a>
        </div>

        {/* Center: article + discussion */}
        <div className="post-column">
          <Link to="/" className="back-link">
            <ArrowLeft /> Back to feed
          </Link>

          <article className="post-card">
            {post.media?.[0]?.url && (
              <img
                src={post.media[0].url}
                alt={post.title}
                className="post-cover"
              />
            )}

            <div className="post-body">
              <div className="post-header-meta">
                <img
                  src={avatarUrl(post.author)}
                  alt={post.author?.username || "author"}
                  className="post-header-avatar"
                />

                <div className="post-meta-text">
                  <div className="post-author-line">
                    <span className="author">{authorLabel}</span>
                    {/* FIX: only render FollowButton when we have a real username */}
                    {post.author?.username && (
                      <FollowButton
                        username={post.author.username}
                        account={account}
                        token={token}
                        onNeedAuth={needAuth}
                        initialIsFollowing={
                          post.author?.relationship?.isFollowing ??
                          post.author?.isFollowing
                        }
                        initialFollowersCount={followers}
                      />
                    )}
                  </div>

                  <div className="post-meta-sub">
                    <span>{formatDate(post.createdAt)}</span>
                    <span className="post-meta-sep">•</span>
                    <span>{readTime} min read</span>
                  </div>
                </div>
              </div>

              <h1 className="post-hero-title">{post.title}</h1>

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

          <section className="discussion" id="comments">
            <div className="discussion-head">
              <h3>Discussion</h3>
              <span className="discussion-count">{totalComments}</span>

              {comments.length > 1 && (
                <div className="comment-sort" role="group" aria-label="Sort comments">
                  {COMMENT_SORTS.map((item) => (
                    <button
                      key={item.value}
                      type="button"
                      className={commentSort === item.value ? "active" : ""}
                      onClick={() => setCommentSort(item.value)}
                      aria-pressed={commentSort === item.value}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {account ? (
              <form onSubmit={handleAddComment} className="comment-composer">
                <img
                  src={avatarUrl(account)}
                  alt=""
                  className="composer-avatar"
                />
                <div className="composer-main">
                  <textarea
                    value={newComment}
                    onChange={(event) => setNewComment(event.target.value)}
                    onKeyDown={(event) => {
                      if (
                        event.key === "Enter" &&
                        (event.metaKey || event.ctrlKey)
                      ) {
                        handleAddComment(event);
                      }
                    }}
                    placeholder="Add to the discussion"
                    rows={3}
                    required
                    aria-label="Write a comment"
                  />
                  <div className="composer-foot">
                    <button
                      type="submit"
                      className="btn btn-primary"
                      disabled={submitting || !newComment.trim()}
                    >
                      {submitting ? "Posting…" : "Comment"}
                    </button>
                    <span className="composer-hint">Ctrl + Enter to send</span>
                  </div>
                </div>
              </form>
            ) : (
              <div className="signin-prompt">
                <p>
                  <Link to="/signin" state={{ from: `/post/${id}` }}>
                    Sign in
                  </Link>{" "}
                  to join the discussion, or{" "}
                  <Link to="/signup" state={{ from: `/post/${id}` }}>
                    create an account
                  </Link>
                  .
                </p>
              </div>
            )}

            {comments.length === 0 ? (
              <p className="muted">No comments yet. Start the conversation!</p>
            ) : (
              <div className="comment-list">
                {sortedComments.map((comment) => (
                  <CommentItem
                    key={comment.id}
                    comment={comment}
                    postAuthorUsername={post.author?.username}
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
        </div>

        {/* Right: author card (desktop) */}
        <aside className="post-aside" aria-label="About the author">
          <div className="author-card">
            <div className="author-card-body">
              <div className="author-card-top">
                <img
                  src={avatarUrl(post.author)}
                  alt=""
                  className="author-card-avatar"
                />
                <h2 className="author-card-name">{authorLabel}</h2>
              </div>

              {post.author?.bio && (
                <p className="author-card-bio">{post.author.bio}</p>
              )}

              {followers != null && (
                <p className="author-card-stats">
                  <strong>{followers}</strong>{" "}
                  {Number(followers) === 1 ? "follower" : "followers"}
                </p>
              )}

              {post.author?.username && (
                <Link
                  to={`/users/${post.author.username}`}
                  className="btn btn-ghost btn-sm"
                >
                  View profile
                </Link>
              )}
            </div>
          </div>
        </aside>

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
                    className={`reader-opt ${theme === "dark" ? "active" : ""}`}
                    onClick={() => setTheme("dark")}
                    title="Dark mode"
                    aria-pressed={theme === "dark"}
                  >
                    🌙
                  </button>
                  <button
                    type="button"
                    className={`reader-opt ${theme === "light" ? "active" : ""}`}
                    onClick={() => setTheme("light")}
                    title="Light mode"
                    aria-pressed={theme === "light"}
                  >
                    ☀️
                  </button>
                </div>
              </div>

              <div className="settings-group">
                <span className="settings-label">Font size</span>
                <div className="settings-options">
                  {[
                    ["17px", "A-", "Small text"],
                    ["19px", "A", "Normal text"],
                    ["22px", "A+", "Large text"],
                  ].map(([value, label, title]) => (
                    <button
                      key={value}
                      type="button"
                      className={`reader-opt ${fontSize === value ? "active" : ""}`}
                      onClick={() => setFontSize(value)}
                      title={title}
                      aria-pressed={fontSize === value}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="settings-group">
                <span className="settings-label">Font style</span>
                <div className="settings-options">
                  <button
                    type="button"
                    className={`reader-opt ${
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
                    className={`reader-opt ${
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
            onClick={() => setShowSettings((current) => !current)}
            title={showSettings ? "Close reading settings" : "Reading settings"}
            aria-label={
              showSettings ? "Close reading settings" : "Open reading settings"
            }
            aria-expanded={showSettings}
          >
            {showSettings ? "✕" : "Aa"}
          </button>
        </div>
      </main>
    </>
  );
}