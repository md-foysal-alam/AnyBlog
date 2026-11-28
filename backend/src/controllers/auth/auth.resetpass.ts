// src/controllers/auth/auth.resetpass.ts
import type { Request, Response } from "express";
import bcrypt from "bcrypt";
import { eq } from "drizzle-orm";

import asyncHandler from "../../utils/asyncHandler.ts";
import appError from "../../utils/appError.ts";
import { db } from "../../db/db.ts";
import { accounts, credentials, sessions } from "../../models/schema.ts";
import AuthOtp from "../otp/auth.otp.ts";

class ResetPassword {
    public ResetPassword = asyncHandler(async (req: Request, res: Response) => {
        const email       = String(req.body?.email       ?? "").trim().toLowerCase();
        const otp         = String(req.body?.otp         ?? "").trim();
        const newPassword = String(req.body?.newPassword ?? "");

        if (!email || !otp || !newPassword) {
            throw new appError("email, otp, and newPassword are required.", 400);
        }
        if (newPassword.length < 8) {
            throw new appError("Password must be at least 8 characters.", 400);
        }

        const [account] = await db
            .select({ id: accounts.id })
            .from(accounts)
            .where(eq(accounts.email, email))
            .limit(1);

        if (!account) throw new appError("Invalid or expired code.", 401);

        // Verify OTP (deletes code if successful)
        await AuthOtp.verifyAndConsume(account.id, "password_reset", otp);

        // Update Password
        const passwordHash = await bcrypt.hash(newPassword, 12);
        await db
            .update(credentials)
            .set({ passwordHash, updatedAt: new Date() })
            .where(eq(credentials.accountId, account.id));

        // Log out from all devices for security
        await db.delete(sessions).where(eq(sessions.accountId, account.id));

        return res.status(200).json({
            success : true,
            message : "Password reset. Please sign in again.",
        });
    });
}

export default new ResetPassword();