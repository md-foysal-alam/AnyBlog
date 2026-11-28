// src/routes/auth.routes.ts
// Adjust the import paths/filenames to match your project.
import { Router } from "express";

import verifySession from "../controllers/auth/verifySession.ts";
import { authLimiter, otpLimiter, forgotLimiter } from "../middlewares/rateLimit.ts";

import Signup from "../controllers/auth/signup.ts";
import Signin from "../controllers/auth/auth.signin.ts";
import VerifySigninOtp from "../controllers/auth/auth.verifySigninOtp.ts";
import ForgotPassword from "../controllers/auth/auth.forgotpass.ts";
import ResetPassword from "../controllers/auth/auth.resetpass.ts";
import VerifyEmail from "../controllers/auth/verifyEmail.ts";
import Logout from "../controllers/auth/logout.ts";
import Me from "../controllers/auth/me.ts";

const router = Router();

// public
router.post("/signup",            authLimiter,   Signup.Signup);
router.post("/signin",            authLimiter,   Signin.Signin);
router.post("/signin/verify-otp", otpLimiter,    VerifySigninOtp.VerifySigninOtp);
router.post("/forgot-password",   forgotLimiter, ForgotPassword.ForgotPassword);
router.post("/reset-password",    otpLimiter,    ResetPassword.ResetPassword);
router.post("/verify-email",      VerifyEmail.VerifyEmail);
router.get ("/verify-email",      VerifyEmail.VerifyEmail);

// FIX: /me MUST run verifySession first, otherwise req.account is undefined => 401
router.get ("/me",     verifySession, Me.Me);
router.post("/logout", Logout.Logout); // reads the Bearer token itself

export default router;

/* ------------------------------------------------------------------
 * In your app/server file (CORS must allow the Authorization header):
 *
 *   import cors from "cors";
 *
 *   app.set("trust proxy", 1);
 *   app.use(cors({
 *     origin: process.env.CLIENT_URL || "http://localhost:5173",
 *     methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
 *     allowedHeaders: ["Content-Type", "Authorization"],
 *   }));
 *   app.use(express.json());
 *   app.use("/anyblog", authRoutes);   // => http://localhost:5000/anyblog/me
 * ------------------------------------------------------------------ */