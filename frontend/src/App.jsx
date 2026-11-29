import { Routes, Route, Navigate, Link, useLocation } from "react-router-dom";
import { useAuth } from "./context/AuthContext.jsx";

// Auth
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

/* =====================================================================
 * Shared screens
 * ===================================================================== */
function Splash() {
  return <div className="center">Loading…</div>;
}

function NotFound() {
  return (
    <div className="center">
      <div className="card center-text">
        <h2>Page not found</h2>
        <p className="muted">The page you're looking for doesn't exist.</p>
        <Link to="/" className="btn btn-primary block">Go to Home</Link>
      </div>
    </div>
  );
}

function AccountLoadError({ message, onRetry }) {
  return (
    <div className="center">
      <div className="card center-text">
        <h2>Couldn't load your account</h2>
        <p className="muted">{message || "Please check your connection."}</p>
        <button type="button" className="btn btn-primary block" onClick={onRetry}>
          Retry
        </button>
      </div>
    </div>
  );
}

/* =====================================================================
 * Route guards
 * ===================================================================== */
function ProtectedRoute({ children }) {
  const { token, account, loading, loadError, refreshAccount } = useAuth();
  const location = useLocation();

  if (loading) return <Splash />;

  if (!token) {
    const from = `${location.pathname}${location.search}`;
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

/* /dashboard → the signed-in user's own public profile URL */
function MyProfileRedirect() {
  const { account } = useAuth();
  return <Navigate to={`/users/${account.username}`} replace />;
}

/* Tiny helpers so the <Routes> block reads as a flat list. */
const protect   = (el) => <ProtectedRoute>{el}</ProtectedRoute>;
const guestOnly = (el) => <GuestRoute>{el}</GuestRoute>;

/* =====================================================================
 * App
 * ===================================================================== */
export default function App() {
  return (
    <Routes>
      {/* ---------- Public ---------- */}
      <Route path="/"         element={<Feed />} />
      <Route path="/post/:id" element={<PostDetail />} />

      {/* Public profile: anyone (even signed out) can view by username */}
      <Route path="/users/:username"     element={<Dashboard />} />
      <Route path="/u/:username"         element={<Dashboard />} />
      <Route path="/dashboard/:username" element={<Dashboard />} />

      {/* ---------- Auth (guest only) ---------- */}
      <Route path="/signup"          element={guestOnly(<Signup />)} />
      <Route path="/signin"          element={guestOnly(<Signin />)} />
      <Route path="/forgot-password" element={guestOnly(<ForgotPassword />)} />

      {/* ---------- Email verification (public aliases) ---------- */}
      <Route path="/verify-email"        element={<VerifyEmail />} />
      <Route path="/verify-email/:token" element={<VerifyEmail />} />
      <Route path="/verify/:token"       element={<VerifyEmail />} />

      {/* ---------- Protected ---------- */}
      <Route path="/dashboard" element={protect(<MyProfileRedirect />)} />
      <Route path="/profile"   element={protect(<Profile />)} />
      <Route path="/write"     element={protect(<WritePost />)} />

      {/* ---------- 404 ---------- */}
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}