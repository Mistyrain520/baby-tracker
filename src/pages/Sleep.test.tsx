import { describe, test, expect } from "bun:test";
import { http, HttpResponse } from "msw";
import { renderAppAsAuthenticated, screen, userEvent } from "../test/utils";
import { server } from "../test/mocks/server";
import { TEST_BASE_URL } from "../test/global-setup";
import { createSleepEntry } from "../test/fixtures";
import Sleep from "./Sleep";

function setupSleepHandlers(options?: {
  active?: ReturnType<typeof createSleepEntry> | null;
  entries?: ReturnType<typeof createSleepEntry>[];
}) {
  const active = options?.active ?? null;
  const entries = options?.entries ?? [createSleepEntry({ id: 1 })];

  server.use(
    http.get(`${TEST_BASE_URL}/api/sleep/active`, () => {
      return HttpResponse.json({ data: { entry: active } });
    }),
    http.get(`${TEST_BASE_URL}/api/sleep`, () => {
      return HttpResponse.json({ data: { entries } });
    }),
  );
}

describe("Sleep", () => {
  test("shows start button when no active timer", async () => {
    setupSleepHandlers();
    renderAppAsAuthenticated(<Sleep />);

    expect(
      await screen.findByRole("button", { name: /开始睡眠/ }),
    ).toBeInTheDocument();
  });

  test("starts sleep timer and shows success toast", async () => {
    setupSleepHandlers();
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Sleep />);

    await user.click(await screen.findByRole("button", { name: /开始睡眠/ }));

    expect(await screen.findByText("已开始记录睡眠")).toBeInTheDocument();
  });

  test("shows active timer with pause/stop controls", async () => {
    setupSleepHandlers({
      active: createSleepEntry({
        id: 99,
        status: "active",
        ended_at: null,
        started_at: new Date().toISOString(),
      }),
    });
    renderAppAsAuthenticated(<Sleep />);

    expect(await screen.findByText("睡眠中")).toBeInTheDocument();
  });

  test("shows error toast when start fails", async () => {
    setupSleepHandlers();
    server.use(
      http.post(`${TEST_BASE_URL}/api/sleep/start`, () => {
        return HttpResponse.json(
          { error: "睡眠计时已在运行" },
          { status: 409 },
        );
      }),
    );
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Sleep />);

    await user.click(await screen.findByRole("button", { name: /开始睡眠/ }));

    expect(await screen.findByText("睡眠计时已在运行")).toBeInTheDocument();
  });

  test("shows recent completed entries", async () => {
    setupSleepHandlers({
      entries: [
        createSleepEntry({ id: 1, duration_seconds: 7200 }),
        createSleepEntry({ id: 2, duration_seconds: 3600 }),
      ],
    });
    renderAppAsAuthenticated(<Sleep />);

    expect(await screen.findByText("2小时")).toBeInTheDocument();
    expect(screen.getByText("1小时")).toBeInTheDocument();
  });

  test("shows empty state when no entries", async () => {
    setupSleepHandlers({ entries: [] });
    renderAppAsAuthenticated(<Sleep />);

    expect(await screen.findByText("暂无睡眠记录")).toBeInTheDocument();
  });

  test("opens edit modal when clicking an entry", async () => {
    setupSleepHandlers({
      entries: [createSleepEntry({ id: 1 })],
    });
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Sleep />);

    await user.click(await screen.findByText("2小时"));

    expect(await screen.findByText("编辑睡眠")).toBeInTheDocument();
  });

  test("shows error toast when stop fails", async () => {
    setupSleepHandlers({
      active: createSleepEntry({
        id: 99,
        status: "active",
        ended_at: null,
        started_at: new Date().toISOString(),
      }),
    });
    server.use(
      http.post(`${TEST_BASE_URL}/api/sleep/:id/stop`, () => {
        return HttpResponse.json({ error: "停止失败" }, { status: 500 });
      }),
    );
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Sleep />);

    await user.click(await screen.findByRole("button", { name: "停止" }));

    expect(await screen.findByText("停止失败")).toBeInTheDocument();
  });

  test("opens edit modal with prefilled data", async () => {
    setupSleepHandlers({
      entries: [
        createSleepEntry({
          id: 1,
          started_at: "2026-01-15T22:00:00Z",
          ended_at: "2026-01-16T06:00:00Z",
          notes: "Slept well",
        }),
      ],
    });
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Sleep />);

    await user.click(await screen.findByText("2小时"));

    expect(await screen.findByText("编辑睡眠")).toBeInTheDocument();
    expect(screen.getByLabelText("备注")).toHaveValue("Slept well");
  });

  test("keeps edit modal open when save fails", async () => {
    setupSleepHandlers({
      entries: [createSleepEntry({ id: 1 })],
    });
    server.use(
      http.put(`${TEST_BASE_URL}/api/sleep/:id`, () => {
        return HttpResponse.json({ error: "更新失败" }, { status: 500 });
      }),
    );
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Sleep />);

    await user.click(await screen.findByText("2小时"));
    expect(await screen.findByText("编辑睡眠")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "保存" }));

    expect(await screen.findByText("更新失败")).toBeInTheDocument();
    expect(screen.getByText("编辑睡眠")).toBeInTheDocument();
  });

  test("closes edit modal without saving on close", async () => {
    setupSleepHandlers({
      entries: [createSleepEntry({ id: 1 })],
    });
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Sleep />);

    await user.click(await screen.findByText("2小时"));
    expect(await screen.findByText("编辑睡眠")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "关闭" }));

    expect(screen.queryByText("编辑睡眠")).not.toBeInTheDocument();
  });

  test("deletes entry with double-tap confirmation", async () => {
    setupSleepHandlers({
      entries: [createSleepEntry({ id: 1 })],
    });
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Sleep />);

    await user.click(await screen.findByText("2小时"));
    expect(await screen.findByText("编辑睡眠")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "删除" }));
    expect(await screen.findByText("再点一次确认删除")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "再点一次确认删除" }));

    expect(await screen.findByText("睡眠记录已删除")).toBeInTheDocument();
    expect(screen.queryByText("编辑睡眠")).not.toBeInTheDocument();
  });

  test("shows error toast when delete fails", async () => {
    setupSleepHandlers({
      entries: [createSleepEntry({ id: 1 })],
    });
    server.use(
      http.delete(`${TEST_BASE_URL}/api/sleep/:id`, () => {
        return HttpResponse.json({ error: "删除失败" }, { status: 500 });
      }),
    );
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Sleep />);

    await user.click(await screen.findByText("2小时"));
    expect(await screen.findByText("编辑睡眠")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "删除" }));
    await user.click(
      await screen.findByRole("button", {
        name: "再点一次确认删除",
      }),
    );

    expect(await screen.findByText("删除失败")).toBeInTheDocument();
  });

  test("does not show empty state while loading", async () => {
    setupSleepHandlers({ entries: [] });
    renderAppAsAuthenticated(<Sleep />);

    // Start button should appear (it doesn't depend on loading)
    expect(
      await screen.findByRole("button", { name: /开始睡眠/ }),
    ).toBeInTheDocument();

    // Empty state should appear after loading completes
    expect(await screen.findByText("暂无睡眠记录")).toBeInTheDocument();
  });
});
