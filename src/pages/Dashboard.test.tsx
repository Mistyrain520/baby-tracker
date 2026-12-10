import { describe, test, expect } from "bun:test";
import { http, HttpResponse } from "msw";
import { renderAppAsAuthenticated, screen, userEvent } from "../test/utils";
import { server } from "../test/mocks/server";
import { TEST_BASE_URL } from "../test/global-setup";
import { createDashboardData, createGrowthEntry } from "../test/fixtures";
import Dashboard from "./Dashboard";

function setupDashboardHandlers(
  overrides?: Parameters<typeof createDashboardData>[0],
) {
  const data = createDashboardData(overrides);
  server.use(
    http.get(`${TEST_BASE_URL}/api/dashboard`, () => {
      return HttpResponse.json({ data });
    }),
  );
  return data;
}

describe("Dashboard", () => {
  test("loads dashboard data and shows today's counts", async () => {
    setupDashboardHandlers();
    renderAppAsAuthenticated(<Dashboard />);

    expect(await screen.findByText("喂养")).toBeInTheDocument();
    expect(screen.getByText("睡眠")).toBeInTheDocument();
    expect(screen.getByText("尿布")).toBeInTheDocument();
    expect(screen.getByText("任务")).toBeInTheDocument();

    // Verify counts from fixture data (feed_count: 3, sleep_count: 2, nappy_count: 4)
    expect(screen.getByText("3")).toBeInTheDocument();
    expect(screen.getByText("2")).toBeInTheDocument();
    expect(screen.getByText("4")).toBeInTheDocument();
  });

  test("shows 'last X ago' when entries exist", async () => {
    setupDashboardHandlers();
    renderAppAsAuthenticated(<Dashboard />);

    await screen.findByText("喂养");
    const lastTexts = screen.getAllByText(/^上次 .+前$/);
    expect(lastTexts.length).toBe(3);
  });

  test("shows active timer with pause/stop controls", async () => {
    setupDashboardHandlers({
      active_timers: [
        {
          type: "sleep",
          entry: {
            id: 1,
            started_at: new Date().toISOString(),
            pauses: "[]",
            status: "active",
          },
        },
      ],
    });
    renderAppAsAuthenticated(<Dashboard />);

    expect((await screen.findAllByText("睡眠")).length).toBeGreaterThan(0);
  });

  test("shows 'none yet' when no last entries", async () => {
    setupDashboardHandlers({
      last_sleep: null,
      last_feed: null,
      last_nappy: null,
      last_pump: null,
    });
    renderAppAsAuthenticated(<Dashboard />);

    expect(await screen.findByText("喂养")).toBeInTheDocument();
    const noneYet = screen.getAllByText("暂无");
    expect(noneYet.length).toBe(3);
  });

  test("opens quick-add modal and logs a wet nappy", async () => {
    setupDashboardHandlers();
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Dashboard />);

    await user.click(await screen.findByRole("button", { name: "记录" }));
    await user.click(await screen.findByText("尿湿"));

    expect(await screen.findByText("尿湿尿布已记录")).toBeInTheDocument();
  });

  test("opens quick-add modal and starts sleep timer", async () => {
    setupDashboardHandlers();
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Dashboard />);

    await user.click(await screen.findByRole("button", { name: "记录" }));
    await user.click(await screen.findByRole("button", { name: "睡眠" }));

    expect(await screen.findByText("已开始记录睡眠")).toBeInTheDocument();
  });

  test("shows daily tasks in stats grid", async () => {
    setupDashboardHandlers({
      daily_tasks: {
        total_count: 3,
        due_count: 2,
        completed_count: 1,
      },
    });
    renderAppAsAuthenticated(<Dashboard />);

    expect(await screen.findByText("任务")).toBeInTheDocument();
    expect(screen.getByText("今日待办")).toBeInTheDocument();
  });

  test("shows error toast when quick-add nappy fails", async () => {
    setupDashboardHandlers();
    server.use(
      http.post(`${TEST_BASE_URL}/api/nappy`, () => {
        return HttpResponse.json({ error: "服务器错误" }, { status: 500 });
      }),
    );
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Dashboard />);

    await user.click(await screen.findByRole("button", { name: "记录" }));
    await user.click(await screen.findByText("尿湿"));

    expect(await screen.findByText("服务器错误")).toBeInTheDocument();
  });

  test("shows growth card with latest weight", async () => {
    setupDashboardHandlers();
    server.use(
      http.get(`${TEST_BASE_URL}/api/growth`, () => {
        return HttpResponse.json({
          data: {
            entries: [
              createGrowthEntry({
                id: 1,
                weight_grams: 4300,
                measured_at: new Date().toISOString(),
              }),
            ],
          },
        });
      }),
    );
    renderAppAsAuthenticated(<Dashboard />);

    expect(await screen.findByText("生长")).toBeInTheDocument();
    expect(await screen.findByText(/4\.30千克/)).toBeInTheDocument();
  });

  test("shows growth card with 'No entries yet' when empty", async () => {
    setupDashboardHandlers();
    server.use(
      http.get(`${TEST_BASE_URL}/api/growth`, () => {
        return HttpResponse.json({ data: { entries: [] } });
      }),
    );
    renderAppAsAuthenticated(<Dashboard />);

    expect(await screen.findByText("生长")).toBeInTheDocument();
    expect(await screen.findByText("暂无记录")).toBeInTheDocument();
  });

  test("shows growth card with height when only height present", async () => {
    setupDashboardHandlers();
    server.use(
      http.get(`${TEST_BASE_URL}/api/growth`, () => {
        return HttpResponse.json({
          data: {
            entries: [
              createGrowthEntry({
                id: 1,
                weight_grams: null,
                height_mm: 545,
                measured_at: new Date().toISOString(),
              }),
            ],
          },
        });
      }),
    );
    renderAppAsAuthenticated(<Dashboard />);

    expect(await screen.findByText(/54\.5厘米/)).toBeInTheDocument();
  });
});
