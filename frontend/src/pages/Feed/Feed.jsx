import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  House,
  Tags,
  LayoutGrid,
  Info,
  BookmarkCheck,
  Bookmark,
  MessageCircleMore,
  TrendingUp,
  SquarePen,
} from "lucide-react";
import { postApi } from "../../api/posts.js";
import { useAuth } from "../../context/AuthContext.jsx";
import Header from "../../Components/Header.jsx";
import "./Feed.css";

const SAVED_POSTS_KEY = "anyblog:saved-posts";

const readingTime = (content = "") => {
  const words = String(content).trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
};

const excerpt = (content = "", max = 180) => {
  const clean = String(content).replace(/\s+/g, " ").trim();
  return clean.length <= max ? clean : `${clean.slice(0, max).trimEnd()}…`;
};

const formatDate = (iso) => {
  if (!iso) return "";
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
};

/* Avatar fallback used by <img src={getAvatarUrl(post.author)} /> */
const getAvatarUrl = (author) => {
  if (author?.avatarUrl) return author.avatarUrl;
  const name = author?.displayName || author?.username || "user";
  return `https://ui-avatars.com/api/?name=${encodeURIComponent(
    name
  )}&background=af6a51&color=fff`;
};

/* Tolerate { data: [] }, { data: { posts: [] } } or a raw array. */
const extractPosts = (response) => {
  const payload = response?.data ?? response;
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.posts)) return payload.posts;
  return [];
};

const getSavedPostIds = () => {
  if (typeof window === "undefined") return [];
  try {
    const saved = JSON.parse(window.localStorage.getItem(SAVED_POSTS_KEY) || "[]");
    return Array.isArray(saved) ? saved.map(String) : [];
  } catch {
    return [];
  }
};

const getTimestamp = (value) => {
  const timestamp = new Date(value || 0).getTime();
  return Number.isFinite(timestamp) ? timestamp : 0;
};

const getEngagement = (post) =>
  Number(post.voteCount ?? 0) * 2 +
  Number(post.likeCount ?? 0) +
  Number(post.commentCount ?? 0) * 1.5;

const getHotScore = (post, now) => {
  const ageHours = Math.max(0, (now - getTimestamp(post.createdAt)) / 3_600_000);
  return getEngagement(post) / Math.pow(ageHours + 2, 0.7);
};

/* ------------------------------------------------------------------
 * Like button: optimistic UI with rollback if the API request fails.
 * ------------------------------------------------------------------ */
function ReactButton({ post, account, token, onNeedAuth }) {
  const [liked, setLiked] = useState(Boolean(post.likedByMe));
  const [count, setCount] = useState(Number(post.likeCount ?? 0));
  const [busy, setBusy] = useState(false);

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
      const response = await postApi.reactToPost(post.id, token);
      setLiked(Boolean(response.data.liked));
      setCount(Number(response.data.likeCount ?? 0));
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
      className={`action-btn action-like ${liked ? "liked" : ""}`}
      onClick={click}
      disabled={busy}
      aria-pressed={liked}
      aria-label={liked ? "Remove reaction" : "React with love"}
    >
      <span className="heart" aria-hidden="true">{liked ? "❤️" : "🤍"}</span>
      {count}
    </button>
  );
}

/* ------------------------------------------------------------------
 * Save button: browser-local bookmarks; it does not call the backend.
 * ------------------------------------------------------------------ */
function SaveButton({ postId }) {
  const [saved, setSaved] = useState(() =>
    getSavedPostIds().includes(String(postId))
  );

  const toggleSaved = () => {
    const id = String(postId);
    const current = getSavedPostIds();
    const next = saved
      ? current.filter((item) => item !== id)
      : [...new Set([...current, id])];

    try {
      window.localStorage.setItem(SAVED_POSTS_KEY, JSON.stringify(next));
    } catch {
      // Keep the button usable for this session when browser storage is blocked.
    }
    setSaved((value) => !value);
  };

  return (
    <button
      className={`action-btn ${saved ? "liked" : ""}`}
      type="button"
      onClick={toggleSaved}
      aria-pressed={saved}
      aria-label={saved ? "Remove saved story" : "Save story"}
      title="Saved on this browser"
    >
      {saved ? (
        <>
          <BookmarkCheck size={16} /> Saved
        </>
      ) : (
        <>
          <Bookmark size={16} /> Save
        </>
      )}
    </button>
  );
}

