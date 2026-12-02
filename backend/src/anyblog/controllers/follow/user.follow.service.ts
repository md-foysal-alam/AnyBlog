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

import { and, eq, or, sql } from "drizzle-orm";
import appError from "../../utils/appError.ts";
import { db } from "../../db/db.ts";
import { accounts, follows } from "../../models/schema.ts";

class UserFollowService {
    private async findTarget(username: string) {
        const handle = String(username ?? "")
            .trim()
            .toLowerCase();
        if (!handle) throw new appError("Username is required.", 400);

        const [target] = await db
            .select({ id: accounts.id })
            .from(accounts)
            .where(eq(accounts.username, handle))
            .limit(1);

        if (!target) throw new appError("User not found.", 404);
        return target;
    }

    // Current relationship between the viewer and the target, in ONE query.
    private async state(targetId: string, viewerId: string) {
        const [row] = await db
            .select({
                followersCount: sql<number>`count(*) filter (where ${follows.followingId} = ${targetId})::int`,
                isFollowing: sql<boolean>`coalesce(bool_or(${follows.followerId} = ${viewerId} and ${follows.followingId} = ${targetId}), false)`,
                followsYou: sql<boolean>`coalesce(bool_or(${follows.followerId} = ${targetId} and ${follows.followingId} = ${viewerId}), false)`,
            })
            .from(follows)
            .where(
                or(
                    eq(follows.followingId, targetId),
                    and(
                        eq(follows.followerId, targetId),
                        eq(follows.followingId, viewerId),
                    ),
                ),
            );

        return {
            followersCount: row?.followersCount ?? 0,
            isFollowing: Boolean(row?.isFollowing),
            followsYou: Boolean(row?.followsYou),
        };
    }

    // Idempotent: following twice is not an error.
    public async follow(username: string, viewerId: string) {
        const target = await this.findTarget(username);
        if (target.id === viewerId)
            throw new appError("You can't follow yourself.", 400);

        await db
            .insert(follows)
            .values({ followerId: viewerId, followingId: target.id })
            .onConflictDoNothing();

        return this.state(target.id, viewerId);
    }

    // Idempotent: unfollowing someone you don't follow is not an error.
    public async unfollow(username: string, viewerId: string) {
        const target = await this.findTarget(username);
        if (target.id === viewerId)
            throw new appError("You can't unfollow yourself.", 400);

        await db
            .delete(follows)
            .where(
                and(
                    eq(follows.followerId, viewerId),
                    eq(follows.followingId, target.id),
                ),
            );

        return this.state(target.id, viewerId);
    }
}

export default new UserFollowService();
