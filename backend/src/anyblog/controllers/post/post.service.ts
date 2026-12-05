// Copyright 2026 Foysal Alam Rohan
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

import { and, desc, eq, inArray, or, sql } from "drizzle-orm";
import appError from "../../utils/appError.ts";
import { createPostSlug } from "../../utils/postSlug.ts";
import { db } from "../../db/db.ts";
import { follows, media, postReactions, posts } from "../../models/schema.ts";
import type { CreatePostInput, UpdatePostInput } from "../../types/types.ts";

type UpdatePostWithImage = UpdatePostInput & {
    removeImage?: boolean;
};

type PostVoteFields = {
    likeCount: number;
    likedByMe: boolean;
};

const withVoteFields = <T extends PostVoteFields>(post: T) => ({
    ...post,
    voteCount: post.likeCount,
    upvotedByMe: post.likedByMe,
});

class PostService {
    public async createPost(authorId: string, input: CreatePostInput) {
        const title = String(input.title ?? "").trim();
        const content = String(input.content ?? "").trim();
        const status = input.status === "published" ? "published" : "draft";

        // if (!title || !content) {
        //   throw new appError("title and content are required.", 400);
        // }

        const now = new Date();
        const publishedAt = status === "published" ? now : null;
        const slug = createPostSlug(title);

        return db.transaction(async (tx) => {
            const [post] = await tx
                .insert(posts)
                .values({
                    authorId,
                    title,
                    slug,
                    content,
                    status,
                    publishedAt,
                    createdAt: now,
                    updatedAt: now,
                })
                .returning();

            if (input.imageUrl) {
                await tx.insert(media).values({
                    postId: post.id,
                    type: "photo",
                    url: input.imageUrl,
                });
            }

            return post;
        });
    }

    public async updatePost(
        postId: string,
        authorId: string,
        input: UpdatePostWithImage,
    ) {
        const [existing] = await db
            .select()
            .from(posts)
            .where(eq(posts.id, postId))
            .limit(1);

        if (!existing) {
            throw new appError("Post not found.", 404);
        }

        if (existing.authorId !== authorId) {
            throw new appError("Not authorized to edit this post.", 403);
        }

        const now = new Date();
        const patch: Record<string, unknown> = { updatedAt: now };

        if (input.title !== undefined) {
            const title = String(input.title).trim();
            if (!title) {
                throw new appError("Title cannot be empty.", 400);
            }
            patch.title = title;
        }

        if (input.content !== undefined) {
            const content = String(input.content).trim();
            // if (!content) {
            //     throw new appError("Content cannot be empty.", 400);
            // }
            patch.content = content;
        }

        if (input.status === "draft" || input.status === "published") {
            patch.status = input.status;
            if (input.status === "published" && !existing.publishedAt) {
                patch.publishedAt = now;
            }
        }

        return db.transaction(async (tx) => {
            const [updated] = await tx
                .update(posts)
                .set(patch)
                .where(eq(posts.id, postId))
                .returning();

            // Image handling: remove previous media and optionally add the new image.
            if (input.removeImage || input.imageUrl) {
                await tx.delete(media).where(eq(media.postId, postId));

                if (input.imageUrl) {
                    await tx.insert(media).values({
                        postId,
                        type: "photo",
                        url: input.imageUrl,
                    });
                }
            }

            return updated;
        });
    }

    public async deletePost(postId: string, authorId: string) {
        const [existing] = await db
            .select({ id: posts.id, authorId: posts.authorId })
            .from(posts)
            .where(eq(posts.id, postId))
            .limit(1);

        if (!existing) {
            throw new appError("Post not found.", 404);
        }

        if (existing.authorId !== authorId) {
            throw new appError("Not authorized to delete this post.", 403);
        }

        // Related media, comments, and reactions are removed by ON DELETE CASCADE.
        await db.delete(posts).where(eq(posts.id, postId));
        return { id: postId };
    }

