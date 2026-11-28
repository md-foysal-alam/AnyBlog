// src/controllers/auth/auth.verifySigninOtp.ts
import crypto from "crypto";
import type { Request, Response } from "express";
import { eq } from "drizzle-orm";

import asyncHandler from "../../utils/asyncHandler.ts";
import appError from "../../utils/appError.ts";
import { db } from "../../db/db.ts";
import { accounts, sessions } from "../../models/schema.ts";
import AuthOtp from "../otp/auth.otp.ts";

class VerifySigninOtp {
    public VerifySigninOtp = asyncHandler(async (req: Request, res: Response) => {
        const identifier = String(req.body?.identifier ?? "").trim().toLowerCase();
        const otp        = String(req.body?.otp ?? "").trim();

        if (!identifier || !otp)
            throw new appError("identifier and otp are required.", 400);

        const [account] = await db
            .select({
                id           : accounts.id,
                email        : accounts.email,
                username     : accounts.username,
                displayName  : accounts.displayName,
                avatarUrl    : accounts.avatarUrl,
                emailVerified: accounts.emailVerified,
            })
            .from(accounts)
            .where(
                identifier.includes("@")
                    ? eq(accounts.email, identifier)
                    : eq(accounts.username, identifier),
            )
            .limit(1);

        if (!account) throw new appError("Invalid or expired code.", 401);

        // Verify OTP (this throws if invalid/expired/too many attempts)
        await AuthOtp.verifyAndConsume(account.id, "signin", otp);

        // Create Session
        const rawToken  = crypto.randomBytes(32).toString("hex");
        const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
        const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days

        await db.insert(sessions).values({
            accountId: account.id,
            tokenHash,
            userAgent: req.headers["user-agent"] || null,
            ipAddress: req.ip || null,
            expiresAt,
            createdAt: new Date(),
        });

        return res.status(200).json({
            success : true,
            message : "Signed in.",
            data    : {
                token   : rawToken, // 👈 frontend saves this
                account : {
                    id            : account.id,
                    email         : account.email,
                    username      : account.username,
                    displayName   : account.displayName,
                    avatarUrl     : account.avatarUrl,
                    emailVerified : account.emailVerified,
                },
            },
        });
    });
}

export default new VerifySigninOtp();