import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams, useParams } from "react-router-dom";
import { api } from "../api/auth.js";

export default function VerifyEmail() {
  const [searchParams] = useSearchParams();
  const { token: paramToken } = useParams();
  const token = paramToken || searchParams.get("token");

  const [status, setStatus] = useState("loading"); // loading | success | error
  const [message, setMessage] = useState("");

  // FIX: React.StrictMode runs effects twice in dev. The token is single-use,
  // so the 2nd call would fail and overwrite the success state.
  const ranFor = useRef(null);

  useEffect(() => {
    if (!token) {
      setStatus("error");
      setMessage("Missing verification token.");
      return;
    }
    if (ranFor.current === token) return;
    ranFor.current = token;

    api.verifyEmail(token)
      .then(() => {
        setStatus("success");
        setMessage("Your email has been verified successfully!");
      })
      .catch((err) => {
        setStatus("error");
        setMessage(err.message || "Invalid or expired verification link.");
      });
  }, [token]);

  return (
    <div className="center">
      <div className="card center-text">
        {status === "loading" && (
          <>
            <h2>Verifying email…</h2>
            <p className="muted">Please wait a moment.</p>
          </>
        )}

        {status === "success" && (
          <>
            <div style={{ fontSize: 40, marginBottom: 10 }}>✅</div>
            <h2>Email Verified!</h2>
            <p className="muted" style={{ marginBottom: 24 }}>{message}</p>
            <Link to="/signin" className="btn btn-primary block">
              Sign in to your account
            </Link>
          </>
        )}

        {status === "error" && (
          <>
            <div style={{ fontSize: 40, marginBottom: 10 }}>⚠️</div>
            <h2>Verification Failed</h2>
            <div className="alert alert-error" style={{ marginBottom: 24 }}>
              {message}
            </div>
            <Link to="/signin" className="btn btn-ghost block">
              Back to sign in
            </Link>
          </>
        )}
      </div>
    </div>
  );
}