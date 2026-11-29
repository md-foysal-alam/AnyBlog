import { eq, and, desc } from "drizzle-orm";
import appError from "../../utils/appError.ts";
import { db } from "../../db/db.ts";
import { accounts, posts } from "../../models/schema.ts";

class UserPublicService {
    public async getByUsername(username: string, currentUserId?: string) {
        const handle = String(username ?? "").trim();
        if (!handle) throw new appError("Username is required.", 400);

        // Query 1: account. Signup stores usernames lowercase, so an exact match
        // on the lowercased handle uses the existing unique index on username.
        const [account] = await db
            .select({
                id          : accounts.id,
                username    : accounts.username,
                displayName : accounts.displayName,
                avatarUrl   : accounts.avatarUrl,
                bio         : accounts.bio,
                websiteUrl  : accounts.websiteUrl,
                twitterUrl  : accounts.twitterUrl,
                githubUrl   : accounts.githubUrl,
                linkedinUrl : accounts.linkedinUrl,
                createdAt   : accounts.createdAt,
            })
            .from(accounts)
            .where(eq(accounts.username, handle.toLowerCase()))
            .limit(1);

        if (!account) throw new appError("User not found.", 404);

        const isOwner = Boolean(currentUserId) && currentUserId === account.id;

        const visibleWhere = isOwner
            ? eq(posts.authorId, account.id)
            : and(eq(posts.authorId, account.id), eq(posts.status, "published"));

        // Query 2: posts. Stats are derived from this list (no 3rd query).
        const userPosts = await db
            .select({
                id          : posts.id,
                title       : posts.title,
                status      : posts.status,
                publishedAt : posts.publishedAt,
                createdAt   : posts.createdAt,
            })
            .from(posts)
            .where(visibleWhere)
            .orderBy(desc(posts.createdAt));

        const publishedPosts = userPosts.filter((p) => p.status === "published").length;

        return {
            account,
            stats: {
                totalPosts     : userPosts.length,
                publishedPosts,
                draftPosts     : isOwner ? userPosts.length - publishedPosts : 0,
            },
            posts: userPosts,
            isOwner,
        };
    }
}

export default new UserPublicService();