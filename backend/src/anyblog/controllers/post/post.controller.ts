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

import type { Request, Response } from "express";
import asyncHandler from "../../utils/asyncHandler.ts";
import appError from "../../utils/appError.ts";
import PostService from "./post.service.ts";

class PostController {
    public getFeed = asyncHandler(async (req: Request, res: Response) => {
        const userId = (req as any).account?.id as string | undefined;
        const feed = await PostService.getFeed(userId);

        return res.status(200).json({
            success: true,
            message: "Feed loaded",
            data: feed,
        });
    });

    // Legacy UUID endpoint; keep it while old links or clients still use it.
    public getPost = asyncHandler(async (req: Request, res: Response) => {
        const userId = (req as any).account?.id as string | undefined;
        const postId = String(req.params.id);
        const post = await PostService.getPostById(postId, userId);

        return res.status(200).json({
            success: true,
            message: "Post loaded",
            data: post,
        });
    });

    // Public UUID-free endpoint: GET /anyblog/posts/slug/:slug
    public getPostBySlug = asyncHandler(async (req: Request, res: Response) => {
        const userId = (req as any).account?.id as string | undefined;
        const slug = String(req.params.slug);
        const post = await PostService.getPostBySlug(slug, userId);

        return res.status(200).json({
            success: true,
            message: "Post loaded",
            data: post,
        });
    });

    public createPost = asyncHandler(async (req: Request, res: Response) => {
        const authorId = (req as any).account?.id;
        if (!authorId) throw new appError("Unauthorized", 401);

        const post = await PostService.createPost(authorId, req.body);

        return res.status(201).json({
            success: true,
            message: "Post created",
            data: post,
        });
    });

    public updatePost = asyncHandler(async (req: Request, res: Response) => {
        const authorId = (req as any).account?.id;
        if (!authorId) throw new appError("Unauthorized", 401);

        const postId = String(req.params.id);
        const updated = await PostService.updatePost(
            postId,
            authorId,
            req.body,
        );

        return res.status(200).json({
            success: true,
            message: "Post updated",
            data: updated,
        });
    });

    public deletePost = asyncHandler(async (req: Request, res: Response) => {
        const authorId = (req as any).account?.id;
        if (!authorId) throw new appError("Unauthorized", 401);

        const postId = String(req.params.id);
        await PostService.deletePost(postId, authorId);

        return res.status(200).json({
            success: true,
            message: "Post deleted",
        });
    });

    public toggleReaction = asyncHandler(
        async (req: Request, res: Response) => {
            const accountId = (req as any).account?.id;
            if (!accountId) throw new appError("Unauthorized", 401);

            const postId = String(req.params.id);
            const result = await PostService.toggleReaction(postId, accountId);

            return res.status(200).json({
                success: true,
                message: result.liked ? "Reacted" : "Reaction removed",
                data: result,
            });
        },
    );

    public vote = asyncHandler(async (req: Request, res: Response) => {
        const accountId = (req as any).account?.id;
        if (!accountId) throw new appError("Unauthorized", 401);

        const direction = req.body?.direction;
        if (direction !== "upvote" && direction !== "downvote") {
            throw new appError("Vote direction must be upvote or downvote.", 400);
        }

        const result = await PostService.votePost(
            String(req.params.id),
            accountId,
            direction,
        );

        return res.status(200).json({
            success: true,
            message: result.myVote ? "Vote saved" : "Vote removed",
            data: result,
        });
    });
}

export default new PostController();
