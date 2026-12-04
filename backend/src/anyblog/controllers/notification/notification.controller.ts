// Copyright 2026 Foysal Alam Rohan
// Licensed under the Apache License, Version 2.0
// http://www.apache.org/licenses/LICENSE-2.0

import type { Request, Response } from "express";
import asyncHandler from "../../utils/asyncHandler.ts";
import appError from "../../utils/appError.ts";
import {
    notificationService,
    reactionService,
    commentService,
    followService,
} from "./notification.service.ts";

/* ============================================================
   NOTIFICATION CONTROLLER
   ============================================================ */

class NotificationController {
    public getNotifications = asyncHandler(
        async (req: Request, res: Response) => {
            const accountId = (req as any).account?.id;
            if (!accountId) throw new appError("Unauthorized", 401);

            const result = await notificationService.getNotifications(
                accountId,
                {
                    limit: Number(req.query.limit),
                    before:
                        typeof req.query.before === "string"
                            ? req.query.before
                            : undefined,
                },
            );

            return res.status(200).json({
                success: true,
                message: "Notifications loaded",
                data: result,
            });
        },
    );

    public getUnreadCount = asyncHandler(
        async (req: Request, res: Response) => {
            const accountId = (req as any).account?.id;
            if (!accountId) throw new appError("Unauthorized", 401);

            const result = await notificationService.getUnreadCount(accountId);

            return res.status(200).json({
                success: true,
                message: "Unread count loaded",
                data: result,
            });
        },
    );

    public markAsRead = asyncHandler(async (req: Request, res: Response) => {
        const accountId = (req as any).account?.id;
        if (!accountId) throw new appError("Unauthorized", 401);

        const notificationId = String(req.params.id);
        const result = await notificationService.markAsRead(
            notificationId,
            accountId,
        );

        return res.status(200).json({
            success: true,
            message: "Notification marked as read",
            data: result,
        });
    });

    public markAllAsRead = asyncHandler(
        async (req: Request, res: Response) => {
            const accountId = (req as any).account?.id;
            if (!accountId) throw new appError("Unauthorized", 401);

            const result = await notificationService.markAllAsRead(accountId);

            return res.status(200).json({
                success: true,
                message: "All notifications marked as read",
                data: result,
            });
        },
    );

    public deleteNotification = asyncHandler(
        async (req: Request, res: Response) => {
            const accountId = (req as any).account?.id;
            if (!accountId) throw new appError("Unauthorized", 401);

            const notificationId = String(req.params.id);
            await notificationService.deleteNotification(
                notificationId,
                accountId,
            );

            return res.status(200).json({
                success: true,
                message: "Notification deleted",
            });
        },
    );
}

/* ============================================================
   REACTION CONTROLLER
   ============================================================ */

class ReactionController {
    public toggle = asyncHandler(async (req: Request, res: Response) => {
        const accountId = (req as any).account?.id;
        if (!accountId) throw new appError("Unauthorized", 401);

        const postId = String(req.params.postId);
        const result = await reactionService.toggle(postId, accountId);

        return res.status(200).json({
            success: true,
            message: result.liked ? "Post liked" : "Post unliked",
            data: result,
        });
    });
}

/* ============================================================
   COMMENT CONTROLLER
   ============================================================ */

class CommentController {
    public create = asyncHandler(async (req: Request, res: Response) => {
        const accountId = (req as any).account?.id;
        if (!accountId) throw new appError("Unauthorized", 401);

        const postId = String(req.params.postId);
        const { content, parentId } = req.body ?? {};

        const comment = await commentService.create({
            postId,
            accountId,
            content: String(content ?? "").trim(),
            parentId: parentId ? String(parentId) : null,
        });

        return res.status(201).json({
            success: true,
            message: "Comment created",
            data: comment,
        });
    });
}

/* ============================================================
   FOLLOW CONTROLLER
   ============================================================ */

class FollowController {
    public follow = asyncHandler(async (req: Request, res: Response) => {
        const accountId = (req as any).account?.id;
        if (!accountId) throw new appError("Unauthorized", 401);

        const followingId = String(req.params.userId);
        const result = await followService.follow(accountId, followingId);

        return res.status(200).json({
            success: true,
            message: "Followed",
            data: result,
        });
    });

    public unfollow = asyncHandler(async (req: Request, res: Response) => {
        const accountId = (req as any).account?.id;
        if (!accountId) throw new appError("Unauthorized", 401);

        const followingId = String(req.params.userId);
        const result = await followService.unfollow(accountId, followingId);

        return res.status(200).json({
            success: true,
            message: "Unfollowed",
            data: result,
        });
    });
}

/* ============================================================
   EXPORTS
   ============================================================ */

export const notificationController = new NotificationController();
export const reactionController = new ReactionController();
export const commentController = new CommentController();
export const followController = new FollowController();

// Keep a default export of the notification controller for backwards
// compatibility with any existing `import NotificationController from ...`.
export default notificationController;