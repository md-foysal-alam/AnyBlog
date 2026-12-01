import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  House,
  Tags,
  Info,
  BookmarkCheck,
  Bookmark,
  MessageCircleMore,
  TrendingUp,
  Flame,
  Clock,
  Trophy,
  ArrowBigUp,
  ArrowBigDown,
  LayoutGrid,
  List,
  RefreshCw,
  EyeOff,
  Eye,
  Share2,
  ArrowUp,
  Users,
  X,
  Ellipsis,
  Link2,
  UserX,
  Hash,
  Rocket,
  Star,
  Award,
  HelpCircle,
  ChevronRight,
  Dices,
  CheckCheck,
  SlidersHorizontal,
} from "lucide-react";

import { postApi } from "../../api/posts.js";
import { getPostUrl } from "../../api/postUrl.js";

import FollowButton from "../../Components/FollowButton.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import Header from "../../Components/Header.jsx";

import "./Feed.css";

/* ============================================================
   Constants
   ============================================================ */

const KEYS = {
  saved: "anyblog:saved-posts",
  hidden: "anyblog:hidden-posts",
  muted: "anyblog:muted-authors",
  tags: "anyblog:followed-tags",
  read: "anyblog:read-posts",
  prefs: "anyblog:feed-prefs",
  streak: "anyblog:reading-streak",
};

const PAGE_SIZE = 10;
const POLL_MS = 90_000;

const SORT_TABS = [
  { value: "hot", label: "Hot", Icon: Flame },
  { value: "new", label: "New", Icon: Clock },
  { value: "top", label: "Top", Icon: Trophy },
  { value: "rising", label: "Rising", Icon: Rocket },
  { value: "best", label: "Best", Icon: Star },
];

const RANGES = [
  { value: "day", label: "Today", ms: 86_400_000 },
  { value: "week", label: "Week", ms: 7 * 86_400_000 },
  { value: "month", label: "Month", ms: 30 * 86_400_000 },
  { value: "year", label: "Year", ms: 365 * 86_400_000 },
  { value: "all", label: "All time", ms: Infinity },
];

const LANGUAGES = [
  { value: "", label: "Any language" },
  { value: "en", label: "English" },
  { value: "es", label: "Spanish" },
  { value: "fr", label: "French" },
  { value: "de", label: "German" },
  { value: "hi", label: "Hindi" },
  { value: "bn", label: "Bengali" },
  { value: "ja", label: "Japanese" },
  { value: "other", label: "Other" },
];

const KNOWN_LANGUAGE_CODES = new Set(
  LANGUAGES.map(({ value }) => value).filter(
    (value) => value && value !== "other"
  )
);

const MIN_READ_OPTIONS = [
  { value: 0, label: "Any length" },
  { value: 3, label: "3+ min" },
  { value: 5, label: "5+ min" },
  { value: 10, label: "10+ min" },
];

const NAV_ITEMS = [
  { to: "/", label: "Home", Icon: House, active: true },
  { to: "/tags", label: "Tags", Icon: Tags },
  { to: "/trending", label: "Trending", Icon: TrendingUp },
  { to: "/rising", label: "Rising", Icon: Rocket },
  { to: "/top", label: "Top", Icon: Trophy },
  { to: "/discuss", label: "Discuss", Icon: MessageCircleMore },
  { to: "/about", label: "About", Icon: Info },
];

/* ============================================================
   Helpers
   ============================================================ */

// Reading time.
const readingTime = (content = "") => {
  const words = String(content ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

  return Math.max(1, Math.ceil(words / 200));
};

// Post excerpt.
const excerpt = (content = "", max = 220) => {
  const clean = String(content ?? "").replace(/\s+/g, " ").trim();

  return clean.length <= max
    ? clean
    : `${clean.slice(0, max).trimEnd()}…`;
};

// Timestamp.
const getTimestamp = (value) => {
  const timestamp = new Date(value || 0).getTime();

  return Number.isFinite(timestamp) ? timestamp : 0;
};

// Format post date.
const formatDate = (iso) => {
  const ts = getTimestamp(iso);

  if (!ts) return "";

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

// Avatar.
const getAvatarUrl = (author) => {
  if (author?.avatarUrl) return author.avatarUrl;

  const name = author?.displayName || author?.username || "user";

  return `https://ui-avatars.com/api/?name=${encodeURIComponent(
    name
  )}&background=af6a51&color=fff`;
};

// Extract posts from API response.
const extractPosts = (response) => {
  const payload = response?.data ?? response;

  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.posts)) return payload.posts;

  return [];
};

// Post tags.
const getTags = (post) =>
  (Array.isArray(post?.tags) ? post.tags : [])
    .map((tag) =>
      typeof tag === "string" ? tag : tag?.name || tag?.slug
    )
    .filter(Boolean);

// Author name.
const authorName = (post) =>
  post?.author?.displayName ||
  post?.author?.username ||
  "Anonymous";

// Author identifier for muting.
const authorKey = (post) =>
  String(
    post?.author?.username ||
    post?.author?.displayName ||
    ""
  );

// ------------------------------------------------------------
// SEO-FRIENDLY POST URL HELPERS
// ------------------------------------------------------------

// Public post URL:
// /username/post-slug

const getPublicPostUrl = (post) => {
  if (!post?.slug) {
    console.error(
      "Post is missing its slug:",
      post
    );

    return null;
  }

  if (!post?.author?.username) {
    console.error(
      "Post is missing its author's username:",
      post
    );

    return null;
  }

  return getPostUrl(post);
};

// Absolute public URL for sharing.
const getAbsolutePostUrl = (post) => {
  const path = getPublicPostUrl(post);

  if (!path) {
    throw new Error("Cannot generate a public URL for this post.");
  }

  return new URL(path, window.location.origin).toString();
};

// Read localStorage list.
const readList = (key) => {
  if (typeof window === "undefined") return [];

  try {
    const value = JSON.parse(
      window.localStorage.getItem(key) || "[]"
    );

    return Array.isArray(value)
      ? value.map(String)
      : [];
  } catch {
    return [];
  }
};

// Write JSON to localStorage.
const writeJson = (key, value) => {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(
      key,
      JSON.stringify(value)
    );
  } catch {
    // Ignore unavailable storage.
  }
};

// Read saved preferences.
const readPrefs = () => {
  if (typeof window === "undefined") return {};

  try {
    return (
      JSON.parse(
        window.localStorage.getItem(KEYS.prefs) || "{}"
      ) || {}
    );
  } catch {
    return {};
  }
};

// ------------------------------------------------------------
// SORTING / SCORING HELPERS  (heavily fixed)
// ------------------------------------------------------------

// Engagement score.
// Votes may legitimately be negative (net downvoted posts), so
// we intentionally do NOT clamp the total — downvoted posts
// should rank strictly below neutral posts in every sort mode.
// Likes and comments are defensive-clamped to >= 0.
const getEngagement = (post) => {
  const votes = Number(post?.voteCount ?? 0);
  const likes = Math.max(0, Number(post?.likeCount ?? 0));
  const comments = Math.max(0, Number(post?.commentCount ?? 0));

  return votes * 2 + likes + comments * 1.5;
};

// Hot: fresh + early momentum (Hacker-News-style gravity).
// The "+1" prior keeps a fresh 0-engagement post above a stale
// 0-engagement post, which the original formula did not.
const getHotScore = (post, now) => {
  const score = getEngagement(post);
  const ageHours = Math.max(
    0,
    (now - getTimestamp(post.createdAt)) / 3_600_000
  );

  // Gravity 1.3 — noticeably stronger than the old 0.7, so a
  // 2-day-old post can no longer dominate the front page.
  return (score + 1) / Math.pow(ageHours + 2, 1.3);
};

// Rising: rate of engagement with a hard 96-hour cutoff.
// Old posts can no longer appear in the "Rising" tab.
const getRisingScore = (post, now) => {
  const score = getEngagement(post);
  const ageHours = Math.max(
    1,
    (now - getTimestamp(post.createdAt)) / 3_600_000
  );

  const MAX_AGE_HOURS = 96; // 4 days
  if (ageHours > MAX_AGE_HOURS) return 0;

  const velocity = score / ageHours;
  const recency = Math.sqrt(
    Math.max(0, 1 - ageHours / MAX_AGE_HOURS)
  );

  return velocity * recency;
};

