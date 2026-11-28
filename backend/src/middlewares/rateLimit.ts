// src/middleware/rateLimit.ts
import rateLimit from "express-rate-limit";

const json = (message: string) => ({ success: false, message });

/** Signin (password step), signup */
export const authLimiter = rateLimit({
    windowMs        : 15 * 60 * 1000,
    limit           : 20,
    standardHeaders : true,
    legacyHeaders   : false,
    message         : json("Too many attempts. Please try again later."),
});

/** Signin OTP verify, reset password (OTP guessing) */
export const otpLimiter = rateLimit({
    windowMs        : 15 * 60 * 1000,
    limit           : 10,
    standardHeaders : true,
    legacyHeaders   : false,
    message         : json("Too many attempts. Please try again later."),
});

/** Forgot password (code requests) */
export const forgotLimiter = rateLimit({
    windowMs        : 60 * 60 * 1000,
    limit           : 5,
    standardHeaders : true,
    legacyHeaders   : false,
    message         : json("Too many requests. Please try again later."),
});

/*
 * USAGE in your routes file:
 *
 *   router.post("/signup",            authLimiter,   Signup.Signup);
 *   router.post("/signin",            authLimiter,   Signin.Signin);
 *   router.post("/signin/verify-otp", otpLimiter,    VerifySigninOtp.VerifySigninOtp);
 *   router.post("/forgot-password",   forgotLimiter, ForgotPassword.ForgotPassword);
 *   router.post("/reset-password",    otpLimiter,    ResetPassword.ResetPassword);
 *
 * And in app setup, if you're behind a proxy (Render, Railway, Nginx, Cloudflare...):
 *   app.set("trust proxy", 1);
 */