import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import compression from "compression";
import "dotenv/config";

// Routes
import authRouter from "./src/anyblog/routes/auth.routes.ts";
import postRouter from "./src/anyblog/routes/post.routes.ts";
import uploadRouter from "./src/anyblog/routes/upload.routes.ts";
import profileRouter from "./src/anyblog/routes/profile.routes.ts";
import userRouter from "./src/anyblog/routes/user.routes.ts";
import searchRouter from "./src/anyblog/routes/search.routes.ts";

import notificationRoutes, {
    reactionRouter,
    commentRouter,
    followRouter,
} from "./src/anyblog/routes/notification.routes.ts";

// Database and middleware
import { connectDb } from "./src/anyblog/db/db.ts";
import { errorHandler } from "./src/anyblog/middlewares/errorHandler.ts";

const app = express();
const PORT = Number(process.env.PORT) || 5000;

// ============================================================
// GLOBAL MIDDLEWARE
// ============================================================

app.set("trust proxy", 1);

app.use(helmet());

app.use(morgan("dev"));

app.use(
    cors({
        origin: process.env.CLIENT_URL || "http://localhost:5173",
    }),
);

app.use(compression());

app.use(express.json({ limit: "1mb" }));

app.use(express.urlencoded({ extended: true }));

// ============================================================
// HEALTH CHECK
// ============================================================

app.get("/health", (_req, res) => {
    return res.status(200).json({
        success: true,
        message: "API is running",
    });
});

// ============================================================
// ROUTES
//
// Routers mounted on /anyblog/posts must guard individual routes,
// never the whole router. See notification.routes.ts.
// ============================================================

// 1. PUBLIC USER ROUTES

app.use("/anyblog/user", userRouter);
app.use("/anyblog/search", searchRouter);

// 2. AUTH ROUTES

app.use("/anyblog", authRouter);

// 3. NOTIFICATION ROUTES
// GET/PATCH/DELETE /anyblog/notifications

app.use("/anyblog/notifications", notificationRoutes);

// 4. REACTION ROUTES
// POST /anyblog/posts/:postId/reactions

app.use("/anyblog/posts", reactionRouter);

// 5. COMMENT ROUTES
// POST /anyblog/posts/:postId/comments

app.use("/anyblog/posts", commentRouter);

// 6. FOLLOW ROUTES
// POST   /anyblog/users/:userId/follow
// DELETE /anyblog/users/:userId/follow

app.use("/anyblog/users", followRouter);

// 7. GENERAL POST ROUTES (public feed lives here)

app.use("/anyblog/posts", postRouter);

// 8. OTHER ROUTES

app.use("/anyblog/upload", uploadRouter);

app.use("/anyblog/profile", profileRouter);

// ============================================================
// 404 HANDLER
// ============================================================

app.use((_req, res) => {
    return res.status(404).json({
        success: false,
        message: "Route not found",
    });
});

// ============================================================
// GLOBAL ERROR HANDLER
// ============================================================

app.use(errorHandler);

// ============================================================
// START SERVER
// ============================================================

async function startServer() {
    try {
        await connectDb();

        app.listen(PORT, () => {
            console.log(
                `🚀 Server running at http://localhost:${PORT}`,
            );
        });
    } catch (error) {
        console.error("❌ Failed to start server:", error);
        process.exit(1);
    }
}

startServer();