import { Router } from "express";
import UserPublicController from "../controllers/auth/user.public.controller.ts";
// import { optionalSession } from "../controllers/auth/verifySession.ts";

const router = Router();

// Public — signed-in users get isOwner:true when they own the handle.
router.get("/:username",  UserPublicController.getByUsername);

export default router;