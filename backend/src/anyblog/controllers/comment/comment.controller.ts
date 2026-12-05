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
import CommentService from "./comment.service.ts";
import appError from "../../utils/appError.ts";

class CommentController {
    public createComment = asyncHandler(async (req: Request, res: Response) => {
        const accountId = (req as any).account?.id;
        const postId = String(req.params.id);
        const { content, parentId } = req.body;

        if (!accountId) throw new appError("Unauthorized", 401);

        const comment = await CommentService.createComment(postId, accountId, {
            content,
            parentId,
        });

        return res.status(201).json({
            success: true,
            message: "Comment added successfully",
            data: comment,
        });
    });

    public getComments = asyncHandler(async (req: Request, res: Response) => {
        const postId = String(req.params.id);
        const currentUserId = (req as any).account?.id as string | undefined;
        const comments = await CommentService.getCommentsForPost(
            postId,
            currentUserId,
        );

        return res.status(200).json({
            success: true,
            message: "Comments loaded",
            data: comments,
        });
    });
}

export default new CommentController();
