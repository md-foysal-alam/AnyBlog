# Database Schema Documentation

**Project:** Social Blogging Platform  
**Database:** PostgreSQL  
**ORM:** Drizzle ORM  
**Schema Version:** 2026  
**Author:** Foysal Alam Rohan

---

## 1. Overview

This database schema is designed for a social blogging platform where users can create accounts, authenticate securely, publish posts, upload media, react to posts, follow other users, and participate in discussions through comments and replies.

The database uses PostgreSQL with Drizzle ORM for schema definition, relational mapping, and database operations.

### Main Features

- User account management
- Secure password credential storage
- Session management
- Email verification
- OTP-based authentication and password reset
- Post creation and publishing
- Photo and video attachments
- Post reactions (likes)
- User follow and unfollow functionality
- Comments and nested replies
- Referential integrity through foreign keys
- Performance optimization through indexes

---

## 2. Database Enums

The schema defines three PostgreSQL enums to restrict specific columns to predefined values.

### 2.1 `media_type`

Defines the supported media types.

| Value | Description |
|---|---|
| `photo` | Image attachment |
| `video` | Video attachment |

Used by the `media.type` column.

### 2.2 `post_status`

Defines the publication status of a post.

| Value | Description |
|---|---|
| `draft` | Post is saved but not published |
| `published` | Post is publicly published |

Used by the `posts.status` column.

### 2.3 `otp_purpose`

Defines why an OTP code was generated.

| Value | Description |
|---|---|
| `signin` | OTP used for sign-in |
| `password_reset` | OTP used for password reset |

Used by the `otp_codes.purpose` column.

---

## 3. Database Tables

The database contains 12 tables.

1. `accounts`
2. `credentials`
3. `sessions`
4. `email_verifications`
5. `otp_codes`
6. `posts`
7. `media`
8. `post_reactions`
9. `follows`
10. `comments`

**Note:** The schema currently defines 10 tables, not 12.

---

## 4. Accounts Table

**Table:** `accounts`

The accounts table stores the primary information of registered users.

### Columns

| Column | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | Primary Key, Default Random | Unique account identifier |
| `email` | TEXT | NOT NULL, UNIQUE | User's email address |
| `username` | TEXT | NOT NULL, UNIQUE | Unique username |
| `display_name` | TEXT | Nullable | User's display name |
| `avatar_url` | TEXT | Nullable | Profile picture URL |
| `bio` | TEXT | Nullable | User biography |
| `website_url` | TEXT | Nullable | Personal website |
| `twitter_url` | TEXT | Nullable | Twitter/X profile URL |
| `github_url` | TEXT | Nullable | GitHub profile URL |
| `linkedin_url` | TEXT | Nullable | LinkedIn profile URL |
| `email_verified` | BOOLEAN | NOT NULL, Default FALSE | Email verification status |
| `created_at` | TIMESTAMP | NOT NULL, Default NOW | Account creation time |
| `updated_at` | TIMESTAMP | NOT NULL, Default NOW | Last update time |

### Constraints

- Email addresses must be unique.
- Usernames must be unique.
- Email addresses must be lowercase.
- Usernames must be lowercase.
- Account IDs are automatically generated UUIDs.

### Purpose

This table acts as the central entity of the application. Other tables reference `accounts.id` to associate records with their respective users.

---

## 5. Credentials Table

**Table:** `credentials`

Stores authentication credentials separately from user profile information.

### Columns

| Column | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | Primary Key | Credential identifier |
| `account_id` | UUID | NOT NULL, Foreign Key, UNIQUE | Associated account |
| `password_hash` | TEXT | NOT NULL | Hashed password |
| `created_at` | TIMESTAMP | NOT NULL | Credential creation time |
| `updated_at` | TIMESTAMP | NOT NULL | Last credential update |

### Relationships

- Each credential belongs to one account.
- Each account can have at most one credential record.
- Deleting an account automatically deletes its credentials.

### Purpose

Separating credentials from account information improves logical organization and keeps authentication data isolated from public profile data.

**Security:** Passwords must be stored as secure password hashes, never as plaintext.

---

