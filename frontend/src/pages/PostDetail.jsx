import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { postApi } from "../api/posts.js";
import { useAuth } from "../context/AuthContext.jsx";
import Header from "../components/Header.jsx";
import { avatarUrl, formatDate, readingTime } from "../utils/format.js";

const LONG_DATE = { month: "long", day: "numeric", year: "numeric" };

const FONT_SIZES = [
  { value: "17px", label: "A-", title: "Small text" },
  { value: "19px", label: "A", title: "Normal text" },
  { value: "22px", label: "A+", title: "Large text" },
];

const FONT_FAMILIES = [
  { value: "var(--font-serif)", label: "Serif" },
  { value: "var(--font-sans)", label: "Sans" },
];

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */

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
    /* storage unavailable: ignore */
  }
};

const errorMessage = (err) => err?.message || "Something went wrong. Please try again.";

const countAll = (nodes = []) => nodes.reduce((sum, n) => sum + 1 + countAll(n.replies || []), 0);

/* ------------------------------------------------------------------ */
/* Follow button (state resets via `key` on the author, not an effect) */
/* ------------------------------------------------------------------ */

function FollowButton({ account, author }) {
  const [following, setFollowing] = useState(false);

  // Hide when logged out or viewing your own post
  if (!account || !author || account.id === author.id) return null;

  return (
    <button
      type="button"
      className={`follow-btn ${following ? "following" : ""}`}
      onClick={() => setFollowing((f) => !f)} // local-only for now: wire to a follow API later
      title={following ? "Unfollow" : "Follow"}
      aria-pressed={following}
      aria-label={following ? "Unfollow author" : "Follow author"}
    >
      <svg
        className="follow-icon"
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={following ? 3 : 2.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {following ? (
          <polyline points="20 6 9 17 4 12" />
        ) : (
          <>
            <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
            <circle cx="8.5" cy="7" r="4" />
            <line x1="20" y1="8" x2="20" y2="14" />
            <line x1="23" y1="11" x2="17" y2="11" />
          </>
        )}
      </svg>
      <span>{following ? "Following" : "Follow"}</span>
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Heart button (remounted via `key` when the post/viewer changes)     */
/* ------------------------------------------------------------------ */

function ReactButton({ post, account, token, onNeedAuth, onChange }) {
  const [liked, setLiked] = useState(Boolean(post.likedByMe));
  const [count, setCount] = useState(Number(post.likeCount ?? 0));
  const [busy, setBusy] = useState(false);

  const click = async () => {
    if (!account) return onNeedAuth();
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
      <span className="post-react-icon" aria-hidden="true">{liked ? "❤️" : "🤍"}</span>
      <span className="post-react-count">{count}</span>
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Floating reader settings                                            */
/* ------------------------------------------------------------------ */

function ReaderSettings({ theme, setTheme, fontSize, setFontSize, fontFamily, setFontFamily }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  // Close on outside click / Escape
  useEffect(() => {
    if (!open) return undefined;

    const onPointerDown = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
    };
    const onKeyDown = (e) => e.key === "Escape" && setOpen(false);

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div className="reader-settings-floating" ref={rootRef}>
      {open && (
        <div className="reader-settings-panel" role="group" aria-label="Reading settings">
          <div className="settings-group">
            <span className="settings-label">Theme</span>
            <div className="settings-options">
              <button type="button" className={`icon-btn ${theme === "dark" ? "active" : ""}`} onClick={() => setTheme("dark")} title="Dark mode" aria-pressed={theme === "dark"}>🌙</button>
              <button type="button" className={`icon-btn ${theme === "light" ? "active" : ""}`} onClick={() => setTheme("light")} title="Light mode" aria-pressed={theme === "light"}>☀️</button>
            </div>
          </div>

          <div className="settings-group">
            <span className="settings-label">Font size</span>
            <div className="settings-options">
              {FONT_SIZES.map((s) => (
                <button
                  key={s.value}
                  type="button"
                  className={`icon-btn ${fontSize === s.value ? "active" : ""}`}
                  onClick={() => setFontSize(s.value)}
                  title={s.title}
                  aria-pressed={fontSize === s.value}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <div className="settings-group">
            <span className="settings-label">Font style</span>
            <div className="settings-options">
              {FONT_FAMILIES.map((f) => (
                <button
                  key={f.value}
                  type="button"
                  className={`icon-btn ${fontFamily === f.value ? "active" : ""}`}
                  onClick={() => setFontFamily(f.value)}
                  style={{ fontFamily: f.value }}
                  aria-pressed={fontFamily === f.value}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <button
        type="button"
        className="settings-toggle-btn"
        onClick={() => setOpen((o) => !o)}
        title={open ? "Close reading settings" : "Reading settings"}
        aria-label={open ? "Close reading settings" : "Open reading settings"}
        aria-expanded={open}
      >
        {open ? "✕" : "Aa"}
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Comment node (recursive)                                            */
/* ------------------------------------------------------------------ */

function CommentItem({ comment, replyingTo, setReplyingTo, submitReply, isSubmitting, isNew = false, registerRef }) {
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
      className={`comment ${isNew ? "comment-new" : ""} ${comment._optimistic ? "comment-pending" : ""}`}
      ref={isNew ? registerRef : undefined}
    >
      <div className="comment-box">
        <div className="comment-meta">
          <img src={avatarUrl(comment.author)} alt="" className="comment-avatar" />
          <span className="comment-author">{comment.author?.displayName || comment.author?.username || "…"}</span>
          <span className="comment-date">• {formatDate(comment.createdAt)}</span>
          {comment._optimistic && <span className="comment-pending-tag">sending…</span>}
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
          <button type="submit" className="btn btn-primary btn-sm" disabled={isSubmitting}>Send</button>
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
  const { hash } = useLocation();

  /* ---------- post + comments (loading is derived, never set in an effect) ---------- */
  const [data, setData] = useState({ key: null, post: null, comments: [] });
  const requestKey = `${id}:${token ?? ""}`;
  const loading = data.key !== requestKey;
  const { post, comments } = data;

  const setPost = useCallback(
    (updater) =>
      setData((d) => ({ ...d, post: typeof updater === "function" ? updater(d.post) : updater })),
    []
  );
  const setComments = useCallback(
    (updater) =>
      setData((d) => ({ ...d, comments: typeof updater === "function" ? updater(d.comments) : updater })),
    []
  );

  const [newComment, setNewComment] = useState("");
  const [replyingTo, setReplyingTo] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [newCommentId, setNewCommentId] = useState(null);

  const [scrollProgress, setScrollProgress] = useState(0);
  const [copied, setCopied] = useState(false);

  const [theme, setTheme] = useState(() => readStored("reader-theme", "dark"));
  const [fontSize, setFontSize] = useState(() => readStored("reader-fontSize", "19px"));
  const [fontFamily, setFontFamily] = useState(() => readStored("reader-fontFamily", "var(--font-serif)"));

  const newCommentRef = useRef(null);
  const copiedTimerRef = useRef(null);

  const shareUrl = typeof window !== "undefined" ? window.location.href : "";
  const tweetUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(post?.title || "")}&url=${encodeURIComponent(shareUrl)}`;
  const readTime = useMemo(() => readingTime(post?.content ?? ""), [post?.content]);

  /* ------------------------- effects ------------------------- */

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    writeStored("reader-theme", theme);
  }, [theme]);

  useEffect(() => {
    writeStored("reader-fontSize", fontSize);
    writeStored("reader-fontFamily", fontFamily);
  }, [fontSize, fontFamily]);

  // Load the post + comments. setData runs only after the requests finish.
  useEffect(() => {
    let cancelled = false;

    Promise.all([postApi.getPost(id, token), postApi.getComments(id)])
      .then(([postRes, commentsRes]) => {
        if (!cancelled) setData({ key: requestKey, post: postRes.data, comments: commentsRes.data || [] });
      })
      .catch((err) => {
        console.error(err);
        if (!cancelled) setData({ key: requestKey, post: null, comments: [] });
      });

    return () => {
      cancelled = true;
    };
  }, [id, token, requestKey]);

  // Reading progress bar
  useEffect(() => {
    const update = () => {
      const doc = document.documentElement;
      const total = doc.scrollHeight - doc.clientHeight;
      setScrollProgress(total > 0 ? Math.min(100, Math.max(0, (window.scrollY / total) * 100)) : 0);
    };

    const raf = requestAnimationFrame(update); // initial value, not a synchronous setState
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [post?.id]);

  // Jump to the comments when the URL ends with #comments
  useEffect(() => {
    if (!loading && hash === "#comments") {
      document.getElementById("comments")?.scrollIntoView({ behavior: "smooth" });
    }
  }, [loading, hash]);

  // Scroll to + highlight a freshly added comment
  useEffect(() => {
    if (newCommentId && newCommentRef.current) {
      newCommentRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [newCommentId]);

  useEffect(() => {
    if (!newCommentId) return undefined;
    const t = setTimeout(() => setNewCommentId(null), 3000);
    return () => clearTimeout(t);
  }, [newCommentId]);

  useEffect(() => {
    const timer = copiedTimerRef;
    return () => clearTimeout(timer.current);
  }, []);

  /* ------------------------- handlers ------------------------- */

  const needAuth = () => nav("/signin", { state: { from: `/post/${id}` } });

  const handleReactionChange = useCallback(
    (liked, likeCount) => setPost((p) => (p ? { ...p, likedByMe: liked, likeCount } : p)),
    [setPost]
  );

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
      /* clipboard blocked: ignore */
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
      setComments((prev) => prev.map((c) => (c.id === tempId ? res.data : c)));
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
          if (node.id === parentId) return { ...node, replies: [...(node.replies || []), res.data] };
          if (node.replies?.length) return { ...node, replies: addReplyToTree(node.replies) };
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
        <div>
          Post not found. <Link to="/">Go back</Link>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="reading-progress-container">
        <div className="reading-progress-bar" style={{ width: `${scrollProgress}%` }} />
      </div>

      <Header />

      <main className="container reader">
        <article className="post-card">
          {post.media?.[0]?.url && <img src={post.media[0].url} alt={post.title} className="post-cover" />}

          <div className="post-body">
            <h1 className="post-hero-title">{post.title}</h1>

            <div className="post-header-meta">
              <img src={avatarUrl(post.author)} alt="" className="post-header-avatar" />
              <div className="post-meta-text">
                <div className="post-author-line">
                  <span className="author">{post.author?.displayName || post.author?.username || "Anonymous"}</span>
                  <FollowButton key={post.author?.id} account={account} author={post.author} />
                </div>
                <div className="post-meta-sub">
                  <span>{formatDate(post.createdAt, LONG_DATE)}</span>
                  <span className="post-meta-sep">•</span>
                  <span>{readTime} min read</span>
                </div>
              </div>
            </div>

            <div className="prose" style={{ "--user-font-size": fontSize, "--user-font-family": fontFamily }}>
              {post.content}
            </div>
          </div>
        </article>

        <ReaderSettings
          theme={theme}
          setTheme={setTheme}
          fontSize={fontSize}
          setFontSize={setFontSize}
          fontFamily={fontFamily}
          setFontFamily={setFontFamily}
        />

        <div className="post-utility-bar">
          <button type="button" className="utility-btn" onClick={copyLink}>
            {copied ? "✅ Link copied!" : "🔗 Copy link"}
          </button>
          <a className="utility-btn" href={tweetUrl} target="_blank" rel="noopener noreferrer">🐦 Share</a>
        </div>

        <div className="post-reactions-bar">
          <ReactButton
            key={`${post.id}:${token ?? "anon"}`}
            post={post}
            account={account}
            token={token}
            onNeedAuth={needAuth}
            onChange={handleReactionChange}
          />
          <span className="post-reactions-hint">{post.likedByMe ? "You loved this" : "Love this post"}</span>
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
              <button type="submit" className="btn btn-primary" disabled={submitting} style={{ alignSelf: "flex-start" }}>
                {submitting ? "Posting…" : "Post comment"}
              </button>
            </form>
          </div>
        ) : (
          <div className="signin-prompt">
            <p>
              <Link to="/signin" state={{ from: `/post/${id}` }}>Sign in</Link> to join the discussion — or{" "}
              <Link to="/signup" state={{ from: `/post/${id}` }}>create an account</Link>.
            </p>
          </div>
        )}

        <section className="discussion" id="comments">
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