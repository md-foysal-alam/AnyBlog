DROP INDEX "posts_author_idx";--> statement-breakpoint
DROP INDEX "posts_status_idx";--> statement-breakpoint
CREATE INDEX "accounts_username_lower_idx" ON "accounts" USING btree (lower("username"));--> statement-breakpoint
CREATE INDEX "posts_author_status_created_idx" ON "posts" USING btree ("author_id","status","created_at");