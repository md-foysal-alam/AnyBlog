// src/controllers/auth/auth.signin.ts
import type { Request, Response } from "express";
import bcrypt from "bcrypt";
import { eq } from "drizzle-orm";

import asyncHandler from "../../utils/asyncHandler.ts";
import appError from "../../utils/appError.ts";
import { db } from "../../db/db.ts";
import { accounts, credentials } from "../../models/schema.ts";
import AuthOtp from "../otp/auth.otp.ts"; // 👈 Your OTP file path
import Mailer, { maskEmail } from "../../utils/mailer.ts"; // 👈 Your mailer path

class Signin {
    public Signin = asyncHandler(async (req: Request, res: Response) => {
        const identifier = String(req.body?.identifier ?? "").trim().toLowerCase();
        const password   = String(req.body?.password ?? "");

        if (!identifier || !password)
            throw new appError("identifier and password are required.", 400);

        const [account] = await db
            .select({
                id           : accounts.id,
                email        : accounts.email,
                username     : accounts.username,
                displayName  : accounts.displayName,
                passwordHash : credentials.passwordHash,
            })
            .from(accounts)
            .leftJoin(credentials, eq(credentials.accountId, accounts.id))
            .where(
                identifier.includes("@")
                    ? eq(accounts.email, identifier)
                    : eq(accounts.username, identifier),
            )
            .limit(1);

        if (!account || !account.passwordHash) {
            throw new appError("Invalid credentials.", 401);
        }

        const ok = await bcrypt.compare(password, account.passwordHash);
        if (!ok) throw new appError("Invalid credentials.", 401);

        // Generate OTP
        const issued = await AuthOtp.issue(account.id, "signin");
        if (!issued) {
            throw new appError("Please wait a minute before requesting a new code.", 429);
        }

        // Send Email
        try {
            await Mailer.sendSigninOtp(account.email, {
                name: account.displayName || account.username,
                otp: issued.otp,
                expiresAt: issued.expiresAt,
            });
        } catch (err) {
            console.error("Failed to send signin OTP:", err);
        }

        return res.status(200).json({
            success     : true,
            message     : "OTP sent to your email.",
            data        : {
                otpRequired : true,
                identifier  : account.username,
                maskedEmail : maskEmail(account.email),
            },
        });
    });
}

export default new Signin();