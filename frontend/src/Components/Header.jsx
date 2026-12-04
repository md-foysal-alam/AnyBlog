import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { SquarePen } from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import "./Header.css";

import NotificationBell from "../pages/Notifications/Notifications.jsx";

const getAvatarUrl = (user) =>
  user?.avatarUrl ||
  `https://ui-avatars.com/api/?name=${encodeURIComponent(
    user?.displayName || user?.username || "user"
  )}&background=af6a51&color=fff`;

export default function Header({
  children,
  showWrite = true,
  showSearch = true,
}) {
  const { account } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const inputRef = useRef(null);

  const currentQuery = new URLSearchParams(location.search).get("q") || "";
  const [query, setQuery] = useState(currentQuery);

  useEffect(() => {
    setQuery(currentQuery);
  }, [currentQuery]);

  // Pressing / focuses this search field, except while editing another field.
  useEffect(() => {
    if (!showSearch) return undefined;

    const onKey = (event) => {
      if (
        event.key !== "/" ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey
      ) {
        return;
      }

      const target = event.target;
      const isEditing =
        typeof HTMLElement !== "undefined" &&
        target instanceof HTMLElement &&
        (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) ||
          target.isContentEditable);

      if (isEditing) return;

      event.preventDefault();
      inputRef.current?.focus();
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showSearch]);

  const submitSearch = (event) => {
    event.preventDefault();
    const value = query.trim();
    navigate(value ? `/?q=${encodeURIComponent(value)}` : "/");
  };

  const clearSearch = () => {
    setQuery("");
    navigate("/");
    inputRef.current?.focus();
  };

  return (
    <header className={`topbar ${showSearch ? "" : "topbar-no-search"}`}>
      <Link to="/" className="brand" aria-label="anyBlog home">
        anyBlog
      </Link>

      {showSearch && (
        <form className="search" role="search" onSubmit={submitSearch}>
          <span className="search-icon" aria-hidden="true">
            ⌕
          </span>

          <input
            ref={inputRef}
            className="search-input"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") event.currentTarget.blur();
            }}
            placeholder="Search stories, topics, or writers"
            aria-label="Search stories, topics, or writers"
            aria-keyshortcuts="/"
          />

          {query ? (
            <button
              className="search-clear"
              type="button"
              onClick={clearSearch}
              aria-label="Clear search"
              title="Clear search"
            >
              ✕
            </button>
          ) : (
            <kbd className="search-kbd" aria-hidden="true">
              /
            </kbd>
          )}
        </form>
      )}

      <div className="topbar-right">
        {children ??
          (account ? (
            <>
              {showWrite && (
                <Link
                  to="/write"
                  className="btn btn-primary btn-sm topbar-write"
                  aria-label="Write a post"
                  title="Write a post"
                >
                  <SquarePen />
                  <span className="topbar-write-label">Write</span>
                </Link>
              )}

              <button
                type="button"
                className="topbar-icon-btn"
                aria-label="Notifications"
                title="Notifications"
              >
                <NotificationBell />
              </button>

              <Link
                to="/dashboard"
                className="topbar-avatar"
                aria-label={`Open ${
                  account.displayName || account.username || "your"
                } dashboard`}
                title={account.displayName || account.username || "Dashboard"}
              >
                <img
                  src={getAvatarUrl(account)}
                  alt={account.username || "Your profile"}
                  className="topbar-avatar-image"
                />
              </Link>
            </>
          ) : (
            <>
              <Link to="/signin" className="btn btn-ghost btn-sm">
                Sign in
              </Link>
              <Link to="/signup" className="btn btn-primary btn-sm">
                Create account
              </Link>
            </>
          ))}
      </div>
    </header>
  );
}
