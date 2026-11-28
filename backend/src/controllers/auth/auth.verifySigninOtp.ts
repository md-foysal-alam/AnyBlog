// src/controllers/auth/auth.verifySigninOtp.ts
import crypto from "crypto";
import type { Request, Response } from "express";
import { eq } from "drizzle-orm";

import asyncHandler from "../../utils/asyncHandler.ts";
import appError from "../../utils/appError.ts";
import { db } from "../../db/db.ts";
import { accounts, sessions } from "../../models/schema.ts";
import AuthOtp from "../otp/auth.otp.ts";

const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

class VerifySigninOtp {
    public VerifySigninOtp = asyncHandler(async (req: Request, res: Response) => {
        const identifier = String(req.body?.identifier ?? "").trim().toLowerCase();
        const otp        = String(req.body?.otp ?? "").trim();

        if (!identifier || !otp)
            throw new appError("identifier and otp are required.", 400);
        if (identifier.length > 254)
            throw new appError("Invalid or expired code.", 401);

        const [account] = await db
            .select({
                id            : accounts.id,
                email         : accounts.email,
                username      : accounts.username,
                displayName   : accounts.displayName,
                avatarUrl     : accounts.avatarUrl,
                emailVerified : accounts.emailVerified,
            })
            .from(accounts)
            .where(
                identifier.includes("@")
                    ? eq(accounts.email, identifier)
                    : eq(accounts.username, identifier),
            )
            .limit(1);

        if (!account) throw new appError("Invalid or expired code.", 401);

        await AuthOtp.verifyAndConsume(account.id, "signin", otp);

        const rawToken  = crypto.randomBytes(32).toString("hex");
        const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
        const now       = new Date();
        const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);

        await db.transaction(async (tx) => {
            await tx.insert(sessions).values({
                accountId : account.id,
                tokenHash,
                userAgent : (req.headers["user-agent"] || "").toString().slice(0, 255) || null,
                ipAddress : req.ip || null,
                expiresAt,
                createdAt : now,
            });

            // FIX: a valid signin OTP proves inbox access, so the email is verified
            if (!account.emailVerified) {
                await tx
                    .update(accounts)
                    .set({ emailVerified: true, updatedAt: now })
                    .where(eq(accounts.id, account.id));
            }
        });

        return res.status(200).json({
            success : true,
            message : "Signed in.",
            data    : {
                token     : rawToken,
                expiresAt,
                account   : {
                    id            : account.id,
                    email         : account.email,
                    username      : account.username,
                    displayName   : account.displayName,
                    avatarUrl     : account.avatarUrl,
                    emailVerified : true,
                },
            },
        });
    });
}

export default new VerifySigninOtp();