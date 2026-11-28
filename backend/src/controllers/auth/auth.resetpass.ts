// src/controllers/auth/auth.resetpass.ts
import type { Request, Response } from "express";
import bcrypt from "bcrypt";
import { eq } from "drizzle-orm";

import asyncHandler from "../../utils/asyncHandler.ts";
import appError from "../../utils/appError.ts";
import { db } from "../../db/db.ts";
import { accounts, credentials, sessions } from "../../models/schema.ts";
import AuthOtp from "../otp/auth.otp.ts";

const MIN_PASSWORD_LEN = 8;
const MAX_PASSWORD_LEN = 128;

class ResetPassword {
    public ResetPassword = asyncHandler(async (req: Request, res: Response) => {
        const email       = String(req.body?.email       ?? "").trim().toLowerCase();
        const otp         = String(req.body?.otp         ?? "").trim();
        const newPassword = String(req.body?.newPassword ?? "");

        if (!email || !otp || !newPassword)
            throw new appError("email, otp, and newPassword are required.", 400);
        if (newPassword.length < MIN_PASSWORD_LEN)
            throw new appError("Password must be at least 8 characters.", 400);
        if (newPassword.length > MAX_PASSWORD_LEN)
            throw new appError("Password must be at most 128 characters.", 400);

        const [account] = await db
            .select({ id: accounts.id })
            .from(accounts)
            .where(eq(accounts.email, email))
            .limit(1);

        if (!account) throw new appError("Invalid or expired code.", 401);

        // throws if invalid / expired / too many attempts; deletes the code on success
        await AuthOtp.verifyAndConsume(account.id, "password_reset", otp);

        const passwordHash = await bcrypt.hash(newPassword, 12);
        const now          = new Date();

        // FIX: password update + session wipe + verified flag are one atomic unit
        await db.transaction(async (tx) => {
            const updated = await tx
                .update(credentials)
                .set({ passwordHash, updatedAt: now })
                .where(eq(credentials.accountId, account.id))
                .returning({ id: credentials.id });

            if (updated.length === 0)
                throw new appError("Account has no password credentials.", 400);

            // log out of all devices
            await tx.delete(sessions).where(eq(sessions.accountId, account.id));

            // successfully receiving the code proves inbox ownership
            await tx
                .update(accounts)
                .set({ emailVerified: true, updatedAt: now })
                .where(eq(accounts.id, account.id));
        });

        return res.status(200).json({
            success : true,
            message : "Password reset. Please sign in again.",
        });
    });
}

export default new ResetPassword();