import { Router } from "express";
import UserPublicController from "../controllers/auth/userPublic/user.public.controller.ts";
import UserFollowController from "../controllers/follow/user.follow.controller.ts";
import verify, { optionalSession } from "../controllers/auth/verifySession/verifySession.ts";

const router = Router();

// Public, optional auth:
// - Guest:           isOwner = false, only published posts
// - Signed-in owner: isOwner = true,  drafts included
// - Signed-in other: isOwner = false, only published posts + follow state
router.get("/:username", optionalSession, UserPublicController.getByUsername);

// Signed-in only
router.post("/:username/follow",   verify, UserFollowController.follow);
router.delete("/:username/follow", verify, UserFollowController.unfollow);

export default router;