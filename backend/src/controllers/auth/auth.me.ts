// src/controllers/auth/auth.me.ts
import type { Request, Response } from "express";
import { eq, desc } from "drizzle-orm";
import asyncHandler from "../../utils/asyncHandler.ts";
import appError from "../../utils/appError.ts";
import { db } from "../../db/db.ts";
import { posts } from "../../models/schema.ts";

class Me {
    public Me = asyncHandler(async (req: Request, res: Response) => {
        // req.account is set by your VerifySession middleware
        const account = req.account;
        if (!account) throw new appError("Unauthorized", 401);

        // Fetch User's Posts
        const myPosts = await db.query.posts.findMany({
            where: eq(posts.authorId, account.id),
            orderBy: [desc(posts.createdAt)],
            with: {
                media: true,
            },
        });

        // Calculate Stats
        const totalPosts = myPosts.length;
        const publishedPosts = myPosts.filter((p) => p.status === "published").length;
        const draftPosts = myPosts.filter((p) => p.status === "draft").length;

        // Return everything the frontend needs
        return res.status(200).json({
            success: true,
            data: {
                account,
                stats: { totalPosts, publishedPosts, draftPosts },
                posts: myPosts,
            },
        });
    });
}

export default new Me();