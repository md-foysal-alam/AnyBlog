import { Router } from "express";
import UserPublicController from "../controllers/auth/user.public.controller.ts";
import { optionalSession } from "../controllers/auth/verifySession.ts";

const router = Router();

// Public, optional auth:
// - Guest:           isOwner = false, only published posts
// - Signed-in owner: isOwner = true,  drafts included
// - Signed-in other: isOwner = false, only published posts
router.get("/:username", optionalSession, UserPublicController.getByUsername);

export default router;