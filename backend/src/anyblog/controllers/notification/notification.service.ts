// Copyright 2026 Foysal Alam Rohan
// Licensed under the Apache License, Version 2.0
// http://www.apache.org/licenses/LICENSE-2.0

import { and, desc, eq, isNull, lt, sql } from "drizzle-orm";
import appError from "../../utils/appError.ts";
import { db } from "../../db/db.ts";
import {
    accounts,
    comments,
    follows,
    notifications,
    postReactions,
    posts,
} from "../../models/schema.ts";

// Either the shared db or a transaction handle, so callers can notify atomically.
type Executor =
    | typeof db
    | Parameters<Parameters<typeof db.transaction>[0]>[0];

export type NotificationType = "reaction" | "comment" | "reply" | "follow";

type CreateNotificationInput = {
    recipientId: string;
    actorId: string;
    type: NotificationType;
    postId?: string | null;
    commentId?: string | null;
};

type ListOptions = {
    limit?: number;
    before?: string;
};

type CreateCommentInput = {
    postId: string;
    accountId: string;
    content: string;
    parentId?: string | null;
};

const COMMENT_PREVIEW_LENGTH = 120;

/* ============================================================
   NOTIFICATION SERVICE
   ============================================================ */

class NotificationService {
    /**
     * Used by ReactionService, CommentService and FollowService.
     * Never notifies a user about their own action. Duplicate reactions
     * and follows are ignored by the partial unique indexes.
     */
    public async create(
        input: CreateNotificationInput,
        executor: Executor = db,
    ) {
        if (input.recipientId === input.actorId) {
            return null;
        }

        const [created] = await executor
            .insert(notifications)
            .values({
                recipientId: input.recipientId,
                actorId: input.actorId,
                type: input.type,
                postId: input.postId ?? null,
                commentId: input.commentId ?? null,
            })
            .onConflictDoNothing()
            .returning();

        return created ?? null;
    }

    /** Called on unlike so the notification does not linger. */
    public async removeReaction(
        postId: string,
        actorId: string,
        executor: Executor = db,
    ) {
        await executor
            .delete(notifications)
            .where(
                and(
                    eq(notifications.type, "reaction"),
                    eq(notifications.postId, postId),
                    eq(notifications.actorId, actorId),
                ),
            );
    }

    /** Called on unfollow. */
    public async removeFollow(
        recipientId: string,
        actorId: string,
        executor: Executor = db,
    ) {
        await executor
            .delete(notifications)
            .where(
                and(
                    eq(notifications.type, "follow"),
                    eq(notifications.recipientId, recipientId),
                    eq(notifications.actorId, actorId),
                ),
            );
    }

    public async getNotifications(recipientId: string, options: ListOptions) {
        const limit = Math.min(Math.max(Number(options.limit) || 20, 1), 50);

        const conditions = [eq(notifications.recipientId, recipientId)];

        if (options.before) {
            const before = new Date(options.before);
            if (Number.isNaN(before.getTime())) {
                throw new appError("Invalid cursor.", 400);
            }
            conditions.push(lt(notifications.createdAt, before));
        }

        const rows = await db.query.notifications.findMany({
            where: and(...conditions),
            orderBy: [desc(notifications.createdAt)],
            limit: limit + 1,
            with: {
                actor: {
                    columns: {
                        id: true,
                        username: true,
                        displayName: true,
                        avatarUrl: true,
                    },
                },
                post: {
                    columns: { id: true, title: true, slug: true },
                    with: {
                        author: { columns: { username: true } },
                    },
                },
                comment: {
                    columns: { id: true, content: true },
                },
            },
        });

        const hasMore = rows.length > limit;
        const page = hasMore ? rows.slice(0, limit) : rows;

        const items = page.map((row) => ({
            id: row.id,
            type: row.type,
            read: row.readAt !== null,
            readAt: row.readAt,
            createdAt: row.createdAt,
            actor: row.actor,
            post: row.post,
            comment: row.comment
                ? {
                      id: row.comment.id,
                      preview: row.comment.content.slice(
                          0,
                          COMMENT_PREVIEW_LENGTH,
                      ),
                  }
                : null,
        }));

        return {
            items,
            nextCursor: hasMore
                ? page[page.length - 1].createdAt.toISOString()
                : null,
        };
    }

    public async getUnreadCount(recipientId: string) {
        const [{ count }] = await db
            .select({ count: sql<number>`count(*)::int` })
            .from(notifications)
            .where(
                and(
                    eq(notifications.recipientId, recipientId),
                    isNull(notifications.readAt),
                ),
            );

        return { unreadCount: count };
    }

    public async markAsRead(notificationId: string, recipientId: string) {
        const [updated] = await db
            .update(notifications)
            .set({ readAt: sql`coalesce(${notifications.readAt}, now())` })
            .where(
                and(
                    eq(notifications.id, notificationId),
                    eq(notifications.recipientId, recipientId),
                ),
            )
            .returning({ id: notifications.id });

        if (!updated) {
            throw new appError("Notification not found.", 404);
        }

        return { id: updated.id };
    }

    public async markAllAsRead(recipientId: string) {
        const updated = await db
            .update(notifications)
            .set({ readAt: new Date() })
            .where(
                and(
                    eq(notifications.recipientId, recipientId),
                    isNull(notifications.readAt),
                ),
            )
            .returning({ id: notifications.id });

        return { updated: updated.length };
    }

