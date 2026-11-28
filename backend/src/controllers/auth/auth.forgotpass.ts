// src/controllers/auth/auth.forgotpass.ts
import type { Request, Response } from "express";
import { eq } from "drizzle-orm";

import asyncHandler from "../../utils/asyncHandler.ts";
import appError from "../../utils/appError.ts";
import { db } from "../../db/db.ts";
import { accounts } from "../../models/schema.ts";
import AuthOtp from "../otp/auth.otp.ts";
import Mailer from "../../utils/mailer.ts";

const GENERIC_RESPONSE = {
    success : true,
    message : "If that email exists, a reset code has been sent.",
};

class ForgotPassword {
    public ForgotPassword = asyncHandler(async (req: Request, res: Response) => {
        const email = String(req.body?.email ?? "").trim().toLowerCase();

        if (!email || email.length > 254) throw new appError("email is required.", 400);

        const [account] = await db
            .select({
                id          : accounts.id,
                email       : accounts.email,
                username    : accounts.username,
                displayName : accounts.displayName,
            })
            .from(accounts)
            .where(eq(accounts.email, email))
            .limit(1);

        // FIX: identical response (body AND timing) whether or not the account exists.
        // Work is done in the background; cooldown (429) is swallowed silently;
        // maskedEmail is no longer returned.
        if (account) {
            void (async () => {
                try {
                    const issued = await AuthOtp.issue(account.id, "password_reset");
                    if (!issued) return; // cooldown: silently ignore
                    await Mailer.sendPasswordReset(account.email, {
                        name      : account.displayName || account.username,
                        otp       : issued.otp,
                        expiresAt : issued.expiresAt,
                    });
                } catch (err) {
                    console.error("Failed to send password reset OTP:", err);
                }
            })();
        }

        return res.status(200).json(GENERIC_RESPONSE);
    });
}

export default new ForgotPassword();