import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Bell,
  CheckCheck,
  Heart,
  MessageCircle,
  Reply,
  UserPlus,
  X,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";
import "./Notifications.css";

/* ============================================================
   Config
   ============================================================ */

const API_BASE = `${import.meta.env.VITE_API_URL || ""}/anyblog/notifications`;
const PAGE_SIZE = 15;
const POLL_MS = 30000;

const TYPE_ICON = {
  reaction: Heart,
  comment: MessageCircle,
  reply: Reply,
  follow: UserPlus,
};

/* ============================================================
   Helpers
   ============================================================ */

// Matches the app's response shape: { success, message, data }.
async function request(path, token, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    credentials: "include",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });

  const body = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(body?.message || "Something went wrong.");
  }

  return body?.data;
}

const getAvatarUrl = (user) =>
  user?.avatarUrl ||
  `https://ui-avatars.com/api/?name=${encodeURIComponent(
    user?.displayName || user?.username || "user"
  )}&background=af6a51&color=fff`;

const getActorName = (actor) =>
  actor?.displayName || actor?.username || "Someone";

function timeAgo(value) {
  const seconds = Math.max(
    0,
    Math.floor((Date.now() - new Date(value).getTime()) / 1000)
  );

  if (seconds < 60) return "now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d`;

  return new Date(value).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

// Follow notifications open the follower's profile; the rest open the post.
function getHref(item) {
  if (item.type === "follow") {
    return item.actor?.username
      ? `/user/${encodeURIComponent(item.actor.username)}`
      : "/";
  }

  const username = item.post?.author?.username;
  const slug = item.post?.slug;
  return username && slug
    ? `/${encodeURIComponent(username)}/${encodeURIComponent(slug)}`
    : "/";
}

function NotificationText({ item }) {
  const name = <strong>{getActorName(item.actor)}</strong>;
  const title = item.post?.title ? (
    <span className="notif-quote">{item.post.title}</span>
  ) : (
    "your post"
  );

  switch (item.type) {
    case "reaction":
      return <>{name} liked {title}</>;
    case "comment":
      return <>{name} commented on {title}</>;
    case "reply":
      return <>{name} replied to your comment on {title}</>;
    case "follow":
      return <>{name} started following you</>;
    default:
      return <>{name} sent you a notification</>;
  }
}

/* ============================================================
   Component
   ============================================================ */

export default function NotificationBell() {
  const { token } = useAuth();

  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");

  const rootRef = useRef(null);

  /* ---------- Unread badge (poll while the tab is visible) ---------- */

  const loadUnread = useCallback(async () => {
    try {
      const data = await request("/unread-count", token);
      setUnread(data.unreadCount);
    } catch {
      // The badge is non-critical; keep the last known count.
    }
  }, [token]);

  useEffect(() => {
    if (!token) return undefined;

    loadUnread();

    const timer = setInterval(() => {
      if (!document.hidden) loadUnread();
    }, POLL_MS);

    const onVisible = () => {
      if (!document.hidden) loadUnread();
    };

    document.addEventListener("visibilitychange", onVisible);

    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [token, loadUnread]);

  /* ---------- List ---------- */

  const loadFirstPage = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const data = await request(`?limit=${PAGE_SIZE}`, token);
      setItems(data.items);
      setNextCursor(data.nextCursor);
    } catch (err) {
      setError(err.message || "Couldn't load notifications.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  const loadMore = async () => {
    if (!nextCursor || loadingMore) return;

    setLoadingMore(true);
    setError("");

    try {
      const data = await request(
        `?limit=${PAGE_SIZE}&before=${encodeURIComponent(nextCursor)}`,
        token
      );
      setItems((current) => [...current, ...data.items]);
      setNextCursor(data.nextCursor);
    } catch (err) {
      setError(err.message || "Couldn't load more notifications.");
    } finally {
      setLoadingMore(false);
    }
  };

  const toggleOpen = () => {
    if (!open) {
      loadFirstPage();
      loadUnread();
    }
    setOpen((value) => !value);
  };

  /* ---------- Close on outside click / Escape ---------- */

  useEffect(() => {
    if (!open) return undefined;

    const onPointerDown = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) {
        setOpen(false);
      }
    };

    const onKeyDown = (event) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  /* ---------- Actions (optimistic, resync on failure) ---------- */

  const markRead = async (item) => {
    setOpen(false);
    if (item.read) return;

    setItems((current) =>
      current.map((entry) =>
        entry.id === item.id ? { ...entry, read: true } : entry
      )
    );
    setUnread((count) => Math.max(0, count - 1));

    try {
      await request(`/${item.id}/read`, token, { method: "PATCH" });
    } catch {
      loadUnread();
    }
  };

  const markAllRead = async () => {
    if (unread === 0) return;

    setItems((current) => current.map((entry) => ({ ...entry, read: true })));
    setUnread(0);

    try {
      await request("/read-all", token, { method: "PATCH" });
    } catch {
      loadUnread();
      loadFirstPage();
    }
  };

  const remove = async (item) => {
    setItems((current) => current.filter((entry) => entry.id !== item.id));
    if (!item.read) setUnread((count) => Math.max(0, count - 1));

    try {
      await request(`/${item.id}`, token, { method: "DELETE" });
    } catch {
      loadUnread();
      loadFirstPage();
    }
  };

  /* ---------- Render ---------- */

  const badge = unread > 99 ? "99+" : String(unread);

  return (
    <div className="notif" ref={rootRef}>
      <button
        type="button"
        className="topbar-icon-btn notif-trigger"
        onClick={toggleOpen}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={
          unread > 0 ? `Notifications, ${unread} unread` : "Notifications"
        }
        title="Notifications"
      >
        <Bell />
        {unread > 0 && (
          <span className="notif-badge" aria-hidden="true">
            {badge}
          </span>
        )}
      </button>

      {open && (
        <div className="notif-panel" role="dialog" aria-label="Notifications">
          <div className="notif-head">
            <h3 className="notif-title">Notifications</h3>

            <button
              type="button"
              className="link-btn notif-mark-all"
              onClick={markAllRead}
              disabled={unread === 0}
            >
              <CheckCheck aria-hidden="true" />
              Mark all as read
            </button>
          </div>

          <div className="notif-body">
            {loading && items.length === 0 && (
              <p className="notif-state muted">Loading…</p>
            )}

            {!loading && error && items.length === 0 && (
              <div className="notif-state">
                <p className="alert alert-error">{error}</p>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={loadFirstPage}
                >
                  Try again
                </button>
              </div>
            )}

            {!loading && !error && items.length === 0 && (
              <div className="notif-state">
                <p className="notif-empty-title">You're all caught up</p>
                <p className="muted">
                  Likes, comments, replies, and new followers will show up here.
                </p>
              </div>
            )}

            {items.length > 0 && (
              <ul className="notif-list">
                {items.map((item) => {
                  const Icon = TYPE_ICON[item.type] || Bell;

                  return (
                    <li
                      key={item.id}
                      className={`notif-item ${item.read ? "" : "is-unread"}`}
                    >
                      <Link
                        to={getHref(item)}
                        className="notif-link"
                        onClick={() => markRead(item)}
                      >
                        <span className="notif-avatar">
                          <img
                            src={getAvatarUrl(item.actor)}
                            alt=""
                            className="notif-avatar-image"
                          />
                          <span
                            className={`notif-type notif-type-${item.type}`}
                            aria-hidden="true"
                          >
                            <Icon />
                          </span>
                        </span>

                        <span className="notif-content">
                          <span className="notif-text">
                            <NotificationText item={item} />
                          </span>

                          {item.comment?.preview && (
                            <span className="notif-preview">
                              {item.comment.preview}
                            </span>
                          )}

                          <span className="notif-time">
                            {timeAgo(item.createdAt)}
                            {!item.read && (
                              <span className="sr-only"> (unread)</span>
                            )}
                          </span>
                        </span>
                      </Link>

                      <button
                        type="button"
                        className="notif-remove"
                        onClick={() => remove(item)}
                        aria-label="Delete notification"
                        title="Delete notification"
                      >
                        <X />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            {items.length > 0 && error && (
              <p className="alert alert-error notif-inline-error">{error}</p>
            )}

            {nextCursor && (
              <div className="notif-more">
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={loadMore}
                  disabled={loadingMore}
                >
                  {loadingMore ? "Loading…" : "Load older"}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}