## 6. Sessions Table

**Table:** `sessions`

Stores authenticated user sessions.

### Columns

| Column | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | Primary Key | Session identifier |
| `account_id` | UUID | NOT NULL, Foreign Key | Session owner |
| `token_hash` | TEXT | NOT NULL, UNIQUE | Hashed session token |
| `user_agent` | TEXT | Nullable | Client browser information |
| `ip_address` | TEXT | Nullable | Client IP address |
| `expires_at` | TIMESTAMP | NOT NULL | Session expiration time |
| `created_at` | TIMESTAMP | NOT NULL | Session creation time |

### Indexes

- `sessions_account_idx`: Optimizes session lookup by account.
- `sessions_expires_idx`: Optimizes expiration-based queries.

### Purpose

Allows users to maintain authenticated sessions across requests and devices.

Session tokens should be securely generated, and only their hashes should be stored in the database.

Expired sessions can be periodically removed through a cleanup process.

---

## 7. Email Verifications Table

**Table:** `email_verifications`

Stores email verification tokens.

### Columns

| Column | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | Primary Key | Verification identifier |
| `account_id` | UUID | NOT NULL, Foreign Key | Associated account |
| `token_hash` | TEXT | NOT NULL, UNIQUE | Hashed verification token |
| `expires_at` | TIMESTAMP | NOT NULL | Token expiration |
| `used_at` | TIMESTAMP | Nullable | Token usage time |
| `created_at` | TIMESTAMP | NOT NULL | Record creation time |

### Indexes

- `email_verifications_account_idx`
- `email_verifications_expires_idx`

### Purpose

Provides a secure email verification mechanism.

### Verification Workflow

1. User registers an account.
2. The application generates a random verification token.
3. The token hash is stored in the database.
4. The original token is sent to the user's email.
5. The user opens the verification link.
6. The application hashes the submitted token.
7. The application validates the token and expiration.
8. The token is marked as used.
9. The account's `email_verified` field becomes `true`.

---

## 8. OTP Codes Table

**Table:** `otp_codes`

Stores one-time password verification records.

### Columns

| Column | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | Primary Key | OTP record identifier |
| `account_id` | UUID | NOT NULL, Foreign Key | Associated account |
| `purpose` | ENUM | NOT NULL | OTP purpose |
| `code_hash` | TEXT | NOT NULL | Hashed OTP code |
| `attempts` | INTEGER | NOT NULL, Default 0 | Verification attempts |
| `expires_at` | TIMESTAMP | NOT NULL | OTP expiration time |
| `created_at` | TIMESTAMP | NOT NULL | OTP creation time |

### Constraints and Indexes

- A unique composite index exists on `(account_id, purpose)`.
- An index exists on `expires_at`.

### Purpose

Supports OTP-based sign-in and password reset functionality.

The unique composite index ensures that an account can have only one OTP record per purpose at a time.

### OTP Workflow

1. User requests an OTP.
2. The application generates a random OTP.
3. The OTP hash is stored in the database.
4. The original OTP is delivered to the user.
5. The user submits the OTP.
6. The application verifies the hash and expiration.
7. The attempt counter is updated when appropriate.
8. The OTP is consumed or invalidated after successful verification.

**Security recommendation:** Implement attempt limits, resend cooldowns, expiration checks, and atomic OTP verification.

---

## 9. Posts Table

**Table:** `posts`

Stores blog posts created by users.

### Columns

| Column | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | Primary Key | Post identifier |
| `author_id` | UUID | NOT NULL, Foreign Key | Post author |
| `title` | TEXT | NOT NULL | Post title |
| `content` | TEXT | NOT NULL | Post content |
| `status` | ENUM | NOT NULL, Default DRAFT | Publication status |
| `published_at` | TIMESTAMP | Nullable | Publication time |
| `created_at` | TIMESTAMP | NOT NULL | Creation time |
| `updated_at` | TIMESTAMP | NOT NULL | Last update time |

### Indexes

**`posts_author_status_created_idx`**

Composite index on:

- `author_id`
- `status`
- `created_at`