    public async getFeed(currentUserId?: string) {
        const feed = await db.query.posts.findMany({
            where: eq(posts.status, "published"),
            orderBy: [desc(posts.createdAt)],
            with: {
                author: {
                    columns: {
                        id: true,
                        username: true,
                        displayName: true,
                        avatarUrl: true,
                    },
                },
                media: true,
            },
            extras: {
                commentCount: sql<number>`(
          select count(*)::int
          from "comments"
          where "comments"."post_id" = "posts"."id"
        )`.as("comment_count"),

                likeCount: sql<number>`(
          select count(*)::int
          from "post_reactions"
          where "post_reactions"."post_id" = "posts"."id"
        )`.as("like_count"),

                likedByMe: currentUserId
                    ? sql<boolean>`exists(
              select 1
              from "post_reactions"
              where "post_reactions"."post_id" = "posts"."id"
                and "post_reactions"."account_id" = ${currentUserId}
            )`.as("liked_by_me")
                    : sql<boolean>`false`.as("liked_by_me"),
            },
        });

        const feedWithVotes = feed.map(withVoteFields);
        if (!currentUserId) return feedWithVotes;
        const authorIds = [...new Set(feed.map((post) => post.author.id))];
        if (authorIds.length === 0) return feedWithVotes;

        const following = await db
            .select({ followingId: follows.followingId })
            .from(follows)
            .where(
                and(
                    eq(follows.followerId, currentUserId),
                    inArray(follows.followingId, authorIds),
                ),
            );
        const followingIds = new Set(following.map((row) => row.followingId));

        return feedWithVotes.map((post) => ({
            ...post,
            author: {
                ...post.author,
                isFollowing: followingIds.has(post.author.id),
            },
        }));
    }

    public async getPostById(postId: string, currentUserId?: string) {
        const post = await db.query.posts.findFirst({
            where: and(
                eq(posts.id, postId),
                currentUserId
                    ? or(
                          eq(posts.status, "published"),
                          eq(posts.authorId, currentUserId),
                      )
                    : eq(posts.status, "published"),
            ),
            with: {
                author: {
                    columns: {
                        id: true,
                        username: true,
                        displayName: true,
                        avatarUrl: true,
                    },
                },
                media: true,
            },
            extras: {
                commentCount: sql<number>`(
          select count(*)::int
          from "comments"
          where "comments"."post_id" = "posts"."id"
        )`.as("comment_count"),

                likeCount: sql<number>`(
          select count(*)::int
          from "post_reactions"
          where "post_reactions"."post_id" = "posts"."id"
        )`.as("like_count"),

                likedByMe: currentUserId
                    ? sql<boolean>`exists(
              select 1
              from "post_reactions"
              where "post_reactions"."post_id" = "posts"."id"
                and "post_reactions"."account_id" = ${currentUserId}
            )`.as("liked_by_me")
                    : sql<boolean>`false`.as("liked_by_me"),
            },
        });

        if (!post) {
            throw new appError("Post not found.", 404);
        }

        return withVoteFields(post);
    }

    /** Loads a post by its public, UUID-free URL slug. */
    public async getPostBySlug(slug: string, currentUserId?: string) {
        const post = await db.query.posts.findFirst({
            where: and(
                eq(posts.slug, slug),
                currentUserId
                    ? or(
                          eq(posts.status, "published"),
                          eq(posts.authorId, currentUserId),
                      )
                    : eq(posts.status, "published"),
            ),
            with: {
                author: {
                    columns: {
                        id: true,
                        username: true,
                        displayName: true,
                        avatarUrl: true,
                    },
                },
                media: true,
            },
            extras: {
                commentCount: sql<number>`(
          select count(*)::int
          from "comments"
          where "comments"."post_id" = "posts"."id"
        )`.as("comment_count"),

                likeCount: sql<number>`(
          select count(*)::int
          from "post_reactions"
          where "post_reactions"."post_id" = "posts"."id"
        )`.as("like_count"),

                likedByMe: currentUserId
                    ? sql<boolean>`exists(
              select 1
              from "post_reactions"
              where "post_reactions"."post_id" = "posts"."id"
                and "post_reactions"."account_id" = ${currentUserId}
            )`.as("liked_by_me")
                    : sql<boolean>`false`.as("liked_by_me"),
            },
        });

        if (!post) {
            throw new appError("Post not found.", 404);
        }

        return withVoteFields(post);
    }

    public async toggleReaction(postId: string, accountId: string) {
        const [post] = await db
            .select({ id: posts.id })
            .from(posts)
            .where(eq(posts.id, postId))
            .limit(1);

        if (!post) {
            throw new appError("Post not found.", 404);
        }

        return db.transaction(async (tx) => {
            const [existing] = await tx
                .select({ id: postReactions.id })
                .from(postReactions)
                .where(
                    and(
                        eq(postReactions.postId, postId),
                        eq(postReactions.accountId, accountId),
                    ),
                )
                .limit(1);

            if (existing) {
                await tx
                    .delete(postReactions)
                    .where(eq(postReactions.id, existing.id));
            } else {
                await tx.insert(postReactions).values({ postId, accountId });
            }

            const [{ count }] = await tx
                .select({ count: sql<number>`count(*)::int` })
                .from(postReactions)
                .where(eq(postReactions.postId, postId));

            return {
                liked: !existing,
                likeCount: count,
                upvoted: !existing,
                voteCount: count,
            };
        });
    }
}

export default new PostService();