    public async deleteNotification(
        notificationId: string,
        recipientId: string,
    ) {
        const [deleted] = await db
            .delete(notifications)
            .where(
                and(
                    eq(notifications.id, notificationId),
                    eq(notifications.recipientId, recipientId),
                ),
            )
            .returning({ id: notifications.id });

        if (!deleted) {
            throw new appError("Notification not found.", 404);
        }

        return { id: deleted.id };
    }
}

/* ============================================================
   REACTION SERVICE
   ============================================================ */

class ReactionService {
    /**
     * Toggle a like on a post.
     *  - Inserting a reaction → creates a "reaction" notification for the post author.
     *  - Deleting a reaction  → removes the matching notification.
     * Both steps run inside one transaction so the tables never diverge.
     */
    public async toggle(postId: string, accountId: string) {
        return await db.transaction(async (trx) => {
            // 1. Load the post so we know who to notify.
            const post = await trx.query.posts.findFirst({
                where: eq(posts.id, postId),
                columns: { id: true, authorId: true },
            });

            if (!post) {
                throw new appError("Post not found.", 404);
            }

            // 2. Is there already a reaction from this user?
            const existing = await trx.query.postReactions.findFirst({
                where: and(
                    eq(postReactions.postId, postId),
                    eq(postReactions.accountId, accountId),
                ),
                columns: { id: true },
            });

            if (existing) {
                // ── UNLIKE ─────────────────────────────────────────
                await trx
                    .delete(postReactions)
                    .where(eq(postReactions.id, existing.id));

                await notificationService.removeReaction(
                    postId,
                    accountId,
                    trx,
                );

                return { liked: false };
            }

            // ── LIKE ───────────────────────────────────────────────
            await trx
                .insert(postReactions)
                .values({ postId, accountId })
                .onConflictDoNothing();

            // create() silently skips self-notifications.
            await notificationService.create(
                {
                    recipientId: post.authorId,
                    actorId: accountId,
                    type: "reaction",
                    postId,
                },
                trx,
            );

            return { liked: true };
        });
    }
}

/* ============================================================
   COMMENT SERVICE
   ============================================================ */

class CommentService {
    /**
     * Create a top-level comment or a reply.
     *  - Top-level → notifies the post author with type "comment".
     *  - Reply     → notifies the parent comment's author with type "reply".
     * Self-notifications are filtered inside NotificationService.create().
     */
    public async create(input: CreateCommentInput) {
        const { postId, accountId, content, parentId = null } = input;

        return await db.transaction(async (trx) => {
            // 1. Verify the post and capture its author.
            const post = await trx.query.posts.findFirst({
                where: eq(posts.id, postId),
                columns: { id: true, authorId: true },
            });

            if (!post) {
                throw new appError("Post not found.", 404);
            }

            // 2. If this is a reply, verify the parent belongs to the same post.
            let parentAuthorId: string | null = null;

            if (parentId) {
                const parent = await trx.query.comments.findFirst({
                    where: eq(comments.id, parentId),
                    columns: { id: true, postId: true, authorId: true },
                });

                if (!parent || parent.postId !== postId) {
                    throw new appError("Parent comment not found.", 404);
                }

                parentAuthorId = parent.authorId;
            }

            // 3. Insert the comment.
            const [comment] = await trx
                .insert(comments)
                .values({
                    postId,
                    authorId: accountId,
                    parentId,
                    content,
                })
                .returning();

            // 4. Fire the notification.
            await notificationService.create(
                {
                    recipientId: parentId ? parentAuthorId! : post.authorId,
                    actorId: accountId,
                    type: parentId ? "reply" : "comment",
                    postId,
                    commentId: comment.id,
                },
                trx,
            );

            return comment;
        });
    }
}

/* ============================================================
   FOLLOW SERVICE
   ============================================================ */

class FollowService {
    public async follow(followerId: string, followingId: string) {
        if (followerId === followingId) {
            throw new appError("You cannot follow yourself.", 400);
        }

        return await db.transaction(async (trx) => {
            const target = await trx.query.accounts.findFirst({
                where: eq(accounts.id, followingId),
                columns: { id: true },
            });

            if (!target) {
                throw new appError("User not found.", 404);
            }

            const [row] = await trx
                .insert(follows)
                .values({ followerId, followingId })
                .onConflictDoNothing()
                .returning();

            // Only notify on an *actual* new follow.
            if (row) {
                await notificationService.create(
                    {
                        recipientId: followingId,
                        actorId: followerId,
                        type: "follow",
                    },
                    trx,
                );
            }

            return { following: true };
        });
    }

    public async unfollow(followerId: string, followingId: string) {
        return await db.transaction(async (trx) => {
            const [deleted] = await trx
                .delete(follows)
                .where(
                    and(
                        eq(follows.followerId, followerId),
                        eq(follows.followingId, followingId),
                    ),
                )
                .returning();

            if (deleted) {
                await notificationService.removeFollow(
                    followingId,
                    followerId,
                    trx,
                );
            }

            return { following: false };
        });
    }
}

/* ============================================================
   EXPORTS
   ============================================================ */

export const notificationService = new NotificationService();
export const reactionService = new ReactionService();
export const commentService = new CommentService();
export const followService = new FollowService();

// Keep a default export of the notification service for backwards
// compatibility with any existing `import NotificationService from ...`.
export default notificationService;