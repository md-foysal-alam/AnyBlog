// src/controllers/auth/verifySession.ts
import crypto from "crypto";
import type { Request, Response, NextFunction } from "express";
import { and, eq, gt } from "drizzle-orm";

import appError from "../../utils/appError.ts";
import { db } from "../../db/db.ts";
import { accounts, sessions } from "../../models/schema.ts";

const hashToken = (raw: string) =>
    crypto.createHash("sha256").update(raw).digest("hex");

// FIX: Bearer header ONLY. The old code checked a `sessionToken` cookie first,
// so a stale cookie overrode your valid Bearer token and caused 401 on /me.
const extractToken = (req: Request): string | null => {
    const header = req.headers.authorization;
    if (typeof header === "string" && header.startsWith("Bearer ")) {
        const t = header.slice(7).trim();
        return t.length > 0 ? t : null;
    }
    return null;
};

async function resolve(req: Request) {
    const raw = extractToken(req);
    if (!raw) return null;

    const now = new Date();

    const [session] = await db
        .select({ id: sessions.id, accountId: sessions.accountId })
        .from(sessions)
        .where(and(eq(sessions.tokenHash, hashToken(raw)), gt(sessions.expiresAt, now)))
        .limit(1);

    if (!session) return null;

    const [account] = await db
        .select({
            id            : accounts.id,
            email         : accounts.email,
            username      : accounts.username,
            displayName   : accounts.displayName,
            avatarUrl     : accounts.avatarUrl,
            bio           : accounts.bio,
            websiteUrl    : accounts.websiteUrl,
            twitterUrl    : accounts.twitterUrl,
            githubUrl     : accounts.githubUrl,
            linkedinUrl   : accounts.linkedinUrl,
            emailVerified : accounts.emailVerified,
        })
        .from(accounts)
        .where(eq(accounts.id, session.accountId))
        .limit(1);

    return account ? { account, sessionId: session.id } : null;
}

/** Hard auth: 401 if no valid token */
const verify = async (req: Request, _res: Response, next: NextFunction) => {
    try {
        const result = await resolve(req);
        if (!result) throw new appError("Unauthorized.", 401);
        (req as any).account   = result.account;
        (req as any).sessionId = result.sessionId;
        next();
    } catch (err) {
        next(err);
    }
};

/** Soft auth: sets req.account if token valid, else continues anonymous */
export const optionalSession = async (req: Request, _res: Response, next: NextFunction) => {
    try {
        const result = await resolve(req);
        if (result) {
            (req as any).account   = result.account;
            (req as any).sessionId = result.sessionId;
        }
        next();
    } catch (err) {
        next(err);
    }
};

export default verify;