Optimizes queries that retrieve posts belonging to an author, optionally filtered by publication status, and ordered by creation time.

**`posts_published_at_idx`**

Optimizes queries that filter or sort posts by publication time.

### Post Lifecycle

A post can have two statuses:

- `draft`: The post is not published.
- `published`: The post is published.

When a post is published, the application should assign the appropriate publication timestamp to `published_at`.

### Purpose

Provides the main content management functionality of the platform.

---

## 10. Media Table

**Table:** `media`

Stores photo and video attachments associated with posts.

### Columns

| Column | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | Primary Key | Media identifier |
| `post_id` | UUID | NOT NULL, Foreign Key | Associated post |
| `type` | ENUM | NOT NULL | Photo or video |
| `url` | TEXT | NOT NULL | Media resource URL |
| `alt_text` | TEXT | Nullable | Alternative text |
| `created_at` | TIMESTAMP | NOT NULL | Upload record creation time |

### Indexes

- `media_post_idx`: Optimizes media retrieval by post ID.

### Relationships

- Each media record belongs to one post.
- One post can have multiple media records.
- Deleting a post automatically deletes its associated media records.

### Purpose

Allows posts to contain multiple photos and videos without storing media files directly inside PostgreSQL.

The actual media files should be stored in external storage, with their URLs stored in this table.

---

## 11. Post Reactions Table

**Table:** `post_reactions`

Stores user reactions to posts.

### Columns

| Column | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | Primary Key | Reaction identifier |
| `post_id` | UUID | NOT NULL, Foreign Key | Reacted post |
| `account_id` | UUID | NOT NULL, Foreign Key | User who reacted |
| `created_at` | TIMESTAMP | NOT NULL | Reaction creation time |

### Constraints

A unique composite index exists on:

`(post_id, account_id)`

This guarantees that one user cannot react to the same post more than once.

### Indexes

- `post_reactions_post_idx`
- `post_reactions_account_idx`

### Reaction Workflow

**React to a post:**

1. User clicks the reaction button.
2. The application checks whether a reaction already exists.
3. If no reaction exists, a new record is inserted.

**Remove a reaction:**

1. User clicks the reaction button again.
2. The existing reaction record is deleted.

### Purpose

Implements a toggle-based like/reaction system.

The total reaction count can be calculated using the number of records associated with a post.

---

## 12. Follows Table

**Table:** `follows`

Stores relationships between followers and followed accounts.

### Columns

| Column | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | Primary Key | Follow relationship identifier |
| `follower_id` | UUID | NOT NULL, Foreign Key | Account initiating the follow |
| `following_id` | UUID | NOT NULL, Foreign Key | Account being followed |
| `created_at` | TIMESTAMP | NOT NULL | Follow creation time |

### Constraints

A unique composite index exists on:

`(follower_id, following_id)`

This prevents duplicate follow relationships.

A check constraint ensures:

`follower_id <> following_id`

This prevents users from following themselves.

### Indexes

- `follows_follower_idx`: Finds accounts followed by a user.
- `follows_following_idx`: Finds followers of a user.

### Follow and Unfollow Workflow

**Follow:**

1. User visits another user's profile.
2. User clicks the Follow button.
3. The application inserts a record into `follows`.
4. The relationship is established.

**Unfollow:**

1. User clicks the Unfollow button.
2. The application deletes the corresponding relationship.
3. The relationship is removed.

### Follow Back

A user follows someone back when the reverse relationship exists.

For example:

- Account A follows Account B.
- Account B follows Account A.

Both records exist in the `follows` table.

The application can determine whether a user follows someone back by checking for the reverse relationship.

### Purpose

Implements the social networking functionality of the platform, including follower counts, following counts, and follow-back detection.

---

## 13. Comments Table

**Table:** `comments`

Stores comments and nested replies on posts.

### Columns

| Column | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | Primary Key | Comment identifier |
| `post_id` | UUID | NOT NULL, Foreign Key | Associated post |
| `author_id` | UUID | NOT NULL, Foreign Key | Comment author |
| `parent_id` | UUID | Nullable, Self-referencing Foreign Key | Parent comment |
| `content` | TEXT | NOT NULL | Comment content |
| `created_at` | TIMESTAMP | NOT NULL | Creation time |
| `updated_at` | TIMESTAMP | NOT NULL | Last update time |

