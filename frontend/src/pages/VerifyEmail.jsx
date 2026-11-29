import { useEffect, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { api } from "../api/auth.js";

export default function VerifyEmail() {
  const [searchParams] = useSearchParams();
  const { token: paramToken } = useParams();
  const token = paramToken || searchParams.get("token");

  // Result of the request, tagged with the token it belongs to.
  const [result, setResult] = useState(null); // { token, ok, message }

  // StrictMode runs effects twice in dev, and the token is single-use.
  const requestedFor = useRef(null);

  useEffect(() => {
    if (!token || requestedFor.current === token) return;
    requestedFor.current = token;

    api
      .verifyEmail(token)
      .then(() => setResult({ token, ok: true, message: "Your email has been verified successfully!" }))
      .catch((err) =>
        setResult({ token, ok: false, message: err.message || "Invalid or expired verification link." })
      );
  }, [token]);

  // Derived during render (no setState needed for the "missing token" case)
  let status = "loading";
  let message = "";
  if (!token) {
    status = "error";
    message = "Missing verification token.";
  } else if (result?.token === token) {
    status = result.ok ? "success" : "error";
    message = result.message;
  }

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
            <h2>Email verified!</h2>
            <p className="muted" style={{ marginBottom: 24 }}>{message}</p>
            <Link to="/signin" className="btn btn-primary block">Sign in to your account</Link>
          </>
        )}

        {status === "error" && (
          <>
            <div style={{ fontSize: 40, marginBottom: 10 }}>⚠️</div>
            <h2>Verification failed</h2>
            <div className="alert alert-error" style={{ marginBottom: 24 }}>{message}</div>
            <Link to="/signin" className="btn btn-ghost block">Back to sign in</Link>
          </>
        )}
      </div>
    </div>
  );
}