// Best: quality over the chosen range, with prior smoothing so
// 0-engagement posts don't collapse to 0 and destroy the tie.
const getBestScore = (post, now = Date.now()) => {
  const score = getEngagement(post);

  const ageDays = Math.max(
    1,
    (now - getTimestamp(post?.createdAt)) / 86_400_000
  );

  return (score + 1) / Math.log2(ageDays + 2);
};

// Check typing target.
const isTyping = (target) =>
  typeof HTMLElement !== "undefined" &&
  target instanceof HTMLElement &&
  (
    ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) ||
    target.isContentEditable
  );

// Escape regular expression.
const escapeRegExp = (value) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Local calendar date.
const dateKey = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

// Read streak.
const readStreak = () => {
  if (typeof window === "undefined") return {};

  try {
    return (
      JSON.parse(
        window.localStorage.getItem(KEYS.streak) || "{}"
      ) || {}
    );
  } catch {
    return {};
  }
};

// Update streak.
const bumpStreak = () => {
  const current = readStreak();
  const todayDate = new Date();
  const today = dateKey(todayDate);

  if (current.last === today) return current;

  const yesterdayDate = new Date(todayDate);
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);

  const yesterday = dateKey(yesterdayDate);

  const previousCount = Number(current.count) || 0;
  const previousBest = Number(current.best) || 0;

  const count =
    current.last === yesterday
      ? previousCount + 1
      : 1;

  const next = {
    last: today,
    count,
    best: Math.max(previousBest, count),
  };

  writeJson(KEYS.streak, next);

  return next;
};

// Award tier.
const getAwardTier = (post) => {
  const engagement = getEngagement(post);

  if (engagement >= 250) return "gold";
  if (engagement >= 100) return "silver";
  if (engagement >= 40) return "bronze";

  return "";
};

/* ============================================================
   Small components
   ============================================================ */

// Search highlighting.
function Highlight({ text, query }) {
  if (!query) return text;

  const parts = String(text).split(
    new RegExp(`(${escapeRegExp(query)})`, "gi")
  );

  return parts.map((part, index) =>
    part.toLowerCase() === query.toLowerCase() ? (
      <mark key={index} className="hl">
        {part}
      </mark>
    ) : (
      part
    )
  );
}

// Like button.
function ReactButton({ post, account, token, onNeedAuth }) {
  const [liked, setLiked] = useState(
    Boolean(post.likedByMe)
  );

  const [count, setCount] = useState(
    Number(post.likeCount ?? 0)
  );

  const [busy, setBusy] = useState(false);

  // Sync refreshed post data.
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

    // Optimistic update.
    setLiked(!wasLiked);

    setCount(
      Math.max(
        0,
        previousCount + (wasLiked ? -1 : 1)
      )
    );

    setBusy(true);

    try {
      const response = await postApi.reactToPost(
        post.id,
        token
      );

      const result = response?.data ?? {};

      setLiked(Boolean(result.liked));

      setCount(
        Number(result.likeCount ?? previousCount)
      );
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
      aria-label={
        liked ? "Remove reaction" : "React with love"
      }
    >
      <span className="heart" aria-hidden="true">
        {liked ? "❤️" : "🤍"}
      </span>

      {count}
    </button>
  );
}

