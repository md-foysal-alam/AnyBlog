// Copyright 2026 Foysal Alam Rohan

// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at

//     http://www.apache.org/licenses/LICENSE-2.0

// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

import type { Request, Response } from "express";
import { eq } from "drizzle-orm";

import asyncHandler from "../../../utils/asyncHandler.ts";
import appError from "../../../utils/appError.ts";
import { db } from "../../../db/db.ts";
import { accounts, credentials } from "../../../models/schema.ts";
import AuthOtp from "../otp/auth.otp.ts";
import Mailer from "../../../utils/mailer.ts";

const GENERIC_RESPONSE = {
    success: true,
    message: "If that email exists, a reset code has been sent.",
};

// Floor response time so an attacker can't time-side-channel account existence
// (sending mail is much slower than a not-found lookup).
const MIN_RESPONSE_MS = 300;
const floorDelay = async (startedAt: number) => {
    const elapsed = Date.now() - startedAt;
    if (elapsed < MIN_RESPONSE_MS)
        await new Promise((r) => setTimeout(r, MIN_RESPONSE_MS - elapsed));
};

class AuthForgotPassword {
    public ForgotPassword = asyncHandler(
        async (req: Request, res: Response) => {
            const startedAt = Date.now();
            const email = String(req.body?.email ?? "")
                .trim()
                .toLowerCase();

            if (!email || email.length > 254)
                throw new appError("email is required.", 400);

            const [account] = await db
                .select({
                    id: accounts.id,
                    email: accounts.email,
                    username: accounts.username,
                    displayName: accounts.displayName,
                })
                .from(accounts)
                .where(eq(accounts.email, email))
                .limit(1);

            // CHANGED: only issue + send if the account also has password credentials.
            // OAuth-only accounts have nothing to reset — sending them a code is a
            // dead end and gives them a confusing "invalid code" when they try to use it.
            // Response stays identical either way.
            if (account) {
                try {
                    const [cred] = await db
                        .select({ id: credentials.id })
                        .from(credentials)
                        .where(eq(credentials.accountId, account.id))
                        .limit(1);

                    if (cred) {
                        // CHANGED: await instead of fire-and-forget. On serverless
                        // the function freezes at res.json and the mail never leaves.
                        const issued = await AuthOtp.issue(
                            account.id,
                            "password_reset",
                        );
                        if (issued) {
                            await Mailer.sendPasswordReset(account.email, {
                                name: account.displayName || account.username,
                                otp: issued.otp,
                                expiresAt: issued.expiresAt,
                            });
                        }
                        // issued === null → 60s cooldown, silently skip
                    }
                } catch (err) {
                    console.error("Failed to send password reset OTP:", err);
                }
            }

            await floorDelay(startedAt);
            return res.status(200).json(GENERIC_RESPONSE);
        },
    );
}

export default new AuthForgotPassword();
