import type { Request, Response } from "express";
import asyncHandler from "../../utils/asyncHandler.ts";
import UserFollowService from "../follow/user.follow.service.ts";

class UserFollowController {
    public follow = asyncHandler(async (req: Request, res: Response) => {
        const viewerId = (req as any).account.id as string;
        const username = String(req.params.username || "");

        const data = await UserFollowService.follow(username, viewerId);

        return res.status(200).json({ success: true, message: "Followed", data });
    });

    public unfollow = asyncHandler(async (req: Request, res: Response) => {
        const viewerId = (req as any).account.id as string;
        const username = String(req.params.username || "");

        const data = await UserFollowService.unfollow(username, viewerId);

        return res.status(200).json({ success: true, message: "Unfollowed", data });
    });
}

export default new UserFollowController();