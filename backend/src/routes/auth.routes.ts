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

router.post("/signup",            authLimiter,   Signup.Signup);
router.post("/signin",            authLimiter,   Signin.Signin);
router.post("/signin/verify-otp", otpLimiter,    VerifySigninOtp.VerifySigninOtp);
router.post("/forgot-password",   forgotLimiter, ForgotPassword.ForgotPassword);
router.post("/reset-password",    otpLimiter,    ResetPassword.ResetPassword);
router.post("/verify-email",      VerifyEmail.VerifyEmail);
router.get ("/verify-email",      VerifyEmail.VerifyEmail);

// /me MUST run verifySession first, otherwise req.account is undefined => 401
router.get ("/me",     verifySession, Me.Me);
router.post("/logout", Logout.Logout);

export default router;

