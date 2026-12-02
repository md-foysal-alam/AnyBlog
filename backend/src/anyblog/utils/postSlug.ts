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

import { randomBytes } from "node:crypto";

/** Converts a title or username into a URL-safe lowercase slug. */
export const slugify = (value: string): string =>
    value
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 140)
        .replace(/-+$/g, "");

/**
 * Adds a random suffix so two posts with the same title get different slugs.
 * The suffix is not the post UUID and does not expose the database ID.
 */
export const createPostSlug = (title: string): string => {
    const titleSlug = slugify(title) || "post";
    const uniqueSuffix = randomBytes(6).toString("hex");
    return `${titleSlug}-${uniqueSuffix}`;
};
