import {
  Routes,
  Route,
  Navigate,
  Link,
  useLocation,
} from "react-router-dom";

import { useAuth } from "./context/AuthContext.jsx";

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

/* ============================================================
   Shared screens
   ============================================================ */

function Splash() {
  return (
    <div className="center">
      Loading…
    </div>
  );
}

function NotFound() {
  return (
    <div className="center">
      <div className="card center-text">
        <h2>Page not found</h2>

        <p className="muted">
          The page you're looking for doesn't exist.
        </p>

        <Link
          to="/"
          className="btn btn-primary block"
        >
          Go to Home
        </Link>
      </div>
    </div>
  );
}

function AccountLoadError({ message, onRetry }) {
  return (
    <div className="center">
      <div className="card center-text">
        <h2>Couldn't load your account</h2>

        <p className="muted">
          {message || "Please check your connection."}
        </p>

        <button
          type="button"
          className="btn btn-primary block"
          onClick={onRetry}
        >
          Retry
        </button>
      </div>
    </div>
  );
}

/* ============================================================
   Route guards
   ============================================================ */

// Protected pages require authentication.
function ProtectedRoute({ children }) {
  const {
    token,
    account,
    loading,
    loadError,
    refreshAccount,
  } = useAuth();

  const location = useLocation();

  if (loading) {
    return <Splash />;
  }

  if (!token) {
    const from =
      `${location.pathname}${location.search}${location.hash}`;

    return (
      <Navigate
        to="/signin"
        state={{ from }}
        replace
      />
    );
  }

  if (!account) {
    return (
      <AccountLoadError
        message={loadError}
        onRetry={refreshAccount}
      />
    );
  }

  return children;
}

// Auth pages are only accessible to guests.
function GuestRoute({ children }) {
  const { token, account, loading } = useAuth();

  const location = useLocation();

  if (loading) {
    return <Splash />;
  }

  if (token && account) {
    return (
      <Navigate
        to={location.state?.from || "/dashboard"}
        replace
      />
    );
  }

  return children;
}

/* ============================================================
   Dashboard redirect
   ============================================================ */

// /dashboard redirects to the current user's profile.
function MyProfileRedirect() {
  const { account } = useAuth();

  if (!account?.username) {
    return <Navigate to="/" replace />;
  }

  return (
    <Navigate
      to={`/user/${encodeURIComponent(account.username)}`}
      replace
    />
  );
}

/* ============================================================
   Route helpers
   ============================================================ */

const protect = (element) => (
  <ProtectedRoute>
    {element}
  </ProtectedRoute>
);

const guestOnly = (element) => (
  <GuestRoute>
    {element}
  </GuestRoute>
);

/* ============================================================
   App routes
   ============================================================ */

export default function App() {
  return (
    <Routes>

      {/* ======================================================
          PUBLIC PAGES
      ====================================================== */}

      {/* Homepage / Feed */}
      <Route
        path="/"
        element={<Feed />}
      />

      {/* Public profiles */}
      <Route
        path="/user/:username"
        element={<Dashboard />}
      />

      <Route
        path="/u/:username"
        element={<Dashboard />}
      />

      <Route
        path="/dashboard/:username"
        element={<Dashboard />}
      />

      {/* ======================================================
          POST DETAIL ROUTES
      ====================================================== */}

      {/* New SEO-friendly post URL.
          Example:
          /foysal-alam-rohan/my-first-blog-a1b2c3d4
      */}
      <Route
        path="/:username/:slug"
        element={<PostDetail />}
      />

      {/* Old URL compatibility.
          Example:
          /post/80ce2d67-c1d5-4c3a-9dc8-a17774e15f4c

          PostDetail should load the post using its UUID,
          then redirect to the canonical slug URL.
      */}
      <Route
        path="/post/:id"
        element={<PostDetail />}
      />

      {/* Notifications */}
<Route
  path="/notifications"
  element={protect(<Notifications />)}
/>

      {/* ======================================================
          GUEST-ONLY AUTH PAGES
      ====================================================== */}

      <Route
        path="/signup"
        element={guestOnly(<Signup />)}
      />

      <Route
        path="/signin"
        element={guestOnly(<Signin />)}
      />

      <Route
        path="/forgot-password"
        element={guestOnly(<ForgotPassword />)}
      />

      {/* ======================================================
          EMAIL VERIFICATION
      ====================================================== */}

      <Route
        path="/verify-email"
        element={<VerifyEmail />}
      />

      <Route
        path="/verify-email/:token"
        element={<VerifyEmail />}
      />

      <Route
        path="/verify/:token"
        element={<VerifyEmail />}
      />

      {/* ======================================================
          PROTECTED PAGES
      ====================================================== */}

      {/* Current user's dashboard */}
      <Route
        path="/dashboard"
        element={protect(<MyProfileRedirect />)}
      />

      {/* Edit profile */}
      <Route
        path="/profile"
        element={protect(<Profile />)}
      />

      {/* Create post */}
      <Route
        path="/write"
        element={protect(<WritePost />)}
      />

      {/* ======================================================
          404
      ====================================================== */}

      <Route
        path="*"
        element={<NotFound />}
      />

    </Routes>
  );
}