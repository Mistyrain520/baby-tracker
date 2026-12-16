import { Hono } from "hono";
import { cors } from "hono/cors";
import { HTTPException } from "hono/http-exception";
import { logger } from "hono/logger";
import type { Env } from "./types";
import { authMiddleware } from "./middleware/auth";
import auth from "./routes/auth";
import sleep from "./routes/sleep";
import feed from "./routes/feed";
import nappy from "./routes/nappy";
import pump from "./routes/pump";
import dashboard from "./routes/dashboard";
import history from "./routes/history";
import dailyTasks from "./routes/dailyTasks";
import growth from "./routes/growth";
import exportRoute from "./routes/export";

type AppBindings = {
  Bindings: Env;
};

export const app = new Hono<AppBindings>();

app.onError((err, c) => {
  if (err instanceof HTTPException) {
    return c.json({ error: err.message }, err.status);
  }
  console.error("Unhandled error:", err);
  return c.json({ error: "服务器内部错误" }, 500);
});

app.notFound((c) => {
  return c.json({ error: "未找到" }, 404);
});

app.use("/api/*", logger());

app.use(
  "/api/*",
  cors({
    origin: "*",
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization"],
  }),
);

app.get("/health", async (c) => {
  await c.env.DB.prepare("SELECT 1").first();
  return c.json({ status: "ok" });
});

// Auth routes (no authentication required)
app.route("/api/auth", auth);

// Read-only export (own EXPORT_TOKEN check inside; disabled when unset)
app.route("/api/export", exportRoute);

// Protected API routes
app.use("/api/*", authMiddleware);
app.route("/api/sleep", sleep);
app.route("/api/feed", feed);
app.route("/api/nappy", nappy);
app.route("/api/pump", pump);
app.route("/api/dashboard", dashboard);
app.route("/api/history", history);
app.route("/api/daily-tasks", dailyTasks);
app.route("/api/growth", growth);

app.all("*", (c) => {
  return c.json({ error: "未找到" }, 404);
});

export default {
  fetch: app.fetch,
};
