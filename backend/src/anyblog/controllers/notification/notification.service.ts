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

import { and, desc, eq, isNull, lt, sql } from "drizzle-orm";
import appError from "../../utils/appError.ts";
import { db } from "../../db/db.ts";
import { notifications } from "../../models/schema.ts";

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

const COMMENT_PREVIEW_LENGTH = 120;

class NotificationService {
    /**
     * Internal helper used by other services (posts, comments, follows).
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

        // Fetch one extra row to know whether another page exists.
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

export default new NotificationService();