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
  const { token, account, loading } = useAuth();
  const location = useLocation();

  if (loading) return <Splash />;
  
  // 👈 Check BOTH token and account. If account failed to load, they are a guest.
  if (!token || !account) {
    return <Navigate to="/signin" state={{ from: location.pathname }} replace />;
  }
  
  return children;
}

function GuestRoute({ children }) {
  const { token, account, loading } = useAuth();
  
  if (loading) return <Splash />;
  
  // 👈 Only redirect if BOTH token and account exist
  if (token && account) {
    return <Navigate to="/dashboard" replace />;
  }
  
  return children;
}

export default function App() {
  return (
    <Routes>
      {/* Public Routes */}
      <Route path="/" element={<Feed />} />
      <Route path="/post/:id" element={<PostDetail />} />
      
      {/* Auth Routes (Only for guests) */}
      <Route path="/signup" element={<GuestRoute><Signup /></GuestRoute>} />
      <Route path="/signin" element={<GuestRoute><Signin /></GuestRoute>} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      
      {/* Verify Email Routes */}
      <Route path="/verify-email" element={<VerifyEmail />} />
      <Route path="/verify-email/:token" element={<VerifyEmail />} />
      <Route path="/verify/:token" element={<VerifyEmail />} />
      
      {/* Protected Routes (Only for logged-in users) */}
      <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
      <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
      <Route path="/write" element={<ProtectedRoute><WritePost /></ProtectedRoute>} />
      
      {/* 404 Fallback */}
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