import { Hono } from "hono";
import type { AppBindings } from "../types";
import { createD1SleepRepository } from "../repositories/d1/sleep.d1";
import { createD1FeedRepository } from "../repositories/d1/feed.d1";
import { createD1NappyRepository } from "../repositories/d1/nappy.d1";
import { createD1PumpRepository } from "../repositories/d1/pump.d1";
import { createD1GrowthRepository } from "../repositories/d1/growth.d1";
import { createD1DailyTaskRepository } from "../repositories/d1/dailyTask.d1";
import { localDateToUtcRange } from "../lib/timezone";

/**
 * Read-only export for automated collection (e.g. the nightly job).
 *
 * Auth: `Authorization: Bearer <EXPORT_TOKEN>`, where EXPORT_TOKEN is a
 * server-side environment variable. When EXPORT_TOKEN is not configured
 * the endpoint is disabled (404). This token grants read access to baby
 * records only; it cannot create, edit, or delete anything, and it does
 * not replace or weaken the PIN login.
 *
 * GET /api/export?from=YYYY-MM-DD&to=YYYY-MM-DD&tz=<utc-offset-minutes>
 */
const exportRoute = new Hono<AppBindings>();

function timingSafeEqual(a: string, b: string): boolean {
  const encoder = new TextEncoder();
  const aBytes = encoder.encode(a);
  const bBytes = encoder.encode(b);
  let diff = aBytes.length ^ bBytes.length;
  const len = Math.max(aBytes.length, bBytes.length);
  for (let i = 0; i < len; i++) {
    diff |= (aBytes[i % aBytes.length] ?? 0) ^ (bBytes[i % bBytes.length] ?? 0);
  }
  return diff === 0;
}

exportRoute.use("*", async (c, next) => {
  const expected = c.env.EXPORT_TOKEN;
  if (!expected) {
    return c.json({ error: "未找到" }, 404);
  }
  if (c.req.method !== "GET") {
    return c.json({ error: "只读接口，仅支持 GET" }, 405);
  }
  const authHeader = c.req.header("Authorization") ?? "";
  const token = authHeader.startsWith("Bearer ")
    ? authHeader.slice("Bearer ".length)
    : "";
  if (!token || !timingSafeEqual(token, expected)) {
    return c.json({ error: "令牌无效" }, 401);
  }
  await next();
});

exportRoute.get("/", async (c) => {
  const from = c.req.query("from");
  const to = c.req.query("to");
  if (!from || !to) {
    return c.json({ error: "缺少 from 和 to 查询参数" }, 400);
  }
  const datePattern = /^\d{4}-\d{2}-\d{2}$/;
  if (!datePattern.test(from) || !datePattern.test(to) || from > to) {
    return c.json({ error: "日期格式应为 YYYY-MM-DD 且 from 不晚于 to" }, 400);
  }

  const tz = parseInt(c.req.query("tz") ?? "0", 10);
  const rangeStart = localDateToUtcRange(from, tz).start;
  const rangeEnd = localDateToUtcRange(to, tz).end;

  const sleepRepo = createD1SleepRepository(c.env);
  const feedRepo = createD1FeedRepository(c.env);
  const nappyRepo = createD1NappyRepository(c.env);
  const pumpRepo = createD1PumpRepository(c.env);
  const growthRepo = createD1GrowthRepository(c.env);
  const dailyTaskRepo = createD1DailyTaskRepository(c.env);

  const [sleeps, feeds, nappies, pumps, growthAll, dailyTasks, completions] =
    await Promise.all([
      sleepRepo.listByDate(rangeStart, rangeEnd),
      feedRepo.listByDate(rangeStart, rangeEnd),
      nappyRepo.listByDate(rangeStart, rangeEnd),
      pumpRepo.listByDate(rangeStart, rangeEnd),
      growthRepo.listRecent(1000),
      dailyTaskRepo.listAll(),
      dailyTaskRepo.getCompletionsForDateRange(rangeStart, rangeEnd),
    ]);

  const growth = growthAll.filter(
    (g) => g.measured_at >= rangeStart && g.measured_at < rangeEnd,
  );

  return c.json({
    data: {
      from,
      to,
      tz,
      feeds,
      nappies,
      sleeps,
      pumps,
      growth,
      daily_tasks: dailyTasks,
      daily_task_completions: completions,
    },
  });
});

export default exportRoute;