/* ------------------------------------------------------------------
 * Feed page
 * ------------------------------------------------------------------ */
export default function Feed() {
  const { account, stats, token } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const searchQuery = (searchParams.get("q") || "").trim();

  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [sortBy, setSortBy] = useState("hot");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");

    postApi
      .getFeed(token)
      .then((response) => {
        if (!cancelled) setPosts(extractPosts(response));
      })
      .catch((err) => {
        if (!cancelled) setError(err?.message || "Failed to load feed.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  const visiblePosts = useMemo(() => {
    const query = searchQuery.toLocaleLowerCase();
    const now = Date.now();

    const matching = posts.filter((post) => {
      if (!query) return true;
      const searchable = [
        post.title,
        post.content,
        post.author?.username,
        post.author?.displayName,
      ]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase();
      return searchable.includes(query);
    });

    return [...matching].sort((a, b) => {
      if (sortBy === "new") {
        return getTimestamp(b.createdAt) - getTimestamp(a.createdAt);
      }

      if (sortBy === "top") {
        return (
          getEngagement(b) - getEngagement(a) ||
          getTimestamp(b.createdAt) - getTimestamp(a.createdAt)
        );
      }

      return (
        getHotScore(b, now) - getHotScore(a, now) ||
        getTimestamp(b.createdAt) - getTimestamp(a.createdAt)
      );
    });
  }, [posts, searchQuery, sortBy]);

  const needAuth = () => navigate("/signin", { state: { from: "/" } });

  const clearSearch = () => navigate("/");

  return (
    <>
      <Header />

      <div className="feed-layout">
        <aside className="feed-sidebar">
          {account ? (
            <div className="side-profile">
              <div className="side-name">
                {account.displayName || account.username}
              </div>
              <div className="side-handle">@{account.username}</div>
              <Link
                to="/write"
                className="btn btn-primary block"
                style={{ marginTop: 14 }}
              >
                <SquarePen /> Write a Post
              </Link>
              <Link
                to="/dashboard"
                className="btn btn-ghost block"
                style={{ marginTop: 8 }}
              >
                <LayoutGrid /> Dashboard
              </Link>

              <div className="side-stats">
                <div className="side-stat">
                  <span className="side-stat-num">{stats?.totalPosts ?? 0}</span>
                  <span className="side-stat-label">Posts</span>
                </div>
                <div className="side-stat">
                  <span className="side-stat-num">
                    {stats?.publishedPosts ?? 0}
                  </span>
                  <span className="side-stat-label">Published</span>
                </div>
                <div className="side-stat">
                  <span className="side-stat-num">{stats?.draftPosts ?? 0}</span>
                  <span className="side-stat-label">Drafts</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="side-cta">
              <h3>Welcome to anyBlog</h3>
              <p className="muted">
                Join a community of writers and readers.
              </p>
              <Link to="/signin" className="btn btn-primary block">
                Sign In
              </Link>
              <Link
                to="/signup"
                className="btn btn-ghost block"
                style={{ marginTop: 8 }}
              >
                Create Account
              </Link>
            </div>
          )}

          <nav className="side-nav" aria-label="Main navigation">
            <Link to="/" className="side-nav-item active">
              <House /> Home
            </Link>
            <Link to="/tags" className="side-nav-item">
              <Tags /> Tags
            </Link>
            <Link to="/trending" className="side-nav-item">
              <TrendingUp /> Trending
            </Link>
            <Link to="/about" className="side-nav-item">
              <Info /> About
            </Link>
          </nav>
        </aside>

        <main className="feed-main">
          <div className="page-head">
            <div>
              <h1>{searchQuery ? "Search stories" : "Latest Stories"}</h1>
              <p className="muted" style={{ margin: "6px 0 0" }}>
                Ideas, tutorials, and perspectives from the anyBlog community.
              </p>
            </div>

            <div className="feed-tabs" role="group" aria-label="Sort stories">
              {[
                { value: "hot", label: "Hot" },
                { value: "new", label: "New" },
                { value: "top", label: "Top" },
              ].map((tab) => (
                <button
                  key={tab.value}
                  type="button"
                  className={`feed-tab ${sortBy === tab.value ? "active" : ""}`}
                  onClick={() => setSortBy(tab.value)}
                  aria-pressed={sortBy === tab.value}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {searchQuery && (
            <div className="search-banner">
              <span>
                Results for <strong>“{searchQuery}”</strong>
                <span className="muted">
                  {" "}
                  · {visiblePosts.length} found in the loaded feed
                </span>
              </span>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={clearSearch}
              >
                Clear search
              </button>
            </div>
          )}

          {loading && <p className="muted">Loading feed…</p>}
          {!loading && error && <div className="alert alert-error">{error}</div>}
          {!loading && !error && posts.length === 0 && (
            <p className="muted">No posts yet. Be the first to write one!</p>
          )}
          {!loading && !error && posts.length > 0 && visiblePosts.length === 0 && (
            <p className="muted">
              No stories match “{searchQuery}”. Try another keyword.
            </p>
          )}

          <div className="feed-list">
            {visiblePosts.map((post) => (
              <article key={post.id} className="feed-card">
                <div
                  className="vote-col"
                  aria-label={`${post.voteCount ?? 0} votes`}
                >
                  <button
                    type="button"
                    className="vote-btn"
                    aria-label="Upvote"
                    title="Voting is not connected yet"
                    disabled
                  >
                    ▲
                  </button>
                  <span className="vote-count">{post.voteCount ?? 0}</span>
                  <button
                    type="button"
                    className="vote-btn"
                    aria-label="Downvote"
                    title="Voting is not connected yet"
                    disabled
                  >
                    ▼
                  </button>
                </div>

                <div className="feed-card-body">
                  <div className="feed-card-meta">
                    <img
                      src={getAvatarUrl(post.author)}
                      alt=""
                      className="feed-avatar"
                      loading="lazy"
                    />
                    <span className="feed-author">
                      {post.author?.displayName ||
                        post.author?.username ||
                        "Anonymous"}
                    </span>
                    <span className="feed-sep">•</span>
                    <span className="feed-date">{formatDate(post.createdAt)}</span>
                    <span className="feed-sep">•</span>
                    <span className="feed-read">
                      {readingTime(post.content)} min read
                    </span>
                  </div>

                  <h2 className="feed-card-title">
                    <Link to={`/post/${post.id}`}>
                      {post.title || "Untitled story"}
                    </Link>
                  </h2>

                  {post.media?.[0]?.url && (
                    <Link
                      to={`/post/${post.id}`}
                      className="feed-thumb-link"
                      tabIndex={-1}
                    >
                      <img
                        src={post.media[0].url}
                        alt={post.title || "Story cover"}
                        className="feed-thumb"
                        loading="lazy"
                      />
                    </Link>
                  )}

                  <p className="feed-card-excerpt">{excerpt(post.content)}</p>

                  <div className="feed-actions">
                    <ReactButton
                      key={`${post.id}:${token || "anonymous"}`}
                      post={post}
                      account={account}
                      token={token}
                      onNeedAuth={needAuth}
                    />
                    <Link to={`/post/${post.id}#comments`} className="action-btn">
                      <MessageCircleMore />{" "}
                      {post.commentCount != null
                        ? post.commentCount
                        : "Comments"}
                    </Link>
                    <SaveButton postId={post.id} />
                    <Link
                      to={`/post/${post.id}`}
                      className="action-btn action-read-more"
                    >
                      Read more →
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </main>
      </div>
    </>
  );
}