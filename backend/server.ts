import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import compression from "compression";
import "dotenv/config";

import authRouter from "./src/anyblog/routes/auth.routes.ts";
import postRouter from "./src/anyblog/routes/post.routes.ts";
import uploadRouter from "./src/anyblog/routes/upload.routes.ts";
import profileRouter from "./src/anyblog/routes/profile.routes.ts";
import userRouter from "./src/anyblog/routes/user.routes.ts";

// default = notification router (existing behavior preserved)
// named = reaction / comment / follow routers (new)
import notificationRoutes, {
  reactionRouter,
  commentRouter,
  followRouter,
} from "./src/anyblog/routes/notification.routes.ts";

import { connectDb } from "./src/anyblog/db/db.ts";
import { errorHandler } from "./src/anyblog/middlewares/errorHandler.ts";

const app = express();
const PORT = Number(process.env.PORT) || 5000;

app.set("trust proxy", 1);
app.use(helmet());
app.use(morgan("dev"));
app.use(cors({ origin: process.env.CLIENT_URL || "http://localhost:5173" }));
app.use(compression());
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));

app.get("/health", (_req, res) => res.status(200).json({ status: "ok" }));

// MOUNT ROUTES
// PUBLIC router FIRST: authRouter may have a global auth guard that would
// otherwise return 401 to guests before userRouter is reached.
app.use("/anyblog/user", userRouter);

app.use("/anyblog", authRouter);
app.use("/anyblog/posts", postRouter);
app.use("/anyblog/upload", uploadRouter);
app.use("/anyblog/profile", profileRouter);

// ── Notifications + reaction/comment/follow endpoints ─────────
app.use("/anyblog/notifications", notificationRoutes);
app.use("/anyblog/posts", reactionRouter);
app.use("/anyblog/posts", commentRouter);
app.use("/anyblog/users", followRouter);

app.use((_req, res) =>
  res.status(404).json({ success: false, message: "Route not found" })
);
app.use(errorHandler);

async function startServer() {
  await connectDb();
  app.listen(PORT, () =>
    console.log(`🚀 Server running at http://localhost:${PORT}`)
  );
}
startServer();