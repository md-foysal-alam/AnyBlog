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
import NotificationService from "./notification.service.ts";

class NotificationController {
    public getNotifications = asyncHandler(
        async (req: Request, res: Response) => {
            const accountId = (req as any).account?.id;
            if (!accountId) throw new appError("Unauthorized", 401);

            const result = await NotificationService.getNotifications(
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

            const result = await NotificationService.getUnreadCount(accountId);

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
        const result = await NotificationService.markAsRead(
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

            const result = await NotificationService.markAllAsRead(accountId);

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
            await NotificationService.deleteNotification(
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

export default new NotificationController();