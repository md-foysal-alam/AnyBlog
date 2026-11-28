import { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { api } from "../api/auth.js";
import { useAuth } from "../context/AuthContext.jsx";

export default function Signin() {
  const location = useLocation();
  const { signIn } = useAuth();

  const [step, setStep] = useState(1);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [maskedEmail, setMaskedEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  // FIX: show the message passed from ForgotPassword (and similar)
  const [info, setInfo] = useState(location.state?.message || "");
  const [countdown, setCountdown] = useState(0);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [countdown]);

  // NOTE: redirect after login is handled by <GuestRoute> in App.jsx
  // (it reads location.state.from), so no navigate() effect is needed here.

  const requestCode = async () => {
    const res = await api.signin({ identifier, password });
    setMaskedEmail(res.data.maskedEmail);
    setIdentifier(res.data.identifier);
    setCountdown(60);
  };

  const submitPassword = async (e) => {
    e.preventDefault();
    setError(""); setInfo("");
    setLoading(true);
    try {
      await requestCode();
      setStep(2);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // FIX: a real "resend" that stays on the OTP step
  const resend = async () => {
    setError(""); setInfo("");
    setLoading(true);
    try {
      await requestCode();
      setOtp("");
      setInfo("A new code has been sent.");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const submitOtp = async (e) => {
    e.preventDefault();
    setError(""); setInfo("");
    setLoading(true);
    try {
      const res = await api.verifySigninOtp({ identifier, otp });
      signIn(res.data.token, res.data.account);
      // GuestRoute redirects once token + account are set
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  return (
    <div className="center">
      <div className="card">
        <h2>{step === 1 ? "Welcome back" : "Enter your code"}</h2>

        {step === 2 && (
          <p className="muted" style={{ margin: 0, fontSize: 14 }}>
            We sent a code to <strong>{maskedEmail}</strong>.{" "}
            <button type="button" className="link-btn" onClick={() => { setStep(1); setOtp(""); setPassword(""); }}>
              Change
            </button>
          </p>
        )}

        {info && <div className="alert alert-success">{info}</div>}
        {error && <div className="alert alert-error">{error}</div>}

        {step === 1 ? (
          <form onSubmit={submitPassword} className="stack">
            <label>Email or Username</label>
            <input
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="you@example.com"
              autoComplete="username"
              autoFocus
              required
            />
            <label>Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              autoComplete="current-password"
              required
            />
            <button type="submit" className="btn btn-primary block" disabled={loading}>
              {loading ? "Checking…" : "Continue"}
            </button>

            <div className="auth-footer">
              <Link to="/forgot-password">Forgot password?</Link>
              <span>•</span>
              <Link to="/signup">Create account</Link>
            </div>
          </form>
        ) : (
          <form onSubmit={submitOtp} className="stack">
            <label>6-digit code</label>
            <input
              className="otp-input"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="······"
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              required
            />
            <button type="submit" className="btn btn-primary block" disabled={loading || otp.length !== 6}>
              {loading ? "Verifying…" : "Sign in"}
            </button>

            <div className="auth-footer">
              {countdown > 0 ? (
                <span className="muted">Resend code in {countdown}s</span>
              ) : (
                <button type="button" className="link-btn" onClick={resend} disabled={loading}>
                  Didn't get it? Resend code
                </button>
              )}
            </div>
          </form>
        )}
      </div>
    </div>
  );
}