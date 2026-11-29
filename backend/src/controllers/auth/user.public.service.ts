import { eq, and, sql, desc } from "drizzle-orm";
import appError from "../../utils/appError.ts";
import { db } from "../../db/db.ts";
import { accounts, posts } from "../../models/schema.ts";

class UserPublicService {
    public async getByUsername(username: string, currentUserId?: string) {
        const handle = String(username ?? "").trim();
        if (!handle) throw new appError("Username is required.", 400);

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
            // case-insensitive: /users/Jane and /users/jane both work
            .where(eq(sql`lower(${accounts.username})`, handle.toLowerCase()))
            .limit(1);

        if (!account) throw new appError("User not found.", 404);

        const isOwner = Boolean(currentUserId) && currentUserId === account.id;

        const visibleWhere = isOwner
            ? eq(posts.authorId, account.id)
            : and(eq(posts.authorId, account.id), eq(posts.status, "published"));

        const [stats] = await db
            .select({
                totalPosts     : sql<number>`count(*)::int`,
                publishedPosts : sql<number>`count(*) filter (where ${posts.status} = 'published')::int`,
                draftPosts     : isOwner
                    ? sql<number>`count(*) filter (where ${posts.status} = 'draft')::int`
                    : sql<number>`0::int`,
            })
            .from(posts)
            .where(visibleWhere);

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

        return {
            account,
            stats  : stats ?? { totalPosts: 0, publishedPosts: 0, draftPosts: 0 },
            posts  : userPosts,
            isOwner,
        };
    }
}

export default new UserPublicService();