import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api/auth.js";

export default function ForgotPassword() {
  const nav = useNavigate();

  const [step, setStep] = useState(1);
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const submitRequest = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await api.requestPasswordReset(email);
      setStep(2);
      setSuccess("If that email exists, a code was sent.");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const submitReset = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await api.resetPassword({ email, otp, newPassword });
      nav("/signin", { replace: true, state: { message: "Password reset successfully. Please sign in." } });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="center">
      <div className="card">
        <h2>{step === 1 ? "Reset password" : "Enter new password"}</h2>
        
        {error && <div className="alert alert-error">{error}</div>}
        {success && <div className="alert alert-success">{success}</div>}

        {step === 1 ? (
          <form onSubmit={submitRequest} className="stack">
            <p className="muted" style={{ margin: 0, fontSize: 14 }}>
              Enter your email and we'll send you a 6-digit code.
            </p>
            <label>Email address</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoFocus
              required
            />
            <button type="submit" className="btn btn-primary block" disabled={loading}>
              {loading ? "Sending…" : "Send reset code"}
            </button>
            <div className="auth-footer">
              <Link to="/signin">Back to sign in</Link>
            </div>
          </form>
        ) : (
          <form onSubmit={submitReset} className="stack">
            <label>6-digit code</label>
            <input
              className="otp-input"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="······"
              inputMode="numeric"
              autoFocus
              required
            />
            <label>New password</label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="At least 8 characters"
              minLength={8}
              required
            />
            <button
              type="submit"
              className="btn btn-primary block"
              disabled={loading || otp.length !== 6 || newPassword.length < 8}
            >
              {loading ? "Resetting…" : "Reset password"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}