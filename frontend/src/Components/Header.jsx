
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {SquarePen} from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";

import "./Header.css";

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

  const currentQuery =
    new URLSearchParams(location.search).get("q") || "";

  const [query, setQuery] = useState(currentQuery);

  useEffect(() => {
    setQuery(currentQuery);
  }, [currentQuery]);

  const submitSearch = (event) => {
    event.preventDefault();

    const value = query.trim();

    navigate(
      value ? `/?q=${encodeURIComponent(value)}` : "/"
    );
  };

  const clearSearch = () => {
    setQuery("");
    navigate("/");
  };

  return (
    <header
      className={`topbar ${showSearch ? "" : "topbar-no-search"}`}
    >
      {/* Brand */}
      <Link to="/" className="brand" aria-label="anyBlog home">
        anyBlog
      </Link>

      {/* Global Search */}
      {showSearch && (
        <form
          className="search"
          role="search"
          onSubmit={submitSearch}
        >
          <span className="search-icon" aria-hidden="true">
            ⌕
          </span>

          <input
            className="search-input"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search stories, topics, or writers…"
            aria-label="Search stories, topics, or writers"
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
              Enter
            </kbd>
          )}
        </form>
      )}

      {/* Right Actions */}
      <div className="topbar-right">
        {children ?? (
          account ? (
            <>
              {showWrite && (
                <Link
                  to="/write"
                  className="btn btn-primary btn-sm"
                >
                  <SquarePen /> 
                </Link>
              )}

              <Link
                to="/dashboard"
                className="btn btn-ghost btn-sm"
              >
                <img
                src={getAvatarUrl(account)}
                alt={account.username || "Your profile"}
                className="side-avatar"
              />
              </Link>
            </>
          ) : (
            <>
              <Link
                to="/signin"
                className="btn btn-ghost btn-sm"
              >
                Sign In
              </Link>

              <Link
                to="/signup"
                className="btn btn-primary btn-sm"
              >
                Sign Up
              </Link>
            </>
          )
        )}
      </div>
    </header>
  );
}
