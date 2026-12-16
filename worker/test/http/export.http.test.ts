import { describe, test, expect } from "bun:test";
import {
  createHttpEnv,
  requestJson,
  insertFeedEntry,
  insertNappyEntry,
  insertGrowthEntry,
  insertDailyTask,
  insertDailyTaskCompletion,
} from "./helpers";

const EXPORT_TOKEN = "test-export-token";

describe("HTTP /api/export", () => {
  test("returns 404 when EXPORT_TOKEN is not configured", async () => {
    const env = await createHttpEnv();
    const { res } = await requestJson(
      env,
      "/api/export?from=2026-01-01&to=2026-01-01",
      { headers: { Authorization: `Bearer ${EXPORT_TOKEN}` } },
    );
    expect(res.status).toBe(404);
  });

  test("returns 401 without a token", async () => {
    const env = await createHttpEnv();
    env.EXPORT_TOKEN = EXPORT_TOKEN;
    const { res } = await requestJson(
      env,
      "/api/export?from=2026-01-01&to=2026-01-01",
    );
    expect(res.status).toBe(401);
  });

  test("returns 401 with a wrong token", async () => {
    const env = await createHttpEnv();
    env.EXPORT_TOKEN = EXPORT_TOKEN;
    const { res } = await requestJson(
      env,
      "/api/export?from=2026-01-01&to=2026-01-01",
      { headers: { Authorization: "Bearer wrong-token" } },
    );
    expect(res.status).toBe(401);
  });

  test("rejects write attempts with 405", async () => {
    const env = await createHttpEnv();
    env.EXPORT_TOKEN = EXPORT_TOKEN;
    for (const method of ["POST", "PUT", "DELETE"]) {
      const { res } = await requestJson(
        env,
        "/api/export?from=2026-01-01&to=2026-01-01",
        {
          method,
          headers: { Authorization: `Bearer ${EXPORT_TOKEN}` },
          body: JSON.stringify({ type: "formula", amount_ml: 30 }),
        },
      );
      expect(res.status).toBe(405);
    }
  });

  test("exports records in range with the correct token", async () => {
    const env = await createHttpEnv();
    env.EXPORT_TOKEN = EXPORT_TOKEN;

    await insertFeedEntry(env, {
      started_at: "2026-01-01T06:00:00Z",
      ended_at: "2026-01-01T06:30:00Z",
      amount_ml: 40,
    });
    await insertFeedEntry(env, {
      started_at: "2026-01-03T06:00:00Z",
      ended_at: "2026-01-03T06:30:00Z",
      amount_ml: 50,
    });
    await insertNappyEntry(env, { occurred_at: "2026-01-01T07:00:00Z" });
    await insertGrowthEntry(env, {
      measured_at: "2026-01-01T12:00:00Z",
      weight_grams: 2270,
    });
    const task = await insertDailyTask(env, { name: "维生素 ad" });
    await insertDailyTaskCompletion(env, {
      task_id: task.id,
      completed_at: "2026-01-01T09:00:00Z",
    });

    const { res, body } = await requestJson<{
      data: {
        feeds: { amount_ml: number }[];
        nappies: unknown[];
        growth: { weight_grams: number }[];
        daily_tasks: { name: string }[];
        daily_task_completions: unknown[];
      };
    }>(env, "/api/export?from=2026-01-01&to=2026-01-01&tz=0", {
      headers: { Authorization: `Bearer ${EXPORT_TOKEN}` },
    });

    expect(res.status).toBe(200);
    expect(body.data.feeds).toHaveLength(1);
    expect(body.data.feeds[0].amount_ml).toBe(40);
    expect(body.data.nappies).toHaveLength(1);
    expect(body.data.growth).toHaveLength(1);
    expect(body.data.growth[0].weight_grams).toBe(2270);
    expect(body.data.daily_tasks.map((t) => t.name)).toContain("维生素 ad");
    expect(body.data.daily_task_completions).toHaveLength(1);
  });

  test("returns 400 for missing or invalid dates", async () => {
    const env = await createHttpEnv();
    env.EXPORT_TOKEN = EXPORT_TOKEN;
    const headers = { Authorization: `Bearer ${EXPORT_TOKEN}` };

    const missing = await requestJson(env, "/api/export", { headers });
    expect(missing.res.status).toBe(400);

    const reversed = await requestJson(
      env,
      "/api/export?from=2026-01-02&to=2026-01-01",
      { headers },
    );
    expect(reversed.res.status).toBe(400);
  });
});
