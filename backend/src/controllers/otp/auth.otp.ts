// src/controllers/otp/auth.otp.ts
import crypto from "crypto";
import { and, eq, gt, lt, sql } from "drizzle-orm";

import appError from "../../utils/appError.ts";
import { db } from "../../db/db.ts";
import { otpCodes } from "../../models/schema.ts";

export type OtpPurpose = "signin" | "password_reset";

const OTP_TTL_MS      = 10 * 60 * 1000;
const RESEND_AFTER_MS = 60 * 1000;
const MAX_ATTEMPTS    = 5;

// FIX: validate at import time (boot), not per request.
const SECRET = process.env.OTP_SECRET;
if (!SECRET) throw new Error("OTP_SECRET must be set.");

class AuthOtp {

    private hashCode(accountId: string, purpose: OtpPurpose, otp: string): string {
        return crypto
            .createHmac("sha256", SECRET as string)
            .update(`${accountId}:${purpose}:${otp}`)
            .digest("hex");
    }

    public async issue(accountId: string, purpose: OtpPurpose) {
        const now       = new Date();
        const otp       = crypto.randomInt(0, 1_000_000).toString().padStart(6, "0");
        const expiresAt = new Date(now.getTime() + OTP_TTL_MS);
        const codeHash  = this.hashCode(accountId, purpose, otp);

        return await db.transaction(async (tx) => {
            const [existing] = await tx
                .select({ createdAt: otpCodes.createdAt })
                .from(otpCodes)
                .where(and(eq(otpCodes.accountId, accountId), eq(otpCodes.purpose, purpose)))
                .limit(1);

            if (existing && now.getTime() - existing.createdAt.getTime() < RESEND_AFTER_MS)
                return null;

            await tx
                .insert(otpCodes)
                .values({ accountId, purpose, codeHash, attempts: 0, expiresAt, createdAt: now })
                .onConflictDoUpdate({
                    target : [otpCodes.accountId, otpCodes.purpose],
                    set    : { codeHash, attempts: 0, expiresAt, createdAt: now },
                });

            return { otp, expiresAt };
        });
    }

    public async revoke(accountId: string, purpose: OtpPurpose): Promise<void> {
        await db
            .delete(otpCodes)
            .where(and(eq(otpCodes.accountId, accountId), eq(otpCodes.purpose, purpose)));
    }

    /**
     * FIX: the attempt counter is incremented ATOMICALLY in the same statement
     * that checks it. Parallel guesses can no longer all read attempts = 0.
     */
    public async verifyAndConsume(accountId: string, purpose: OtpPurpose, otp: string): Promise<void> {
        const normalizedOtp = String(otp ?? "").trim();
        if (!/^\d{6}$/.test(normalizedOtp))
            throw new appError("Invalid or expired code.", 401);

        const [row] = await db
            .update(otpCodes)
            .set({ attempts: sql`${otpCodes.attempts} + 1` })
            .where(
                and(
                    eq(otpCodes.accountId, accountId),
                    eq(otpCodes.purpose, purpose),
                    lt(otpCodes.attempts, MAX_ATTEMPTS),
                    gt(otpCodes.expiresAt, new Date()),
                ),
            )
            .returning();

        // no row => none issued, expired, or attempts exhausted
        if (!row) throw new appError("Invalid or expired code.", 401);

        const given    = Buffer.from(this.hashCode(accountId, purpose, normalizedOtp));
        const expected = Buffer.from(row.codeHash);
        const matches  = given.length === expected.length && crypto.timingSafeEqual(given, expected);

        if (!matches) {
            // row.attempts is the value AFTER the increment
            if (row.attempts >= MAX_ATTEMPTS) {
                await this.revoke(accountId, purpose);
                throw new appError("Too many wrong attempts. Please request a new code.", 429);
            }
            throw new appError("Invalid or expired code.", 401);
        }

        // single-use: only one concurrent request can delete the row
        const consumed = await db
            .delete(otpCodes)
            .where(and(eq(otpCodes.id, row.id), eq(otpCodes.codeHash, row.codeHash)))
            .returning({ id: otpCodes.id });

        if (consumed.length === 0)
            throw new appError("Invalid or expired code.", 401);
    }
}

export default new AuthOtp();