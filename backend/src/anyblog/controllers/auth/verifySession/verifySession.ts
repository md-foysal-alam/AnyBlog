import crypto from "crypto";
import type { Request, Response, NextFunction } from "express";
import { and, eq, gt } from "drizzle-orm";

import appError from "../../../utils/appError.ts";
import { db } from "../../../db/db.ts";
import { accounts, sessions } from "../../../models/schema.ts";

const hashToken = (raw: string) =>
    crypto.createHash("sha256").update(raw).digest("hex");

// Bearer header ONLY (a stale cookie used to override the valid token)
const extractToken = (req: Request): string | null => {
    const header = req.headers.authorization;
    if (typeof header === "string" && header.startsWith("Bearer ")) {
        const t = header.slice(7).trim();
        return t.length > 0 ? t : null;
    }
    return null;
};

// ONE query (sessions JOIN accounts) instead of two sequential ones.
async function resolve(req: Request) {
    const raw = extractToken(req);
    if (!raw) return null;

    const [row] = await db
        .select({
            sessionId     : sessions.id,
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
        .from(sessions)
        .innerJoin(accounts, eq(accounts.id, sessions.accountId))
        .where(and(eq(sessions.tokenHash, hashToken(raw)), gt(sessions.expiresAt, new Date())))
        .limit(1);

    if (!row) return null;

    const { sessionId, ...account } = row;
    return { account, sessionId };
}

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