// Vote rail.
function VoteRail({ post }) {
  const count = Number(post.voteCount ?? 0);

  return (
    <div
      className="vote-rail"
      role="group"
      aria-label={`${count} votes`}
    >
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

// More menu.
function MoreMenu({ post, canMute, onCopy, onMute }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    const onDown = (event) => {
      if (
        ref.current &&
        !ref.current.contains(event.target)
      ) {
        setOpen(false);
      }
    };

    const onKey = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);

    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Slug-based public sharing URL.
  let shareUrl = "#";

  try {
    shareUrl = getAbsolutePostUrl(post);
  } catch {
    // Do not expose UUID as a fallback.
  }

  const tweet = `https://twitter.com/intent/tweet?text=${encodeURIComponent(
    post.title || "anyBlog story"
  )}&url=${encodeURIComponent(shareUrl)}`;

  return (
    <div className="more-wrap" ref={ref}>
      <button
        type="button"
        className="action-btn"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="More options"
        title="More options"
      >
        <Ellipsis />
      </button>

      {open && (
        <div className="more-menu" role="menu">
          <button
            type="button"
            role="menuitem"
            className="menu-item"
            onClick={() => {
              onCopy();
              setOpen(false);
            }}
          >
            <Link2 />
            Copy link
          </button>

          {shareUrl !== "#" && (
            <a
              role="menuitem"
              className="menu-item"
              href={tweet}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setOpen(false)}
            >
              <Share2 />
              Share on X
            </a>
          )}

          {canMute && (
            <button
              type="button"
              role="menuitem"
              className="menu-item danger"
              onClick={() => {
                onMute();
                setOpen(false);
              }}
            >
              <UserX />
              Hide all from {authorName(post)}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// Skeleton card.
function SkeletonCard() {
  return (
    <div className="feed-card skeleton" aria-hidden="true">
      <div className="feed-card-layout">
        <div className="vote-rail vote-rail-skeleton" />

        <div className="feed-card-main">
          <div className="feed-card-body">
            <div className="sk-line sk-short" />
            <div className="sk-line sk-title" />
            <div className="sk-line" />
            <div className="sk-line sk-mid" />
          </div>
        </div>
      </div>
    </div>
  );
}

// Right rail card.
function RailCard({ title, action, children }) {
  return (
    <div className="rail-card">
      <div className="rail-card-head">
        <h3>{title}</h3>
        {action}
      </div>

      {children}
    </div>
  );
}

// Reading list drawer.
function SavedDrawer({
  open,
  posts,
  onClose,
  onRemove,
  onClear,
}) {
  if (!open) return null;

  return (
    <div
      className="drawer-backdrop"
      onClick={onClose}
    >
      <aside
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Reading list"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="drawer-head">
          <h3>Reading list</h3>

          <div className="drawer-head-actions">
            {posts.length > 0 && (
              <button
                type="button"
                className="link-btn"
                onClick={onClear}
              >
                Clear all
              </button>
            )}

            <button
              type="button"
              className="icon-btn"
              onClick={onClose}
              aria-label="Close"
            >
              <X />
            </button>
          </div>
        </header>

        {posts.length === 0 ? (
          <p className="muted drawer-empty">
            Nothing saved yet. Tap the bookmark icon on a
            story to read it later.
          </p>
        ) : (
          <ul className="drawer-list">
            {posts.map((post) => (
              <li key={post.id} className="drawer-item">
                <div>
                  <Link
                    to={getPublicPostUrl(post) || "/"}
                    onClick={onClose}
                  >
                    {post.title || "Untitled story"}
                  </Link>

                  <span className="muted">
                    {authorName(post)} ·{" "}
                    {readingTime(post.content)} min read
                  </span>
                </div>

                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => onRemove(post.id)}
                  aria-label="Remove from reading list"
                  title="Remove"
                >
                  <X />
                </button>
              </li>
            ))}
          </ul>
        )}
      </aside>
    </div>
  );
}

// Keyboard shortcuts dialog.
function ShortcutsDialog({ open, onClose }) {
  if (!open) return null;

  const rows = [
    ["/", "Focus search"],
    ["j / k", "Next / previous story"],
    ["o", "Open story"],
    ["s", "Save to reading list"],
    ["h", "Hide / unhide"],
    ["r", "Refresh feed"],
    ["n / t", "Sort: New / Top"],
    ["?", "Toggle this dialog"],
    ["Esc", "Close dialogs"],
  ];

  return (
    <div
      className="drawer-backdrop"
      onClick={onClose}
    >
      <aside
        className="drawer drawer-narrow"
        role="dialog"
        aria-modal="true"
        aria-label="Keyboard shortcuts"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="drawer-head">
          <h3>Keyboard shortcuts</h3>

          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close"
          >
            <X />
          </button>
        </header>

        <dl className="kbd-list">
          {rows.map(([key, label]) => (
            <div key={key} className="kbd-row">
              <dt>
                <kbd>{key}</kbd>
              </dt>

              <dd>{label}</dd>
            </div>
          ))}
        </dl>
      </aside>
    </div>
  );
}

/* ============================================================
   Feed page
   ============================================================ */

export default function Feed() {
  const { account, token } = useAuth();

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const searchQuery = (
    searchParams.get("q") || ""
  ).trim();

  const [prefs] = useState(readPrefs);

  const [posts, setPosts] = useState([]);
  const [pending, setPending] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [reloadKey, setReloadKey] = useState(0);

  const [sortBy, setSortBy] = useState(
    prefs.sortBy || "hot"
  );

  const [range, setRange] = useState(
    prefs.range || "week"
  );

  const [view, setView] = useState(
    prefs.view || "card"
  );

  const [filter, setFilter] = useState("all");
  const [activeTag, setActiveTag] = useState("");

  const [language, setLanguage] = useState(
    prefs.language || ""
  );

  const [minRead, setMinRead] = useState(
    prefs.minRead || 0
  );

  const [hideRead, setHideRead] = useState(
    Boolean(prefs.hideRead)
  );

  const [onlyCovers, setOnlyCovers] = useState(
    Boolean(prefs.onlyCovers)
  );

  const [savedIds, setSavedIds] = useState(
    () => readList(KEYS.saved)
  );

  const [hiddenIds, setHiddenIds] = useState(
    () => readList(KEYS.hidden)
  );

  const [mutedAuthors, setMutedAuthors] = useState(
    () => readList(KEYS.muted)
  );

  const [followedTags, setFollowedTags] = useState(
    () => readList(KEYS.tags)
  );

  const [readIds, setReadIds] = useState(
    () => readList(KEYS.read)
  );

  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const [activeId, setActiveId] = useState(null);
  const [toast, setToast] = useState(null);

  const [showTop, setShowTop] = useState(false);
  const [showSavedDrawer, setShowSavedDrawer] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [streak, setStreak] = useState(readStreak);

  const sentinelRef = useRef(null);
  const toastTimer = useRef(null);

  /* ============================================================
     Effects: preferences
     ============================================================ */

  useEffect(() => {
    writeJson(KEYS.prefs, {
      sortBy,
      range,
      view,
      language,
      minRead,
      hideRead,
      onlyCovers,
    });
  }, [
    sortBy,
    range,
    view,
    language,
    minRead,
    hideRead,
    onlyCovers,
  ]);

  /* ============================================================
     Data loading
     ============================================================ */

  useEffect(() => {
    let cancelled = false;

    setLoading(true);
    setError("");
    setPending(null);

    postApi
      .getFeed(token)
      .then((response) => {
        if (!cancelled) {
          setPosts(extractPosts(response));
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err?.message || "Failed to load feed."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token, reloadKey]);

  // Background feed refresh.
  useEffect(() => {
    if (loading || error) return undefined;

    const timer = window.setInterval(async () => {
      if (document.hidden) return;

      try {
        const fresh = extractPosts(
          await postApi.getFeed(token)
        );

        const known = new Set(
          posts.map((post) => String(post.id))
        );

        const count = fresh.filter(
          (post) => !known.has(String(post.id))
        ).length;

        if (count > 0) {
          setPending({
            posts: fresh,
            count,
          });
        }
      } catch {
        // Ignore background refresh failures.
      }
    }, POLL_MS);

    return () => window.clearInterval(timer);
  }, [token, posts, loading, error]);

  // Reset pagination after filters change.
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [
    searchQuery,
    sortBy,
    range,
    filter,
    activeTag,
    language,
    minRead,
    hideRead,
    onlyCovers,
  ]);

  /* ============================================================
     Toast
     ============================================================ */

  const showToast = useCallback((message, undo) => {
    window.clearTimeout(toastTimer.current);

    setToast({
      message,
      undo,
    });

    toastTimer.current = window.setTimeout(
      () => setToast(null),
      5000
    );
  }, []);

  useEffect(() => {
    return () => {
      window.clearTimeout(toastTimer.current);
    };
  }, []);

  /* ============================================================
     Authentication
     ============================================================ */

  const needAuth = useCallback(
    () =>
      navigate("/signin", {
        state: { from: "/" },
      }),
    [navigate]
  );

  /* ============================================================
     Search
     ============================================================ */

  const clearSearch = () => navigate("/");

  /* ============================================================
     Persisted lists
     ============================================================ */

  const updateList = useCallback(
    (setter, key, change) => {
      setter((current) => {
        const next = change(current);
        writeJson(key, next);
        return next;
      });
    },
    []
  );

  // Save / unsave.
  const toggleSaved = useCallback(
    (id) => {
      const key = String(id);

      updateList(
        setSavedIds,
        KEYS.saved,
        (list) =>
          list.includes(key)
            ? list.filter((item) => item !== key)
            : [...list, key]
      );
    },
    [updateList]
  );

  // Unhide post.
  const unhidePost = useCallback(
    (id) => {
      const key = String(id);

      updateList(
        setHiddenIds,
        KEYS.hidden,
        (list) => list.filter((item) => item !== key)
      );
    },
    [updateList]
  );

  // Hide post.
  const hidePost = useCallback(
    (id) => {
      const key = String(id);

      updateList(
        setHiddenIds,
        KEYS.hidden,
        (list) => [
          ...new Set([...list, key]),
        ]
      );

      showToast(
        "Story hidden",
        () => unhidePost(key)
      );
    },
    [showToast, unhidePost, updateList]
  );

  // Unmute author.
  const unmuteAuthor = useCallback(
    (key) => {
      updateList(
        setMutedAuthors,
        KEYS.muted,
        (list) => list.filter((item) => item !== key)
      );
    },
    [updateList]
  );

  // Mute author.
  const muteAuthor = useCallback(
    (key, label) => {
      updateList(
        setMutedAuthors,
        KEYS.muted,
        (list) => [
          ...new Set([...list, key]),
        ]
      );

      showToast(
        `Hiding stories from ${label}`,
        () => unmuteAuthor(key)
      );
    },
    [showToast, unmuteAuthor, updateList]
  );

  // Unhide all.
  const unhideAll = () => {
    updateList(setHiddenIds, KEYS.hidden, () => []);
    updateList(setMutedAuthors, KEYS.muted, () => []);

    setFilter("all");

    showToast("Everything is visible again");
  };

  // Follow / unfollow tag.
  const toggleFollowTag = (tag) =>
    updateList(
      setFollowedTags,
      KEYS.tags,
      (list) =>
        list.includes(tag)
          ? list.filter((item) => item !== tag)
          : [...list, tag]
    );

  // Mark post as read.
  const markRead = useCallback(
    (id) => {
      const key = String(id);

      setStreak(bumpStreak());

      updateList(
        setReadIds,
        KEYS.read,
        (list) =>
          list.includes(key)
            ? list
            : [...list.slice(-499), key]
      );
    },
    [updateList]
  );

  // Clear reading list.
  const clearReadingList = () => {
    updateList(setSavedIds, KEYS.saved, () => []);
    showToast("Reading list cleared");
  };

  /* ============================================================
     Copy and share
     ============================================================ */

  const copyLink = useCallback(
    async (post) => {
      try {
        const url = getAbsolutePostUrl(post);

        await navigator.clipboard.writeText(url);

        showToast("Link copied");
      } catch {
        showToast("Couldn't copy this link");
      }
    },
    [showToast]
  );

  const sharePost = useCallback(
    async (post) => {
      try {
        const url = getAbsolutePostUrl(post);

        if (navigator.share) {
          await navigator.share({
            title: post.title || "anyBlog story",
            url,
          });

          return;
        }

        await navigator.clipboard.writeText(url);

        showToast("Link copied");
      } catch {
        showToast("Couldn't share this link");
      }
    },
    [showToast]
  );

  /* ============================================================
     Derived sets
     ============================================================ */

  const hiddenSet = useMemo(
    () => new Set(hiddenIds),
    [hiddenIds]
  );

  const mutedSet = useMemo(
    () => new Set(mutedAuthors),
    [mutedAuthors]
  );

  const savedSet = useMemo(
    () => new Set(savedIds),
    [savedIds]
  );

  const readSet = useMemo(
    () => new Set(readIds),
    [readIds]
  );

  const followedTagSet = useMemo(
    () => new Set(followedTags),
    [followedTags]
  );

  const isHiddenPost = useCallback(
    (post) =>
      hiddenSet.has(String(post.id)) ||
      (
        authorKey(post) !== "" &&
        mutedSet.has(authorKey(post))
      ),
    [hiddenSet, mutedSet]
  );

  const openPosts = useMemo(
    () => posts.filter((post) => !isHiddenPost(post)),
    [posts, isHiddenPost]
  );

  const hiddenCount =
    hiddenIds.length + mutedAuthors.length;

  /* ============================================================
     Sidebar data
     ============================================================ */

  const followingCount = useMemo(
    () =>
      openPosts.filter(
        (post) =>
          post.author?.relationship?.isFollowing ??
          post.author?.isFollowing
      ).length,
    [openPosts]
  );

  // Popular tags.
  const popularTags = useMemo(() => {
    const counts = new Map();

    openPosts.forEach((post) => {
      getTags(post).forEach((tag) => {
        counts.set(tag, (counts.get(tag) || 0) + 1);
      });
    });

    return [...counts.entries()]
      .sort(
        (a, b) =>
          b[1] - a[1] ||
          a[0].localeCompare(b[0])
      )
      .slice(0, 12);
  }, [openPosts]);

  // Trending posts.
  const trendingPosts = useMemo(() => {
    const now = Date.now();

    return [...openPosts]
      .sort(
        (a, b) =>
          getHotScore(b, now) -
          getHotScore(a, now)
      )
      .slice(0, 5);
  }, [openPosts]);

  // Rising posts.
  const risingPosts = useMemo(() => {
    const now = Date.now();

    return [...openPosts]
      .sort(
        (a, b) =>
          getRisingScore(b, now) -
          getRisingScore(a, now)
      )
      .slice(0, 5);
  }, [openPosts]);

  // Best posts.
  const bestPosts = useMemo(
    () =>
      [...openPosts]
        .sort(
          (a, b) =>
            getBestScore(b) -
            getBestScore(a)
        )
        .slice(0, 5),
    [openPosts]
  );

  // Active discussions.
  const discussions = useMemo(
    () =>
      [...openPosts]
        .filter(
          (post) =>
            Number(post.commentCount ?? 0) > 0
        )
        .sort(
          (a, b) =>
            Number(b.commentCount ?? 0) -
            Number(a.commentCount ?? 0)
        )
        .slice(0, 4),
    [openPosts]
  );

  // Top writers.
  const topWriters = useMemo(() => {
    const byAuthor = new Map();

    openPosts.forEach((post) => {
      const key = authorKey(post);

      if (!key) return;

      const entry = byAuthor.get(key) || {
        key,
        author: post.author,
        score: 0,
        count: 0,
      };

      entry.score += getEngagement(post);
      entry.count += 1;

      byAuthor.set(key, entry);
    });

    return [...byAuthor.values()]
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);
  }, [openPosts]);

  // Saved posts.
  const readingListPosts = useMemo(
    () =>
      posts
        .filter((post) =>
          savedSet.has(String(post.id))
        )
        .sort(
          (a, b) =>
            getTimestamp(b.createdAt) -
            getTimestamp(a.createdAt)
        ),
    [posts, savedSet]
  );

  /* ============================================================
     Personalization
     ============================================================ */

  // Personalization is MULTIPLICATIVE, not additive.
  // Previously flat "+3 per tag / +4 following" bonuses were
  // larger than typical hot scores (~0.001–5), so following a
  // tag or author would completely override hotness. Now the
  // boost is capped at ~1.89x so it can reorder within a band
  // but never promote a cold post above a genuinely hot one.
  const rankPosts = useCallback(
    (list, now) => {
      const scoreOf = (post) => {
        let score = getHotScore(post, now);

        // Followed-tag boost — relative, capped at 3 matched tags.
        let matches = 0;
        for (const tag of getTags(post)) {
          if (followedTagSet.has(tag)) {
            matches += 1;
            if (matches >= 3) break;
          }
        }
        if (matches > 0) {
          score *= 1 + 0.15 * matches;
        }

        // Followed-author boost.
        const isFollowing =
          post.author?.relationship?.isFollowing ??
          post.author?.isFollowing;
        if (isFollowing) score *= 1.3;

        return score;
      };

      return [...list].sort((a, b) => {
        const diff = scoreOf(b) - scoreOf(a);

        if (Math.abs(diff) > 1e-12) return diff;

        // Deterministic tie-break by recency.
        return (
          getTimestamp(b.createdAt) -
          getTimestamp(a.createdAt)
        );
      });
    },
    [followedTagSet]
  );

  /* ============================================================
     Filtering and sorting
     ============================================================ */

  const visiblePosts = useMemo(() => {
    const query = searchQuery.toLocaleLowerCase();
    const now = Date.now();

    const rangeMs =
      RANGES.find((item) => item.value === range)?.ms ??
      Infinity;

    const matching = posts.filter((post) => {
      const id = String(post.id);
      const hidden = isHiddenPost(post);

      if (filter === "hidden" ? !hidden : hidden) {
        return false;
      }

      if (filter === "read" && !readSet.has(id)) {
        return false;
      }

      if (
        hideRead &&
        filter !== "read" &&
        readSet.has(id)
      ) {
        return false;
      }

      if (
        filter === "saved" &&
        !savedSet.has(id)
      ) {
        return false;
      }

      if (
        filter === "following" &&
        !(
          post.author?.relationship?.isFollowing ??
          post.author?.isFollowing
        )
      ) {
        return false;
      }

      if (
        filter === "mytags" &&
        !getTags(post).some((tag) =>
          followedTagSet.has(tag)
        )
      ) {
        return false;
      }

      if (
        activeTag &&
        !getTags(post).includes(activeTag)
      ) {
        return false;
      }

      if (language) {
        const postLanguage = String(
          post.language ?? ""
        ).trim().toLowerCase();

        if (language === "other") {
          if (
            !postLanguage ||
            KNOWN_LANGUAGE_CODES.has(postLanguage)
          ) {
            return false;
          }
        } else if (postLanguage !== language) {
          return false;
        }
      }

      if (
        minRead &&
        readingTime(post.content) < minRead
      ) {
        return false;
      }

      if (
        onlyCovers &&
        !post.media?.[0]?.url
      ) {
        return false;
      }

      if (
        (sortBy === "top" || sortBy === "best") &&
        now - getTimestamp(post.createdAt) > rangeMs
      ) {
        return false;
      }

      if (!query) return true;

      const searchable = [
        post.title,
        post.content,
        post.author?.username,
        post.author?.displayName,
        ...getTags(post),
      ]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase();

      return searchable.includes(query);
    });

    // ----------------------------------------------------------
    // Sort modes — each uses an explicit epsilon tie-break so
    // that `a - b || c - d` bugs (falsy zero, negative zero)
    // can no longer corrupt ordering.
    // ----------------------------------------------------------

    if (sortBy === "new") {
      return [...matching].sort((a, b) => {
        const diff =
          getTimestamp(b.createdAt) -
          getTimestamp(a.createdAt);
        return diff !== 0
          ? diff
          : getEngagement(b) - getEngagement(a);
      });
    }

    if (sortBy === "top") {
      return [...matching].sort((a, b) => {
        const diff =
          getEngagement(b) - getEngagement(a);
        return diff !== 0
          ? diff
          : getTimestamp(b.createdAt) -
            getTimestamp(a.createdAt);
      });
    }

    if (sortBy === "rising") {
      return [...matching].sort((a, b) => {
        const diff =
          getRisingScore(b, now) -
          getRisingScore(a, now);
        return Math.abs(diff) > 1e-12
          ? diff
          : getTimestamp(b.createdAt) -
            getTimestamp(a.createdAt);
      });
    }

    if (sortBy === "best") {
      return [...matching].sort((a, b) => {
        const diff =
          getBestScore(b, now) -
          getBestScore(a, now);
        return Math.abs(diff) > 1e-12
          ? diff
          : getTimestamp(b.createdAt) -
            getTimestamp(a.createdAt);
      });
    }

    return rankPosts(matching, now);
  }, [
    posts,
    searchQuery,
    sortBy,
    range,
    filter,
    activeTag,
    language,
    minRead,
    hideRead,
    onlyCovers,
    isHiddenPost,
    savedSet,
    followedTagSet,
    readSet,
    rankPosts,
  ]);

  /* ============================================================
     Pagination
     ============================================================ */

  const shownPosts = visiblePosts.slice(0, visibleCount);

  const hasMore =
    visibleCount < visiblePosts.length;

  const featuredId =
    sortBy === "hot" &&
    filter === "all" &&
    !searchQuery &&
    !activeTag &&
    view === "card"
      ? String(
          shownPosts.find(
            (post) => post.media?.[0]?.url
          )?.id ?? ""
        )
      : "";

  const markAllRead = () => {
    updateList(
      setReadIds,
      KEYS.read,
      (list) => {
        const merged = new Set(list);

        shownPosts.forEach((post) => {
          merged.add(String(post.id));
        });

        return [...merged];
      }
    );

    showToast("All visible stories marked as read");
  };

  // Surprise me uses the public slug URL.
  const surpriseMe = () => {
    const pool = openPosts;

    if (!pool.length) return;

    const pick =
      pool[Math.floor(Math.random() * pool.length)];

    const url = getPublicPostUrl(pick);

    if (!url) {
      showToast("This story does not have a valid URL yet.");
      return;
    }

    markRead(pick.id);
    navigate(url);
  };

  /* ============================================================
     Infinite scroll
     ============================================================ */

  useEffect(() => {
    const node = sentinelRef.current;

    if (
      !node ||
      !hasMore ||
      typeof IntersectionObserver === "undefined"
    ) {
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount(
            (count) => count + PAGE_SIZE
          );
        }
      },
      { rootMargin: "400px" }
    );

    observer.observe(node);

    return () => observer.disconnect();
  }, [hasMore, shownPosts.length]);

  /* ============================================================
     Back to top
     ============================================================ */

  useEffect(() => {
    const onScroll = () => {
      setShowTop(window.scrollY > 700);
    };

    onScroll();

    window.addEventListener(
      "scroll",
      onScroll,
      { passive: true }
    );

    return () => {
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  /* ============================================================
     Keyboard shortcuts
     ============================================================ */

  useEffect(() => {
    const onKey = (event) => {
      if (
        event.metaKey ||
        event.ctrlKey ||
        event.altKey
      ) {
        return;
      }

      // Escape closes dialogs.
      if (event.key === "Escape") {
        setShowSavedDrawer(false);
        setShowShortcuts(false);
        return;
      }

      // Do not trigger shortcuts behind an open dialog.
      if (showSavedDrawer || showShortcuts) return;

      // Ignore shortcuts while typing.
      if (isTyping(event.target)) return;

      // Open shortcut dialog.
      if (event.key === "?") {
        setShowShortcuts((value) => !value);
        return;
      }

      const ids = shownPosts.map(
        (post) => String(post.id)
      );

      if (!ids.length) return;

      const index = ids.indexOf(String(activeId));

      if (
        event.key === "j" ||
        event.key === "k"
      ) {
        const nextIndex =
          event.key === "j"
            ? Math.min(ids.length - 1, index + 1)
            : Math.max(
                0,
                index <= 0 ? 0 : index - 1
              );

        const nextId = ids[nextIndex];

        setActiveId(nextId);

        document
          .getElementById(`post-${nextId}`)
          ?.scrollIntoView({
            block: "center",
            behavior: "smooth",
          });
      } else if (
        index >= 0 &&
        event.key === "o"
      ) {
        // Open the selected post using its slug.
        const selectedPost = shownPosts[index];
        const url = getPublicPostUrl(selectedPost);

        if (!url) return;

        markRead(selectedPost.id);
        navigate(url);
      } else if (
        index >= 0 &&
        event.key === "s"
      ) {
        toggleSaved(ids[index]);
      } else if (
        index >= 0 &&
        event.key === "h"
      ) {
        if (filter === "hidden") {
          unhidePost(ids[index]);
        } else {
          hidePost(ids[index]);
        }
      } else if (event.key === "r") {
        setReloadKey((value) => value + 1);
      } else if (event.key === "n") {
        setSortBy("new");
      } else if (event.key === "t") {
        setSortBy("top");
      }
    };

    window.addEventListener("keydown", onKey);

    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, [
    shownPosts,
    activeId,
    filter,
    navigate,
    toggleSaved,
    hidePost,
    unhidePost,
    markRead,
    showSavedDrawer,
    showShortcuts,
  ]);

  /* ============================================================
     Labels
     ============================================================ */

  const filters = [
    { value: "all", label: "All" },

    ...(account
      ? [{ value: "following", label: "Following" }]
      : []),

    ...(followedTags.length
      ? [{ value: "mytags", label: "My tags" }]
      : []),

    {
      value: "saved",
      label: `Reading list${
        savedIds.length ? ` (${savedIds.length})` : ""
      }`,
    },

    ...(readIds.length
      ? [
          {
            value: "read",
            label: `Marked read (${readIds.length})`,
          },
        ]
      : []),

    ...(hiddenCount
      ? [
          {
            value: "hidden",
            label: `Hidden (${hiddenCount})`,
          },
        ]
      : []),
  ];

  const emptyMessage =
    {
      saved:
        "Your reading list is empty. Save stories to read them later.",

      following:
        "No stories from people you follow yet.",

      mytags:
        "No stories with the tags you follow yet.",

      hidden:
        "Nothing is hidden.",

      read:
        "No marked-read stories yet. Read a story and it'll appear here.",
    }[filter] ||
    "No stories match your filters. Try another keyword or tag.";

  const resetAdvanced = () => {
    setLanguage("");
    setMinRead(0);
    setHideRead(false);
    setOnlyCovers(false);
  };

  /* ============================================================
     Render
     ============================================================ */

  return (
    <>
      {/* Header search is used globally. */}
      <Header />

      <div className="feed-layout">

        {/* ======================================================
            LEFT SIDEBAR
        ====================================================== */}

        <aside className="feed-sidebar">

          {!account && (
            <div className="side-cta">
              <h3>Welcome to anyBlog</h3>

              <p className="muted">
                Join a community of writers and readers.
              </p>

              <Link
                to="/signup"
                className="btn btn-primary block"
              >
                Create account
              </Link>

              <Link
                to="/signin"
                className="btn btn-ghost block"
                style={{ marginTop: 8 }}
              >
                Sign in
              </Link>
            </div>
          )}

          {streak.count > 0 && (
            <div className="streak-card">
              <div className="streak-icon">
                <Flame />
              </div>

              <div>
                <div className="streak-count">
                  {streak.count} day
                  {streak.count === 1 ? "" : "s"} streak
                </div>

                <div className="muted">
                  Best: {streak.best || streak.count} days
                </div>
              </div>
            </div>
          )}

          <nav
            className="side-nav"
            aria-label="Main navigation"
          >
            {NAV_ITEMS.map(
              ({ to, label, Icon, active }) => (
                <Link
                  key={to}
                  to={to}
                  className={`side-nav-item ${
                    active ? "active" : ""
                  }`}
                  aria-label={label}
                  title={label}
                >
                  <Icon />
                  <span>{label}</span>
                </Link>
              )
            )}
          </nav>

          {/* Your feeds */}
          <div className="side-feeds">
            <h3>Your feeds</h3>

            <button
              type="button"
              className={`side-feed-btn ${
                filter === "saved" ? "active" : ""
              }`}
              onClick={() =>
                setFilter(
                  filter === "saved" ? "all" : "saved"
                )
              }
            >
              <Bookmark />
              Reading list
              <em>{savedIds.length}</em>
            </button>

            {account && (
              <button
                type="button"
                className={`side-feed-btn ${
                  filter === "following" ? "active" : ""
                }`}
                onClick={() =>
                  setFilter(
                    filter === "following"
                      ? "all"
                      : "following"
                  )
                }
              >
                <Users />
                Following
                <em>{followingCount}</em>
              </button>
            )}

            {followedTags.length > 0 && (
              <button
                type="button"
                className={`side-feed-btn ${
                  filter === "mytags" ? "active" : ""
                }`}
                onClick={() =>
                  setFilter(
                    filter === "mytags" ? "all" : "mytags"
                  )
                }
              >
                <Hash />
                My tags
                <em>{followedTags.length}</em>
              </button>
            )}

            {readIds.length > 0 && (
              <button
                type="button"
                className={`side-feed-btn ${
                  filter === "read" ? "active" : ""
                }`}
                onClick={() =>
                  setFilter(
                    filter === "read" ? "all" : "read"
                  )
                }
              >
                <CheckCheck />
                Marked read
                <em>{readIds.length}</em>
              </button>
            )}

            {hiddenCount > 0 && (
              <button
                type="button"
                className={`side-feed-btn ${
                  filter === "hidden" ? "active" : ""
                }`}
                onClick={() =>
                  setFilter(
                    filter === "hidden" ? "all" : "hidden"
                  )
                }
              >
                <EyeOff />
                Hidden
                <em>{hiddenCount}</em>
              </button>
            )}
          </div>

          {/* My tags */}
          {followedTags.length > 0 && (
            <div className="side-tags">
              <h3>My tags</h3>

              {followedTags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  className={`side-tag ${
                    activeTag === tag ? "active" : ""
                  }`}
                  onClick={() =>
                    setActiveTag(
                      activeTag === tag ? "" : tag
                    )
                  }
                >
                  #{tag}
                </button>
              ))}
            </div>
          )}

          {/* Popular tags */}
          {popularTags.length > 0 && (
            <div className="side-tags">
              <h3>Popular tags</h3>

              {popularTags.slice(0, 10).map(
                ([tag, count]) => (
                  <button
                    key={tag}
                    type="button"
                    className={`side-tag ${
                      activeTag === tag ? "active" : ""
                    }`}
                    onClick={() =>
                      setActiveTag(
                        activeTag === tag ? "" : tag
                      )
                    }
                  >
                    #{tag}
                    <em>{count}</em>
                  </button>
                )
              )}
            </div>
          )}

        </aside>

        {/* ======================================================
            CENTER FEED
        ====================================================== */}

        <main className="feed-main">

          {/* Page heading */}
          <div className="page-head">
            <div className="page-head-row">
              <div>
                <h1>
                  {searchQuery
                    ? "Search stories"
                    : "Latest stories"}
                </h1>
              </div>
            </div>
          </div>

          {/* Toolbar */}
          <div className="feed-toolbar">

            <div
              className="feed-sort"
              role="group"
              aria-label="Sort stories"
            >
              {SORT_TABS.map(
                ({ value, label, Icon }) => (
                  <button
                    key={value}
                    type="button"
                    className={`feed-tab ${
                      sortBy === value ? "active" : ""
                    }`}
                    onClick={() => setSortBy(value)}
                    aria-pressed={sortBy === value}
                  >
                    <Icon />
                    {label}
                  </button>
                )
              )}
            </div>

            <div className="feed-tools">

              <button
                type="button"
                className="icon-btn"
                onClick={() =>
                  setReloadKey((value) => value + 1)
                }
                aria-label="Refresh feed"
                title="Refresh feed"
                disabled={loading}
              >
                <RefreshCw
                  className={loading ? "spin" : ""}
                />
              </button>

              <div
                className="view-toggle"
                role="group"
                aria-label="Layout"
              >
                <button
                  type="button"
                  className={`icon-btn ${
                    view === "card" ? "active" : ""
                  }`}
                  onClick={() => setView("card")}
                  aria-label="Card view"
                  aria-pressed={view === "card"}
                  title="Card view"
                >
                  <LayoutGrid />
                </button>

                <button
                  type="button"
                  className={`icon-btn ${
                    view === "compact" ? "active" : ""
                  }`}
                  onClick={() => setView("compact")}
                  aria-label="Compact view"
                  aria-pressed={view === "compact"}
                  title="Compact view"
                >
                  <List />
                </button>
              </div>

              <button
                type="button"
                className="icon-btn"
                onClick={surpriseMe}
                aria-label="Surprise me"
                title="Surprise me"
              >
                <Dices />
              </button>

              <button
                type="button"
                className={`icon-btn ${
                  showAdvanced ? "active" : ""
                }`}
                onClick={() =>
                  setShowAdvanced((value) => !value)
                }
                aria-label="Advanced filters"
                aria-pressed={showAdvanced}
                title="Advanced filters"
              >
                <SlidersHorizontal />
              </button>

              <button
                type="button"
                className="icon-btn"
                onClick={() => setShowShortcuts(true)}
                aria-label="Keyboard shortcuts"
                title="Keyboard shortcuts (?)"
              >
                <HelpCircle />
              </button>

            </div>
          </div>

          {/* Advanced filters */}
          {showAdvanced && (
            <div className="feed-advanced">

              <label>
                <span>Language</span>

                <select
                  value={language}
                  onChange={(event) =>
                    setLanguage(event.target.value)
                  }
                >
                  {LANGUAGES.map((option) => (
                    <option
                      key={option.value}
                      value={option.value}
                    >
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                <span>Min read</span>

                <select
                  value={minRead}
                  onChange={(event) =>
                    setMinRead(Number(event.target.value))
                  }
                >
                  {MIN_READ_OPTIONS.map((option) => (
                    <option
                      key={option.value}
                      value={option.value}
                    >
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="toggle-row">
                <input
                  type="checkbox"
                  checked={hideRead}
                  onChange={(event) =>
                    setHideRead(event.target.checked)
                  }
                />

                <span>Hide read stories</span>
              </label>

              <label className="toggle-row">
                <input
                  type="checkbox"
                  checked={onlyCovers}
                  onChange={(event) =>
                    setOnlyCovers(event.target.checked)
                  }
                />

                <span>Only with covers</span>
              </label>

              <button
                type="button"
                className="link-btn"
                onClick={resetAdvanced}
              >
                Reset filters
              </button>

            </div>
          )}

          {/* New stories banner */}
          {pending && (
            <button
              type="button"
              className="new-banner"
              onClick={() => {
                setPosts(pending.posts);
                setPending(null);
              }}
            >
              <RefreshCw />

              {pending.count} new{" "}
              {pending.count === 1 ? "story" : "stories"} · Show
            </button>
          )}

          {/* Filters */}
          <div className="feed-filters">

            <div
              className="chip-row"
              role="group"
              aria-label="Filter stories"
            >
              {filters.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  className={`chip ${
                    filter === item.value ? "active" : ""
                  }`}
                  onClick={() => setFilter(item.value)}
                  aria-pressed={filter === item.value}
                >
                  {item.value === "following" && <Users />}
                  {item.value === "hidden" && <EyeOff />}
                  {item.label}
                </button>
              ))}
            </div>

            <div className="feed-filter-actions">

              {shownPosts.length > 0 &&
                filter !== "read" && (
                  <button
                    type="button"
                    className="link-btn"
                    onClick={markAllRead}
                  >
                    Mark shown as read
                  </button>
                )}

              {(sortBy === "top" ||
                sortBy === "best") && (
                  <select
                    className="range-select"
                    value={range}
                    onChange={(event) =>
                      setRange(event.target.value)
                    }
                    aria-label="Time range"
                  >
                    {RANGES.map((item) => (
                      <option
                        key={item.value}
                        value={item.value}
                      >
                        {item.label}
                      </option>
                    ))}
                  </select>
                )}

            </div>
          </div>

          {/* Tag chips */}
          {popularTags.length > 0 &&
            filter !== "hidden" && (
              <div
                className="chip-row tag-chips"
                role="group"
                aria-label="Filter by tag"
              >
                {popularTags.map(([tag]) => (
                  <button
                    key={tag}
                    type="button"
                    className={`chip ${
                      activeTag === tag ? "active" : ""
                    }`}
                    onClick={() =>
                      setActiveTag(
                        activeTag === tag ? "" : tag
                      )
                    }
                    aria-pressed={activeTag === tag}
                  >
                    #{tag}
                  </button>
                ))}
              </div>
            )}

          {/* Search banner */}
          {(searchQuery || activeTag) && (
            <div className="search-banner">

              <span>
                {searchQuery && (
                  <>
                    Results for{" "}
                    <strong>“{searchQuery}”</strong>
                  </>
                )}

                {searchQuery && activeTag && " in "}

                {activeTag && (
                  <strong>#{activeTag}</strong>
                )}

                <span className="muted">
                  {" "}· {visiblePosts.length} found in the loaded feed
                </span>
              </span>

              <span className="banner-actions">

                {activeTag && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() =>
                      toggleFollowTag(activeTag)
                    }
                    aria-pressed={followedTagSet.has(activeTag)}
                  >
                    {followedTagSet.has(activeTag)
                      ? "Following tag"
                      : "Follow tag"}
                  </button>
                )}

                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    setActiveTag("");

                    if (searchQuery) {
                      clearSearch();
                    }
                  }}
                >
                  <X size={14} />
                  Clear
                </button>

              </span>
            </div>
          )}

          {/* Hidden posts panel */}
          {filter === "hidden" && (
            <div className="hidden-panel">

              <div className="hidden-panel-head">
                <p>
                  <strong>Hidden stories.</strong>{" "}
                  <span className="muted">
                    Unhide a story below, or unmute a writer to see them again.
                  </span>
                </p>

                {hiddenCount > 0 && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={unhideAll}
                  >
                    <Eye size={14} />
                    Unhide everything
                  </button>
                )}
              </div>

              {mutedAuthors.length > 0 && (
                <div
                  className="muted-authors"
                  aria-label="Muted writers"
                >
                  {mutedAuthors.map((key) => (
                    <span
                      key={key}
                      className="muted-author"
                    >
                      {key}

                      <button
                        type="button"
                        onClick={() => unmuteAuthor(key)}
                      >
                        Unmute
                      </button>
                    </span>
                  ))}
                </div>
              )}

            </div>
          )}

          {/* Loading */}
          {loading && posts.length === 0 && (
            <div className="feed-list">
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </div>
          )}

          {/* Error */}
          {!loading && error && (
            <div className="alert alert-error">
              {error}{" "}

              <button
                type="button"
                className="link-btn"
                onClick={() =>
                  setReloadKey((value) => value + 1)
                }
              >
                Try again
              </button>
            </div>
          )}

          {/* Empty feed */}
          {!loading &&
            !error &&
            posts.length === 0 && (
              <p className="muted">
                No posts yet. Be the first to write one!
              </p>
            )}

          {/* Empty results */}
          {!loading &&
            !error &&
            posts.length > 0 &&
            visiblePosts.length === 0 && (
              <div className="empty-state">
                <p className="muted">
                  {emptyMessage}
                </p>

                {filter !== "hidden" &&
                  hiddenCount > 0 && (
                    <button
                      type="button"
                      className="link-btn"
                      onClick={() => setFilter("hidden")}
                    >
                      Review {hiddenCount} hidden
                    </button>
                  )}
              </div>
            )}

          {/* ====================================================
              POST LIST
          ==================================================== */}

          <div
            className={`feed-list ${
              view === "compact" ? "compact" : ""
            }`}
          >

            {shownPosts.map((post) => {
              const id = String(post.id);

              const key = authorKey(post);

              const tags = getTags(post).slice(0, 4);

              const isNew =
                Date.now() -
                  getTimestamp(post.createdAt) <
                86_400_000;

              const isSaved = savedSet.has(id);
              const isHidden = hiddenSet.has(id);

              const isMuted =
                key !== "" &&
                mutedSet.has(key);

              const featured = featuredId === id;

              const cover = post.media?.[0]?.url;

              const commentCount = Number(
                post.commentCount ?? 0
              );

              const award = getAwardTier(post);

              // Validate slug URL.
              const postUrl = getPublicPostUrl(post);

              return (
                <article
                  key={id}
                  id={`post-${id}`}
                  className={`feed-card ${
                    activeId === id ? "kbd-active" : ""
                  } ${
                    readSet.has(id) ? "is-read" : ""
                  } ${
                    isHidden || isMuted ? "is-hidden" : ""
                  } ${
                    featured ? "featured" : ""
                  }`}
                  onClick={() => setActiveId(id)}
                >

                  {/* Featured cover */}
                  {featured && cover && (
                    <Link
                      to={postUrl || "/"}
                      className="featured-cover"
                      tabIndex={-1}
                      onClick={() => markRead(id)}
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

                        {/* Author information */}
                        <div className="feed-card-meta">

                          <img
                            src={getAvatarUrl(post.author)}
                            alt=""
                            className="feed-avatar"
                            loading="lazy"
                          />

                          <span className="feed-author">
                            {authorName(post)}
                          </span>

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
                              initialFollowersCount={
                                post.author?.stats?.followersCount ??
                                post.author?.followersCount
                              }
                              className="feed-follow-btn"
                            />
                          )}

                          <span className="feed-sep">
                            •
                          </span>

                          <span
                            className="feed-date"
                            title={new Date(
                              getTimestamp(post.createdAt)
                            ).toLocaleString()}
                          >
                            {formatDate(post.createdAt)}
                          </span>

                          {isNew && (
                            <span className="badge badge-new">
                              New
                            </span>
                          )}

                          {(isHidden || isMuted) && (
                            <span className="hidden-label">
                              <EyeOff size={13} />
                              {isMuted
                                ? "Writer muted"
                                : "Hidden"}
                            </span>
                          )}

                        </div>

                        {/* Post title: SLUG URL */}
                        <h2 className="feed-card-title">
                          <Link
                            to={postUrl || "/"}
                            onClick={() => markRead(id)}
                          >
                            <Highlight
                              text={
                                post.title ||
                                "Untitled story"
                              }
                              query={searchQuery}
                            />

                            {award && (
                              <span
                                className={`award award-${award}`}
                                title={`${award} tier`}
                              >
                                <Award size={14} />
                              </span>
                            )}
                          </Link>
                        </h2>

                        {/* Post tags */}
                        {tags.length > 0 && (
                          <div className="feed-tags">
                            {tags.map((tag) => (
                              <button
                                key={tag}
                                type="button"
                                className="feed-tag"
                                onClick={() =>
                                  setActiveTag(tag)
                                }
                              >
                                #{tag}
                              </button>
                            ))}
                          </div>
                        )}

                        {/* Thumbnail: SLUG URL */}
                        {!featured && cover && (
                          <Link
                            to={postUrl || "/"}
                            className="feed-thumb-link"
                            tabIndex={-1}
                            onClick={() => markRead(id)}
                          >
                            <img
                              src={cover}
                              alt={
                                post.title || "Story cover"
                              }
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

                      {/* Post actions */}
                      <div className="feed-actions">

                        <ReactButton
                          post={post}
                          account={account}
                          token={token}
                          onNeedAuth={needAuth}
                        />

                        {/* Comments: SLUG URL */}
                        <Link
                          to={
                            postUrl
                              ? `${postUrl}#comments`
                              : "/"
                          }
                          className="action-btn"
                        >
                          <MessageCircleMore />

                          {commentCount > 0
                            ? commentCount
                            : "Add comment"}
                        </Link>

                        {/* Share */}
                        <button
                          type="button"
                          className="action-btn"
                          onClick={() => sharePost(post)}
                          aria-label="Share story"
                          title="Share"
                        >
                          <Share2 />
                        </button>

                        <span className="read-time">
                          {readingTime(post.content)} min read
                        </span>

                        {/* Unhide */}
                        {isHidden && (
                          <button
                            type="button"
                            className="action-btn action-unhide"
                            onClick={() => unhidePost(id)}
                            title="Show this story in your feed again (h)"
                          >
                            <Eye />
                            Unhide
                          </button>
                        )}

                        {/* Unmute */}
                        {isMuted && (
                          <button
                            type="button"
                            className="action-btn action-unhide"
                            onClick={() => unmuteAuthor(key)}
                            title={`Show stories from ${authorName(post)} again`}
                          >
                            <Eye />
                            Unmute {authorName(post)}
                          </button>
                        )}

                        {/* Hide */}
                        {!isHidden && !isMuted && (
                          <button
                            type="button"
                            className="action-btn action-hide"
                            onClick={() => hidePost(id)}
                            aria-label="Hide story"
                            title="Hide story (h)"
                          >
                            <EyeOff />
                          </button>
                        )}

                        {/* More menu */}
                        <MoreMenu
                          post={post}
                          canMute={
                            key !== "" && !isMuted
                          }
                          onCopy={() => copyLink(post)}
                          onMute={() =>
                            muteAuthor(key, authorName(post))
                          }
                        />

                        {/* Save */}
                        <button
                          type="button"
                          className={`action-btn action-save ${
                            isSaved ? "liked" : ""
                          }`}
                          onClick={() => toggleSaved(id)}
                          aria-pressed={isSaved}
                          aria-label={
                            isSaved
                              ? "Remove from reading list"
                              : "Add to reading list"
                          }
                          title="Reading list (s)"
                        >
                          {isSaved
                            ? <BookmarkCheck />
                            : <Bookmark />}
                        </button>

                      </div>
                    </div>
                  </div>
                </article>
              );
            })}

          </div>

          {/* Load more */}
          {hasMore && (
            <div
              ref={sentinelRef}
              className="load-more"
            >
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() =>
                  setVisibleCount(
                    (count) => count + PAGE_SIZE
                  )
                }
              >
                Load more stories
              </button>
            </div>
          )}

          {!hasMore &&
            shownPosts.length > PAGE_SIZE && (
              <p className="muted end-note">
                You're all caught up.
              </p>
            )}

        </main>

        {/* ======================================================
            RIGHT SIDEBAR
        ====================================================== */}

        <aside
          className="feed-rail"
          aria-label="Discover"
        >

          {/* Trending */}
          {trendingPosts.length > 0 && (
            <RailCard
              title="Trending now"
              action={
                <Link
                  to="/trending"
                  className="rail-card-more"
                >
                  See all
                  <ChevronRight size={12} />
                </Link>
              }
            >
              <ol className="rail-list">
                {trendingPosts.map((post, index) => {
                  const url = getPublicPostUrl(post);

                  return (
                    <li key={post.id}>
                      <Link to={url || "/"}>
                        {post.title || "Untitled story"}
                      </Link>

                      <span className="muted">
                        #{index + 1} ·{" "}
                        {authorName(post)} ·{" "}
                        {post.commentCount ?? 0} comments
                      </span>
                    </li>
                  );
                })}
              </ol>
            </RailCard>
          )}

          {/* Rising */}
          {risingPosts.length > 0 && (
            <RailCard
              title="Rising fast"
              action={
                <Link
                  to="/rising"
                  className="rail-card-more"
                >
                  See all
                  <ChevronRight size={12} />
                </Link>
              }
            >
              <ol className="rail-list">
                {risingPosts.map((post, index) => {
                  const url = getPublicPostUrl(post);

                  return (
                    <li key={post.id}>
                      <Link to={url || "/"}>
                        {post.title || "Untitled story"}
                      </Link>

                      <span className="muted">
                        #{index + 1} ·{" "}
                        {post.voteCount ?? 0} votes ·{" "}
                        {post.commentCount ?? 0} comments
                      </span>
                    </li>
                  );
                })}
              </ol>
            </RailCard>
          )}

          {/* Best */}
          {bestPosts.length > 0 && (
            <RailCard
              title="Best of the week"
              action={
                <Link
                  to="/top"
                  className="rail-card-more"
                >
                  See all
                  <ChevronRight size={12} />
                </Link>
              }
            >
              <ol className="rail-list">
                {bestPosts.map((post, index) => {
                  const url = getPublicPostUrl(post);

                  return (
                    <li key={post.id}>
                      <Link to={url || "/"}>
                        {post.title || "Untitled story"}
                      </Link>

                      <span className="muted">
                        #{index + 1} ·{" "}
                        {Math.round(getEngagement(post))} pts ·{" "}
                        {authorName(post)}
                      </span>
                    </li>
                  );
                })}
              </ol>
            </RailCard>
          )}

          {/* Active discussions */}
          {discussions.length > 0 && (
            <RailCard title="Active discussions">
              <ol className="rail-list">
                {discussions.map((post) => {
                  const url = getPublicPostUrl(post);

                  return (
                    <li key={post.id}>
                      <Link
                        to={
                          url
                            ? `${url}#comments`
                            : "/"
                        }
                      >
                        {post.title || "Untitled story"}
                      </Link>

                      <span className="muted">
                        {post.commentCount} comments
                      </span>
                    </li>
                  );
                })}
              </ol>
            </RailCard>
          )}

          {/* Top writers */}
          {topWriters.length > 0 && (
            <RailCard title="Top writers">
              <ul className="rail-writers">
                {topWriters.map(
                  ({ key, author, count }) => (
                    <li key={key}>
                      <img
                        src={getAvatarUrl(author)}
                        alt=""
                        className="feed-avatar"
                      />

                      <div>
                        <Link
                          to={`/users/${encodeURIComponent(
                            author?.username || key
                          )}`}
                          className="feed-author"
                        >
                          {author?.displayName ||
                            author?.username ||
                            key}
                        </Link>

                        <span className="muted">
                          {count}{" "}
                          {count === 1 ? "story" : "stories"}
                        </span>
                      </div>
                    </li>
                  )
                )}
              </ul>
            </RailCard>
          )}

          {/* Reading list */}
          <RailCard title="Reading list">
            <div className="rail-reading-list">
              <p className="muted">
                {savedIds.length === 0
                  ? "Nothing saved yet."
                  : `${savedIds.length} saved ${
                      savedIds.length === 1
                        ? "story"
                        : "stories"
                    }`}
              </p>

              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setShowSavedDrawer(true)}
              >
                Open reading list
              </button>
            </div>
          </RailCard>

          {/* Keyboard shortcuts */}
          <div className="rail-card">
            <h3>Keyboard shortcuts</h3>

            <dl className="kbd-list">
              <dt><kbd>/</kbd></dt>
              <dd>Search</dd>

              <dt><kbd>j</kbd> / <kbd>k</kbd></dt>
              <dd>Next / previous story</dd>

              <dt><kbd>o</kbd></dt>
              <dd>Open story</dd>

              <dt><kbd>s</kbd></dt>
              <dd>Add to reading list</dd>

              <dt><kbd>h</kbd></dt>
              <dd>Hide / unhide story</dd>

              <dt><kbd>r</kbd></dt>
              <dd>Refresh feed</dd>

              <dt><kbd>?</kbd></dt>
              <dd>Show all shortcuts</dd>
            </dl>
          </div>

        </aside>
      </div>

      {/* ========================================================
          FLOATING UI
      ======================================================== */}

      {/* Toast */}
      {toast && (
        <div className="toast" role="status">
          <span>{toast.message}</span>

          {toast.undo && (
            <button
              type="button"
              className="link-btn"
              onClick={() => {
                toast.undo();
                setToast(null);
              }}
            >
              Undo
            </button>
          )}
        </div>
      )}

      {/* Back to top */}
      {showTop && (
        <button
          type="button"
          className="to-top"
          onClick={() =>
            window.scrollTo({
              top: 0,
              behavior: "smooth",
            })
          }
          aria-label="Back to top"
        >
          <ArrowUp />
        </button>
      )}

      {/* Reading list drawer */}
      <SavedDrawer
        open={showSavedDrawer}
        posts={readingListPosts}
        onClose={() => setShowSavedDrawer(false)}
        onRemove={toggleSaved}
        onClear={clearReadingList}
      />

      {/* Shortcuts dialog */}
      <ShortcutsDialog
        open={showShortcuts}
        onClose={() => setShowShortcuts(false)}
      />
    </>
  );
}