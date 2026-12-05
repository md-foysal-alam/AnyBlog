import { useLocation, useNavigate } from "react-router-dom";
import { NAV_ITEMS } from "../pages/Feed/constants.js";
import "./BottomNavigation.css";

export default function BottomNavigation() {
  const location = useLocation();
  const navigate = useNavigate();
  const sort = new URLSearchParams(location.search).get("sort");
  const isFeed = location.pathname === "/";

  return (
    <nav className="bottom-navigation" aria-label="Main navigation">
      {NAV_ITEMS.map(({ to, sortBy, label, Icon }) => {
        const active = to
          ? isFeed && !sort
          : isFeed && sort === sortBy;
        const className = `bottom-navigation-item${active ? " active" : ""}`;

        if (to) {
          return (
            <button
              key={label}
              type="button"
              className={className}
              onClick={() => navigate(to)}
              aria-current={active ? "page" : undefined}
              aria-label={label}
            >
              <Icon aria-hidden="true" />
              <span>{label}</span>
            </button>
          );
        }

        return (
          <button
            key={label}
            type="button"
            className={className}
            onClick={() =>
              navigate(`/?sort=${encodeURIComponent(sortBy)}`)
            }
            aria-pressed={active}
            aria-label={label}
          >
            <Icon aria-hidden="true" />
            <span>{label}</span>
          </button>
        );
      })}
    </nav>
  );
}
