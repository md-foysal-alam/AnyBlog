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

/* --------------------------------
   Loading screen
-------------------------------- */
function Splash() {
  return <div className="center">Loading…</div>;
}

/* --------------------------------
   Protected Route
-------------------------------- */
function ProtectedRoute({ children }) {
  const { token, account, loading, loadError, refreshAccount } = useAuth();
  const location = useLocation();

  if (loading) return <Splash />;

  if (!token) {
    return (
      <Navigate
        to="/signin"
        state={{ from: location.pathname }}
        replace
      />
    );
  }

  if (!account) {
    return (
      <div className="center">
        <div className="card center-text">
          <h2>Couldn't load your account</h2>
          <p className="muted">
            {loadError || "Please check your connection."}
          </p>
          <button
            className="btn btn-primary block"
            type="button"
            onClick={refreshAccount}
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return children;
}

/* --------------------------------
   Guest Route
-------------------------------- */
function GuestRoute({ children }) {
  const { token, account, loading } = useAuth();
  const location = useLocation();

  if (loading) return <Splash />;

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

/* --------------------------------
   App Routes
-------------------------------- */
export default function App() {
  return (
    <Routes>
      {/* Public pages */}
      <Route path="/" element={<Feed />} />

      <Route path="/post/:id" element={<PostDetail />} />

      {/* Authentication pages */}
      <Route
        path="/signup"
        element={
          <GuestRoute>
            <Signup />
          </GuestRoute>
        }
      />

      <Route
        path="/signin"
        element={
          <GuestRoute>
            <Signin />
          </GuestRoute>
        }
      />

      <Route
        path="/forgot-password"
        element={
          <GuestRoute>
            <ForgotPassword />
          </GuestRoute>
        }
      />

      {/* Email verification */}
      <Route path="/verify-email" element={<VerifyEmail />} />
      <Route path="/verify-email/:token" element={<VerifyEmail />} />
      <Route path="/verify/:token" element={<VerifyEmail />} />

      {/* Protected pages */}
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <Dashboard />
          </ProtectedRoute>
        }
      />

      <Route
        path="/profile"
        element={
          <ProtectedRoute>
            <Profile />
          </ProtectedRoute>
        }
      />

      <Route
        path="/write"
        element={
          <ProtectedRoute>
            <WritePost />
          </ProtectedRoute>
        }
      />

      {/* 404 */}
      <Route
        path="*"
        element={
          <div className="center">
            <div className="card center-text">
              <h2>Page not found</h2>
              <p className="muted">
                The page you're looking for doesn't exist.
              </p>
              <Link to="/" className="btn btn-primary block">
                Go to Home
              </Link>
            </div>
          </div>
        }
      />
    </Routes>
  );
}
