// src/middlewares/optionalSession.ts
import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { eq } from "drizzle-orm";
import { db } from "../db/db.ts";
import { accounts } from "../models/schema.ts";

interface JwtPayload {
  id: string;
}

export async function optionalSession(
  req: Request,
  _res: Response,
  next: NextFunction,
) {
  const header = req.headers.authorization;

  // No header → guest, continue without req.account
  if (!header?.startsWith("Bearer ")) return next();

  const token = header.slice(7).trim();
  if (!token) return next();

  try {
    const payload = jwt.verify(
      token,
      process.env.JWT_SECRET as string,
    ) as JwtPayload;

    const [acc] = await db
      .select({ id: accounts.id })
      .from(accounts)
      .where(eq(accounts.id, payload.id))
      .limit(1);

    if (acc) (req as any).account = acc;
  } catch {
    // Invalid/expired token → just treat as guest. Do NOT block.
  }

  next();
}