// Copyright 2026 Foysal Alam Rohan
// Licensed under the Apache License, Version 2.0
// http://www.apache.org/licenses/LICENSE-2.0

import { Router } from "express";
import VerifySession from "../controllers/auth/verifySession/verifySession.ts";
import {
    notificationController,
    reactionController,
    commentController,
    followController,
} from "../controllers/notification/notification.controller.ts";

/* ============================================================
   NOTIFICATION ROUTER — mount at /notifications
   ============================================================ */

const notificationRouter = Router();
notificationRouter.use(VerifySession);

// ── ORDER MATTERS ─────────────────────────────────────────────
// Literal paths must come BEFORE /:id/read, otherwise Express
// captures "read-all" as :id and Postgres throws
// "invalid input syntax for type uuid".
notificationRouter.get("/", notificationController.getNotifications);
notificationRouter.get("/unread-count", notificationController.getUnreadCount);
notificationRouter.patch("/read-all", notificationController.markAllAsRead);
notificationRouter.patch("/:id/read", notificationController.markAsRead);
notificationRouter.delete("/:id", notificationController.deleteNotification);

/* ============================================================
   REACTION ROUTER — mount at /posts
   Resulting endpoint: POST /posts/:postId/reactions  (toggle)
   Change the path if your frontend calls /like instead.
   ============================================================ */

export const reactionRouter = Router();
reactionRouter.use(VerifySession);
reactionRouter.post("/:postId/reactions", reactionController.toggle);

/* ============================================================
   COMMENT ROUTER — mount at /posts
   Resulting endpoint: POST /posts/:postId/comments
   ============================================================ */

export const commentRouter = Router();
commentRouter.use(VerifySession);
commentRouter.post("/:postId/comments", commentController.create);

/* ============================================================
   FOLLOW ROUTER — mount at /users
   Resulting endpoints:
     POST   /users/:userId/follow
     DELETE /users/:userId/follow
   ============================================================ */

export const followRouter = Router();
followRouter.use(VerifySession);
followRouter.post("/:userId/follow", followController.follow);
followRouter.delete("/:userId/follow", followController.unfollow);

export default notificationRouter;