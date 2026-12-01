// Copyright 2026 Foysal Alam Rohan
// Licensed under the Apache License, Version 2.0.

import { Router } from "express";
import PostController from "../controllers/post/post.controller.ts";
import CommentController from "../controllers/comment/comment.controller.ts";
import VerifySession, {
  optionalSession,
} from "../controllers/auth/verifySession/verifySession.ts";

const router = Router();

// Public routes (optional authentication supplies like state for signed-in users).
router.get("/", optionalSession, PostController.getFeed);
router.get("/slug/:slug", optionalSession, PostController.getPostBySlug);
router.get("/:id/comments", CommentController.getComments);

// Legacy UUID route. Keep during transition; public frontend URLs should use slugs.
router.get("/:id", optionalSession, PostController.getPost);

// Protected routes.
router.post("/", VerifySession, PostController.createPost);
router.patch("/:id", VerifySession, PostController.updatePost);
router.delete("/:id", VerifySession, PostController.deletePost);
router.post("/:id/comments", VerifySession, CommentController.createComment);
router.post("/:id/react", VerifySession, PostController.toggleReaction);

export default router;
