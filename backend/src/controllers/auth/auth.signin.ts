// src/controllers/auth/auth.signin.ts
import type { Request, Response } from "express";
import bcrypt from "bcrypt";
import { eq } from "drizzle-orm";

import asyncHandler from "../../utils/asyncHandler.ts";
import appError from "../../utils/appError.ts";
import { db } from "../../db/db.ts";
import { accounts, credentials } from "../../models/schema.ts";
import AuthOtp from "../otp/auth.otp.ts";
import Mailer, { maskEmail } from "../../utils/mailer.ts";

const MAX_PASSWORD_LEN = 128;

// FIX: compare against a dummy hash when the account doesn't exist,
// so response time doesn't reveal whether an account exists.
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 12);

class Signin {
    public Signin = asyncHandler(async (req: Request, res: Response) => {
        const identifier = String(req.body?.identifier ?? "").trim().toLowerCase();
        const password   = String(req.body?.password ?? "");

        if (!identifier || !password)
            throw new appError("identifier and password are required.", 400);
        if (password.length > MAX_PASSWORD_LEN || identifier.length > 254)
            throw new appError("Invalid credentials.", 401);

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

        const ok = await bcrypt.compare(password, account?.passwordHash ?? DUMMY_HASH);
        if (!account || !account.passwordHash || !ok)
            throw new appError("Invalid credentials.", 401);

        const issued = await AuthOtp.issue(account.id, "signin");
        if (!issued)
            throw new appError("Please wait a minute before requesting a new code.", 429);

        try {
            await Mailer.sendSigninOtp(account.email, {
                name      : account.displayName || account.username,
                otp       : issued.otp,
                expiresAt : issued.expiresAt,
            });
        } catch (err) {
            // mailer now really throws on failure: don't tell the user a code was sent
            console.error("Failed to send signin OTP:", err);
            await AuthOtp.revoke(account.id, "signin");
            throw new appError("Couldn't send the code. Please try again.", 502);
        }

        return res.status(200).json({
            success : true,
            message : "OTP sent to your email.",
            data    : {
                otpRequired : true,
                identifier  : account.username,
                maskedEmail : maskEmail(account.email),
            },
        });
    });
}

export default new Signin();