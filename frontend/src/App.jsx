import { Routes, Route, Navigate, Link, useLocation } from "react-router-dom";
import { useAuth } from "./context/AuthContext.jsx";

import Signup from "./pages/Signup.jsx";
import Signin from "./pages/Signin.jsx";
import ForgotPassword from "./pages/ForgotPassword.jsx";
import VerifyEmail from "./pages/VerifyEmail.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Feed from "./pages/Feed.jsx";
import WritePost from "./pages/WritePost.jsx";
import PostDetail from "./pages/PostDetail.jsx";
import Profile from "./pages/Profile.jsx";

function Splash() {
  return <div className="center">Loading…</div>;
}

function ProtectedRoute({ children }) {
  const { token, account, loading, loadError, refreshAccount } = useAuth();
  const location = useLocation();

  if (loading) return <Splash />;

  if (!token) {
    return <Navigate to="/signin" state={{ from: location.pathname }} replace />;
  }

  // FIX: token exists but the account failed to load (network glitch).
  // Don't render pages that assume `account`; offer a retry instead of logging out.
  if (!account) {
    return (
      <div className="center">
        <div className="card center-text">
          <h2>Couldn't load your account</h2>
          <p className="muted">{loadError || "Please check your connection."}</p>
          <button className="btn btn-primary block" onClick={refreshAccount}>Retry</button>
        </div>
      </div>
    );
  }

  return children;
}

function GuestRoute({ children }) {
  const { token, account, loading } = useAuth();
  const location = useLocation();

  if (loading) return <Splash />;

  // FIX: honour the "from" the user was sent here with (e.g. /post/123 or /write)
  if (token && account) {
    return <Navigate to={location.state?.from || "/dashboard"} replace />;
  }

  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Feed />} />
      <Route path="/post/:id" element={<PostDetail />} />

      <Route path="/signup" element={<GuestRoute><Signup /></GuestRoute>} />
      <Route path="/signin" element={<GuestRoute><Signin /></GuestRoute>} />
      <Route path="/forgot-password" element={<GuestRoute><ForgotPassword /></GuestRoute>} />

      <Route path="/verify-email" element={<VerifyEmail />} />
      <Route path="/verify-email/:token" element={<VerifyEmail />} />
      <Route path="/verify/:token" element={<VerifyEmail />} />

      <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
      <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
      <Route path="/write" element={<ProtectedRoute><WritePost /></ProtectedRoute>} />

      <Route
        path="*"
        element={
          <div className="center">
            <h2>Page not found</h2>
            <Link to="/" className="btn btn-primary" style={{ marginTop: 16 }}>
              Go to Home
            </Link>
          </div>
        }
      />
    </Routes>
  );
}