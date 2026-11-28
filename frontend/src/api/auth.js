// src/api/auth.js
// If your backend mounts routes elsewhere (e.g. /anyblog/auth/signin), change PATHS only.
export const BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/anyblog";

// posts.js imports this: `import { ApiError } from "./auth.js"`
export class ApiError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

const PATHS = {
  signup:             "/signup",
  signin:             "/signin",
  verifySigninOtp:    "/signin/verify-otp",
  forgotPassword:     "/forgot-password",
  resetPassword:      "/reset-password",
  verifyEmail:        "/verify-email",
  me:                 "/me",
  logout:             "/logout",
};

export async function request(path, { method = "GET", body, token } = {}) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers["Authorization"] = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    // network / CORS failure: status 0 so AuthContext does NOT log the user out
    throw new ApiError("Network error. Please check your connection.", 0);
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(data.message || `Request failed (${res.status})`, res.status);
  }
  return data;
}

export const api = {
  signup:               (payload)  => request(PATHS.signup,          { method: "POST", body: payload }),
  signin:               (payload)  => request(PATHS.signin,          { method: "POST", body: payload }),
  verifySigninOtp:      (payload)  => request(PATHS.verifySigninOtp, { method: "POST", body: payload }),
  requestPasswordReset: (email)    => request(PATHS.forgotPassword,  { method: "POST", body: { email } }),
  resetPassword:        (payload)  => request(PATHS.resetPassword,   { method: "POST", body: payload }),
  verifyEmail:          (token)    => request(`${PATHS.verifyEmail}?token=${encodeURIComponent(token)}`),
  me:                   (token)    => request(PATHS.me,              { token }),
  logout:               (token)    => request(PATHS.logout,          { method: "POST", token }),
};