// Copyright 2026 Foysal Alam Rohan
// Licensed under the Apache License, Version 2.0

import type { Request, Response } from "express";
import asyncHandler from "../../utils/asyncHandler.ts";
import UserPublicService from "./user.public.service.ts";

class UserPublicController {
    public getByUsername = asyncHandler(async (req: Request, res: Response) => {
        const currentUserId = (req as any).account?.id as string | undefined;
        const username      = String(req.params.username || "");

        const profile = await UserPublicService.getByUsername(username, currentUserId);

        return res.status(200).json({
            success : true,
            message : "Profile loaded",
            data    : profile,
        });
    });
}

export default new UserPublicController();