### Indexes

- `comments_post_idx`: Finds comments belonging to a post.
- `comments_author_idx`: Finds comments written by a user.
- `comments_parent_idx`: Finds replies to a comment.

### Nested Comment Structure

The `parent_id` column references another record in the same table.

**Top-level comment:**

`parent_id = NULL`

**Reply:**

`parent_id = <parent_comment_id>`

This allows comments to form a hierarchical structure.

### Example

A post can have the following discussion:

- Comment A
  - Reply A1
  - Reply A2
- Comment B
  - Reply B1

All these records are stored in the same `comments` table.

### Purpose

Supports post discussions and nested comment replies without requiring a separate replies table.

---

## 14. Database Relationships

The database uses foreign keys to maintain relationships between records.

| Parent Table | Child Table | Relationship |
|---|---|---|
| `accounts` | `credentials` | One-to-One |
| `accounts` | `sessions` | One-to-Many |
| `accounts` | `email_verifications` | One-to-Many |
| `accounts` | `otp_codes` | One-to-Many structurally, limited by account and purpose |
| `accounts` | `posts` | One-to-Many |
| `accounts` | `comments` | One-to-Many |
| `accounts` | `post_reactions` | One-to-Many |
| `accounts` | `follows` | One-to-Many in both follower and following roles |
| `posts` | `media` | One-to-Many |
| `posts` | `comments` | One-to-Many |
| `posts` | `post_reactions` | One-to-Many |
| `comments` | `comments` | Self-referencing One-to-Many |

---

## 15. Referential Integrity and Cascade Behavior

The schema uses foreign key constraints with `ON DELETE CASCADE`.

This means deleting a parent record automatically removes dependent records.

Examples:

- Deleting an account removes its credentials.
- Deleting an account removes its sessions.
- Deleting an account removes its verification records and OTP codes.
- Deleting an account removes its posts, comments, reactions, and follow relationships.
- Deleting a post removes its media, comments, and reactions.
- Deleting a parent comment removes its nested replies recursively.

This helps prevent orphaned records and maintains database consistency.

---

## 16. Database Indexing Strategy

Indexes are implemented to improve query performance.

| Index | Table | Purpose |
|---|---|---|
| `sessions_account_idx` | sessions | Account session lookup |
| `sessions_expires_idx` | sessions | Session expiration filtering |
| `email_verifications_account_idx` | email_verifications | Account verification lookup |
| `email_verifications_expires_idx` | email_verifications | Verification expiration filtering |
| `otp_codes_account_purpose_unique` | otp_codes | Unique OTP per account and purpose |
| `otp_codes_expires_idx` | otp_codes | OTP expiration filtering |
| `posts_author_status_created_idx` | posts | Author and status-based post retrieval |
| `posts_published_at_idx` | posts | Publication-time queries |
| `media_post_idx` | media | Post media retrieval |
| `post_reactions_post_account_unique` | post_reactions | Prevent duplicate reactions |
| `post_reactions_post_idx` | post_reactions | Post reaction lookup |
| `post_reactions_account_idx` | post_reactions | User reaction lookup |
| `follows_follower_following_unique` | follows | Prevent duplicate follows |
| `follows_follower_idx` | follows | Following list retrieval |
| `follows_following_idx` | follows | Followers list retrieval |
| `comments_post_idx` | comments | Post comment retrieval |
| `comments_author_idx` | comments | User comment retrieval |
| `comments_parent_idx` | comments | Nested reply retrieval |

The indexing strategy focuses on frequently executed operations such as retrieving posts, checking reactions, loading followers, and finding comments.

---

## 17. Drizzle ORM Relations

The schema defines relational mappings using Drizzle ORM's `relations()` function.

These relations allow the application to retrieve associated records using relational queries instead of manually writing every SQL join.

Examples of supported relational operations include:

