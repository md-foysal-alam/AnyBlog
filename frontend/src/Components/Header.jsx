import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { SquarePen, UserRound } from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import "./Header.css";

import NotificationBell from "../Components/NotificationBell.jsx";

const getAvatarUrl = (user) =>
  user?.avatarUrl ||
  `https://ui-avatars.com/api/?name=${encodeURIComponent(
    user?.displayName || user?.username || "user"
  )}&background=af6a51&color=fff`;

export default function Header({
  children,
  showWrite = true,
  showSearch = true,
  hideOnScroll = false,
}) {
  const { account } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const inputRef = useRef(null);

  const currentQuery = new URLSearchParams(location.search).get("q") || "";
  const [queryDraft, setQueryDraft] = useState({
    locationKey: location.key,
    value: currentQuery,
  });
  const [isHidden, setIsHidden] = useState(false);
  const query =
    queryDraft.locationKey === location.key
      ? queryDraft.value
      : currentQuery;

  useEffect(() => {
    if (!hideOnScroll) return undefined;

    let previousY = window.scrollY;
    let directionDistance = 0;

    const handleScroll = () => {
      const currentY = Math.max(0, window.scrollY);
      const delta = currentY - previousY;
      previousY = currentY;

      if (currentY <= 8) {
        directionDistance = 0;
        setIsHidden(false);
        return;
      }

      if (delta === 0) return;
      if (Math.sign(delta) !== Math.sign(directionDistance)) {
        directionDistance = delta;
      } else {
        directionDistance += delta;
      }

      if (directionDistance >= 8) {
        setIsHidden(true);
        directionDistance = 0;
      } else if (directionDistance <= -8) {
        setIsHidden(false);
        directionDistance = 0;
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [hideOnScroll]);

  // Pressing "/" focuses this search field, except while editing another field.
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
    setQueryDraft({ locationKey: location.key, value: "" });
    navigate("/");
    inputRef.current?.focus();
  };

  return (
    <header
      className={`topbar ${showSearch ? "" : "topbar-no-search"} ${
        children ? "topbar-has-context" : ""
      } ${hideOnScroll ? "topbar-auto-hide" : ""} ${
        hideOnScroll && isHidden ? "is-hidden" : ""
      }`}
      onFocusCapture={() => setIsHidden(false)}
    >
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
            onChange={(event) =>
              setQueryDraft({
                locationKey: location.key,
                value: event.target.value,
              })
            }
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

      {children && <div className="topbar-context">{children}</div>}

      <div className="topbar-right">
        <div className="topbar-tools">
          {showWrite && (
            <Link
              to="/write"
              className="btn btn-primary btn-sm topbar-write"
              aria-label="Write a post"
              title="Write a post"
            >
              <SquarePen />
              <span className="topbar-write-label">Write Post</span>
            </Link>
          )}

          {account && <NotificationBell />}

          <Link
            to={account ? "/dashboard" : "/signin"}
            state={
              account
                ? undefined
                : {
                    from: `${location.pathname}${location.search}${location.hash}`,
                  }
            }
            className="topbar-avatar"
            aria-label={
              account
                ? `Open ${
                    account.displayName || account.username || "your"
                  } dashboard`
                : "Sign in to your profile"
            }
            title={
              account?.displayName ||
              account?.username ||
              "Sign in to your profile"
            }
          >
            {account ? (
              <img
                src={getAvatarUrl(account)}
                alt={account.username || "Your profile"}
                className="topbar-avatar-image"
              />
            ) : (
              <UserRound className="topbar-profile-icon" aria-hidden="true" />
            )}
          </Link>
        </div>
      </div>
    </header>
  );
}