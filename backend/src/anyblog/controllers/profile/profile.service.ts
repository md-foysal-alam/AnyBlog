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

import { eq } from "drizzle-orm";
import appError from "../../utils/appError.ts";
import { db } from "../../db/db.ts";
import { accounts } from "../../models/schema.ts";
import type { UpdateProfileInput } from "../../types/types.ts";

class ProfileService {
    public async updateProfile(accountId: string, input: UpdateProfileInput) {
        const now = new Date();

        const [updated] = await db
            .update(accounts)
            .set({
                displayName: input.displayName?.trim(),
                bio: input.bio?.trim(),
                avatarUrl: input.avatarUrl,
                websiteUrl: input.websiteUrl?.trim(),
                twitterUrl: input.twitterUrl?.trim(),
                githubUrl: input.githubUrl?.trim(),
                linkedinUrl: input.linkedinUrl?.trim(),
                updatedAt: now,
            })
            .where(eq(accounts.id, accountId))
            .returning();

        if (!updated) throw new appError("Profile not found.", 404);

        return updated;
    }
}
export default new ProfileService();
