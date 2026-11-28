// src/routes/auth.routes.ts
import { Router } from "express";

import Signup            from "../controllers/auth/auth.signup.ts";
import Signin            from "../controllers/auth/auth.signin.ts";
import VerifySigninOtp   from "../controllers/auth/auth.verifySigninOtp.ts";
import Logout            from "../controllers/auth/auth.logout.ts";
import VerifyEmail       from "../controllers/auth/auth.verifyEmail.ts";
import ForgotPassword    from "../controllers/auth/auth.forgotpass.ts";
import ResetPassword     from "../controllers/auth/auth.resetpass.ts";
import Me                from "../controllers/auth/auth.me.ts";
import VerifySession     from "../controllers/auth/auth.verifySession.ts";

const router = Router();

// Public
router.post("/signup",           Signup.AuthSignup);
router.post("/signin",           Signin.Signin);               // Step 1
router.post("/signin/verify",    VerifySigninOtp.VerifySigninOtp); // Step 2
router.post("/logout",           Logout.AuthLogout);
router.get ("/verify-email",     VerifyEmail.AuthVerifyEmail);
router.post("/verify-email",     VerifyEmail.AuthVerifyEmail);
router.post("/forgot-password",  ForgotPassword.ForgotPassword);
router.post("/reset-password",   ResetPassword.ResetPassword);

// Protected
router.get ("/me", VerifySession.AuthVerifySession, Me.AuthMe);

export default router;