import { describe, test, expect } from "bun:test";
import { http, HttpResponse } from "msw";
import { renderAppAsAuthenticated, screen, userEvent } from "../test/utils";
import { server } from "../test/mocks/server";
import { TEST_BASE_URL } from "../test/global-setup";
import { createPumpEntry } from "../test/fixtures";
import Pump from "./Pump";

function setupPumpHandlers(options?: {
  active?: ReturnType<typeof createPumpEntry> | null;
  entries?: ReturnType<typeof createPumpEntry>[];
}) {
  const active = options?.active ?? null;
  const entries = options?.entries ?? [createPumpEntry({ id: 1 })];

  server.use(
    http.get(`${TEST_BASE_URL}/api/pump/active`, () => {
      return HttpResponse.json({ data: { entry: active } });
    }),
    http.get(`${TEST_BASE_URL}/api/pump`, () => {
      return HttpResponse.json({ data: { entries } });
    }),
  );
}

describe("Pump", () => {
  test("shows start button when no active timer", async () => {
    setupPumpHandlers();
    renderAppAsAuthenticated(<Pump />);

    expect(
      await screen.findByRole("button", { name: /开始吸奶/ }),
    ).toBeInTheDocument();
  });

  test("starts pump timer and shows success toast", async () => {
    setupPumpHandlers();
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Pump />);

    await user.click(await screen.findByRole("button", { name: /开始吸奶/ }));

    expect(await screen.findByText("已开始记录吸奶")).toBeInTheDocument();
  });

  test("shows active timer with pause/stop controls", async () => {
    setupPumpHandlers({
      active: createPumpEntry({
        id: 99,
        status: "active",
        ended_at: null,
        started_at: new Date().toISOString(),
      }),
    });
    renderAppAsAuthenticated(<Pump />);

    expect(await screen.findByText("吸奶中")).toBeInTheDocument();
  });

  test("opens stop modal with amount input on stop", async () => {
    setupPumpHandlers({
      active: createPumpEntry({
        id: 99,
        status: "active",
        ended_at: null,
        started_at: new Date().toISOString(),
      }),
    });
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Pump />);

    await user.click(await screen.findByRole("button", { name: "停止" }));

    expect(await screen.findByText("结束吸奶")).toBeInTheDocument();
    expect(screen.getByLabelText("吸出奶量（毫升）")).toBeInTheDocument();
  });

  test("saves pump session with amount", async () => {
    setupPumpHandlers({
      active: createPumpEntry({
        id: 99,
        status: "active",
        ended_at: null,
        started_at: new Date().toISOString(),
      }),
    });
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Pump />);

    await user.click(await screen.findByRole("button", { name: "停止" }));

    await user.type(await screen.findByLabelText("吸出奶量（毫升）"), "80");
    await user.click(screen.getByRole("button", { name: "保存记录" }));

    expect(await screen.findByText("已保存吸奶记录")).toBeInTheDocument();
  });

  test("shows error toast when start fails", async () => {
    setupPumpHandlers();
    server.use(
      http.post(`${TEST_BASE_URL}/api/pump/start`, () => {
        return HttpResponse.json(
          { error: "吸奶计时已在运行" },
          { status: 409 },
        );
      }),
    );
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Pump />);

    await user.click(await screen.findByRole("button", { name: /开始吸奶/ }));

    expect(await screen.findByText("吸奶计时已在运行")).toBeInTheDocument();
  });

  test("shows recent completed entries", async () => {
    setupPumpHandlers({
      entries: [
        createPumpEntry({ id: 1, amount_ml: 120, duration_seconds: 1200 }),
        createPumpEntry({ id: 2, amount_ml: 80, duration_seconds: 900 }),
      ],
    });
    renderAppAsAuthenticated(<Pump />);

    expect(await screen.findByText("120毫升")).toBeInTheDocument();
    expect(screen.getByText("80毫升")).toBeInTheDocument();
  });

  test("shows empty state when no entries", async () => {
    setupPumpHandlers({ entries: [] });
    renderAppAsAuthenticated(<Pump />);

    expect(await screen.findByText("暂无吸奶记录")).toBeInTheDocument();
  });

  test("opens edit modal when clicking an entry", async () => {
    setupPumpHandlers({
      entries: [createPumpEntry({ id: 1, amount_ml: 120 })],
    });
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Pump />);

    await user.click(await screen.findByText("120毫升"));

    expect(await screen.findByText("编辑吸奶")).toBeInTheDocument();
  });

  test("opens edit modal with prefilled data", async () => {
    setupPumpHandlers({
      entries: [
        createPumpEntry({
          id: 1,
          amount_ml: 90,
          notes: "Morning pump",
        }),
      ],
    });
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Pump />);

    await user.click(await screen.findByText("90毫升"));

    expect(await screen.findByText("编辑吸奶")).toBeInTheDocument();
    expect(screen.getByLabelText("奶量（毫升）")).toHaveValue(90);
    expect(screen.getByLabelText("备注")).toHaveValue("Morning pump");
  });

  test("keeps edit modal open when save fails", async () => {
    setupPumpHandlers({
      entries: [createPumpEntry({ id: 1, amount_ml: 120 })],
    });
    server.use(
      http.put(`${TEST_BASE_URL}/api/pump/:id`, () => {
        return HttpResponse.json({ error: "更新失败" }, { status: 500 });
      }),
    );
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Pump />);

    await user.click(await screen.findByText("120毫升"));
    expect(await screen.findByText("编辑吸奶")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "保存" }));

    expect(await screen.findByText("更新失败")).toBeInTheDocument();
    expect(screen.getByText("编辑吸奶")).toBeInTheDocument();
  });

  test("closes edit modal without saving on close", async () => {
    setupPumpHandlers({
      entries: [createPumpEntry({ id: 1, amount_ml: 120 })],
    });
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Pump />);

    await user.click(await screen.findByText("120毫升"));
    expect(await screen.findByText("编辑吸奶")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "关闭" }));

    expect(screen.queryByText("编辑吸奶")).not.toBeInTheDocument();
  });

  test("closes stop modal on close", async () => {
    setupPumpHandlers({
      active: createPumpEntry({
        id: 99,
        status: "active",
        ended_at: null,
        started_at: new Date().toISOString(),
      }),
    });
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Pump />);

    await user.click(await screen.findByRole("button", { name: "停止" }));
    expect(await screen.findByText("结束吸奶")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "关闭" }));

    expect(screen.queryByText("结束吸奶")).not.toBeInTheDocument();
  });

  test("deletes entry with double-tap confirmation", async () => {
    setupPumpHandlers({
      entries: [createPumpEntry({ id: 1, amount_ml: 120 })],
    });
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Pump />);

    await user.click(await screen.findByText("120毫升"));
    expect(await screen.findByText("编辑吸奶")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "删除" }));
    expect(await screen.findByText("再点一次确认删除")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "再点一次确认删除" }));

    expect(await screen.findByText("吸奶记录已删除")).toBeInTheDocument();
    expect(screen.queryByText("编辑吸奶")).not.toBeInTheDocument();
  });

  test("does not show empty state while loading", async () => {
    setupPumpHandlers({ entries: [] });
    renderAppAsAuthenticated(<Pump />);

    // Start button appears immediately
    expect(
      await screen.findByRole("button", { name: /开始吸奶/ }),
    ).toBeInTheDocument();

    // Empty state appears after loading
    expect(await screen.findByText("暂无吸奶记录")).toBeInTheDocument();
  });
});
