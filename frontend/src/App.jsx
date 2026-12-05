import { useEffect, useState } from "react";
import {
  Routes,
  Route,
  Navigate,
  Link,
  useLocation,
} from "react-router-dom";

import { useAuth } from "./context/AuthContext.jsx";
import BottomNavigation from "./Components/BottomNavigation.jsx";
import Header from "./Components/Header.jsx";
import PageLoader from "./Components/PageLoader.jsx";
import "./App.css";

// Auth pages
import Signup from "./pages/Auth/Signup.jsx";
import Signin from "./pages/Auth/Signin.jsx";
import ForgotPassword from "./pages/Auth/ForgotPassword.jsx";
import VerifyEmail from "./pages/Auth/VerifyEmail.jsx";

// Main pages
import Dashboard from "./pages/Dashboard/Dashboard.jsx";
import Feed from "./pages/Feed/Feed.jsx";
import WritePost from "./pages/WritePost/WritePost.jsx";
import PostDetail from "./pages/PostDetail/PostDetail.jsx";
import Profile from "./pages/Profile/Profile.jsx";
import Notifications from "./pages/Notifications/Notifications.jsx";
import SearchResults from "./pages/Search/SearchResults.jsx";
import SettingsPage from "./pages/Settings/SettingsPage.jsx";

/* ============================================================
   Shared screens
   ============================================================ */

function Splash() {
  return (
    <>
      <Header />
      <main className="app-guard-loading">
        <PageLoader label="Loading your account…" />
      </main>
    </>
  );
}

function NotFound() {
  return (
    <>
      <Header />
      <main className="app-guard-error center">
        <div className="card center-text">
          <h2>Page not found</h2>
          <p className="muted">The page you're looking for doesn't exist.</p>
          <Link to="/" className="btn btn-primary block">Go to Home</Link>
        </div>
      </main>
    </>
  );
}

function AccountLoadError({ message, onRetry }) {
  return (
    <>
      <Header />
      <main className="app-guard-error center">
        <div className="card center-text">
          <h2>Couldn't load your account</h2>
          <p className="muted">{message || "Please check your connection."}</p>
          <button type="button" className="btn btn-primary block" onClick={onRetry}>
            Retry
          </button>
        </div>
      </main>
    </>
  );
}

/* ============================================================
   Route guards
   ============================================================ */

function ProtectedRoute({ children }) {
  const { token, account, loading, loadError, refreshAccount } = useAuth();
  const location = useLocation();

  if (loading) return <Splash />;

  if (!token) {
    const from = `${location.pathname}${location.search}${location.hash}`;
    return <Navigate to="/signin" state={{ from }} replace />;
  }

  if (!account) {
    return <AccountLoadError message={loadError} onRetry={refreshAccount} />;
  }

  return children;
}

function GuestRoute({ children }) {
  const { token, account, loading } = useAuth();
  const location = useLocation();

  if (loading) return <Splash />;

  if (token && account) {
    return <Navigate to={location.state?.from || "/dashboard"} replace />;
  }

  return children;
}

function MyProfileRedirect() {
  const { account } = useAuth();

  if (!account?.username) return <Navigate to="/" replace />;

  return (
    <Navigate to={`/user/${encodeURIComponent(account.username)}`} replace />
  );
}

/* ============================================================
   Route helpers
   ============================================================ */

const protect = (element) => <ProtectedRoute>{element}</ProtectedRoute>;
const guestOnly = (element) => <GuestRoute>{element}</GuestRoute>;

/* ============================================================
   App routes
   ============================================================ */

export default function App() {
  const location = useLocation();
  const [completedPath, setCompletedPath] = useState(null);

  useEffect(() => {
    const navigationKey = location.key;
    const timer = window.setTimeout(
      () => setCompletedPath(navigationKey),
      420
    );
    return () => window.clearTimeout(timer);
  }, [location.key]);

  const isNavigating = completedPath !== location.key;

  return (
    <>
      {isNavigating && (
        <div
          className="app-route-progress"
          role="progressbar"
          aria-label="Loading page"
        />
      )}
      <div className="app-route-content" key={location.pathname}>
        <Routes>
          {/* PUBLIC */}
          <Route path="/" element={<Feed />} />
          <Route path="/search" element={<SearchResults />} />

          <Route path="/user/:username" element={<Dashboard />} />
          <Route path="/u/:username" element={<Dashboard />} />
          <Route path="/dashboard/:username" element={<Dashboard />} />

          {/* POST DETAIL */}
          <Route path="/:username/:slug" element={<PostDetail />} />
          <Route path="/post/:id" element={<PostDetail />} />

          {/* NOTIFICATIONS */}
          <Route path="/notifications" element={protect(<Notifications />)} />

          {/* GUEST-ONLY AUTH */}
          <Route path="/signup" element={guestOnly(<Signup />)} />
          <Route path="/signin" element={guestOnly(<Signin />)} />
          <Route
            path="/forgot-password"
            element={guestOnly(<ForgotPassword />)}
          />

          {/* EMAIL VERIFICATION */}
          <Route path="/verify-email" element={<VerifyEmail />} />
          <Route path="/verify-email/:token" element={<VerifyEmail />} />
          <Route path="/verify/:token" element={<VerifyEmail />} />

          {/* PROTECTED */}
          <Route path="/dashboard" element={protect(<MyProfileRedirect />)} />
          <Route path="/profile" element={protect(<Profile />)} />
          <Route path="/settings" element={protect(<SettingsPage />)} />
          <Route path="/write" element={protect(<WritePost />)} />

          {/* 404 */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </div>
      <BottomNavigation />
    </>
  );
}