- Retrieving an account with its posts.
- Retrieving a post with its author and media.
- Retrieving a post with its comments and reactions.
- Retrieving an account with its followers and following.
- Retrieving comments with their parent comments and replies.

### Named Relations

The schema uses named relations to distinguish between multiple relationships involving the same table.

**Follow relationships:**

- `follower`: Account that initiates the follow.
- `following`: Account that receives the follow.

**Comment relationships:**

- `comment_replies`: Self-referencing relationship between parent comments and replies.

These names help Drizzle correctly resolve relationships that would otherwise be ambiguous.

---

## 18. Example Application Queries

The following examples demonstrate common database operations using Drizzle ORM.

### 18.1 Retrieve User Profile with Posts

```js
const profile = await db.query.accounts.findFirst({
  where: eq(accounts.username, username),
  with: {
    posts: true,
  },
});
```

### 18.2 Retrieve Post with Author and Media

```js
const post = await db.query.posts.findFirst({
  where: eq(posts.id, postId),
  with: {
    author: true,
    media: true,
  },
});
```

### 18.3 Retrieve Post Reactions

```js
const reactions = await db.query.postReactions.findMany({
  where: eq(postReactions.postId, postId),
});
```

### 18.4 Retrieve User Followers

```js
const followers = await db.query.follows.findMany({
  where: eq(follows.followingId, accountId),
  with: {
    follower: true,
  },
});
```

### 18.5 Retrieve Accounts Followed by a User

```js
const following = await db.query.follows.findMany({
  where: eq(follows.followerId, accountId),
  with: {
    following: true,
  },
});
```

### 18.6 Retrieve Comments with Replies

```js
const commentsList = await db.query.comments.findMany({
  where: and(
    eq(comments.postId, postId),
    isNull(comments.parentId),
  ),
  with: {
    author: true,
    replies: {
      with: {
        author: true,
      },
    },
  },
});
```

*Note: These examples assume the relevant Drizzle operators have been imported from `drizzle-orm`. The comments query retrieves one level of replies.*

---

## 19. Security Considerations

The schema incorporates several security-oriented design decisions.

1. **Password Hashing:** Passwords are stored as hashes rather than plaintext.
2. **Token Hashing:** Session and email verification tokens are stored as hashes.
3. **OTP Hashing:** OTP codes are stored as hashes.
4. **Unique Constraints:** Prevent duplicate accounts, reactions, and follow relationships.
5. **Expiration Timestamps:** Support automatic expiration of sessions and verification tokens.
6. **Cascade Deletion:** Removes dependent records when accounts or posts are deleted.
7. **Attempt Tracking:** OTP records maintain a verification attempt counter.
8. **Lowercase Enforcement:** Database constraints prevent uppercase email addresses and usernames.

Additional application-level security should include rate limiting, secure token generation, authorization checks, input validation, and safe handling of uploaded media.

---

## 20. Recommended Future Improvements

The current schema provides a solid foundation. The following improvements can be considered as the application grows.

- Add notifications for follows, reactions, and comments.
- Add bookmarks or saved posts.
- Add post categories and tags.
- Add account privacy settings.
- Add blocking and reporting functionality.
- Add pagination-friendly indexes where query patterns require them.
- Add a database cleanup process for expired sessions, OTPs, and verification tokens.
- Consider soft deletion if account or post recovery is required.
- Add constraints ensuring that comment replies belong to the same post as their parent comment.
- Add database-level validation for publication timestamps and other important business rules where appropriate.

---

## 21. Conclusion

This PostgreSQL database schema provides the foundational data architecture for a social blogging platform.

It separates user authentication data from profile information, supports a complete post publishing workflow, manages social relationships, and enables interactive discussions through comments and replies.

By combining PostgreSQL constraints, foreign keys, composite indexes, UUID identifiers, and Drizzle ORM relational mappings, the schema provides a maintainable and scalable foundation for future application development.

**Technology Stack:**
- PostgreSQL — Relational database
- Drizzle ORM — Type-safe database ORM
- UUID — Primary key identification
- PostgreSQL ENUM — Controlled status and type values
- Foreign Keys — Referential integrity
- Database Indexes — Query optimization

**End of Documentation**