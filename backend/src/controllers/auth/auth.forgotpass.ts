// src/controllers/auth/auth.forgotpass.ts
import type { Request, Response } from "express";
import { eq } from "drizzle-orm";

import asyncHandler from "../../utils/asyncHandler.ts";
import appError from "../../utils/appError.ts";
import { db } from "../../db/db.ts";
import { accounts } from "../../models/schema.ts";
import AuthOtp from "../otp/auth.otp.ts";
import Mailer, { maskEmail } from "../../utils/mailer.ts";

class ForgotPassword {
    public ForgotPassword = asyncHandler(async (req: Request, res: Response) => {
        const email = String(req.body?.email ?? "").trim().toLowerCase();

        if (!email) throw new appError("email is required.", 400);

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

        // Don't reveal if email exists
        if (!account) {
            return res.status(200).json({
                success : true,
                message : "If that email exists, a reset code has been sent.",
            });
        }

        const issued = await AuthOtp.issue(account.id, "password_reset");
        if (!issued) {
            throw new appError("Please wait a minute before requesting a new code.", 429);
        }

        try {
            await Mailer.sendPasswordReset(account.email, {
                name: account.displayName || account.username,
                otp: issued.otp,
                expiresAt: issued.expiresAt,
            });
        } catch (err) {
            console.error("Failed to send password reset OTP:", err);
        }

        return res.status(200).json({
            success : true,
            message : "If that email exists, a reset code has been sent.",
            data    : { maskedEmail: maskEmail(account.email) },
        });
    });
}

export default new ForgotPassword();