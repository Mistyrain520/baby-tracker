import { describe, test, expect } from "bun:test";
import { http, HttpResponse } from "msw";
import { renderAppAsAuthenticated, screen, userEvent } from "../test/utils";
import { server } from "../test/mocks/server";
import { TEST_BASE_URL } from "../test/global-setup";
import { createGrowthEntry } from "../test/fixtures";
import Growth from "./Growth";

function setupGrowthHandlers(options?: {
  entries?: ReturnType<typeof createGrowthEntry>[];
}) {
  const entries = options?.entries ?? [createGrowthEntry({ id: 1 })];

  server.use(
    http.get(`${TEST_BASE_URL}/api/growth`, () => {
      return HttpResponse.json({ data: { entries } });
    }),
  );
}

describe("Growth", () => {
  test("shows entries with weight in kg", async () => {
    setupGrowthHandlers({
      entries: [
        createGrowthEntry({
          id: 1,
          weight_grams: 4300,
          measured_at: "2026-03-26T09:30:00.000Z",
        }),
      ],
    });
    renderAppAsAuthenticated(<Growth />);

    expect(await screen.findByText(/4\.30/)).toBeInTheDocument();
    expect(screen.getByText("千克")).toBeInTheDocument();
  });

  test("shows entries with height in cm", async () => {
    setupGrowthHandlers({
      entries: [
        createGrowthEntry({
          id: 1,
          weight_grams: null,
          height_mm: 520,
          measured_at: "2026-03-26T09:30:00.000Z",
        }),
      ],
    });
    renderAppAsAuthenticated(<Growth />);

    expect(await screen.findByText(/52\.0/)).toBeInTheDocument();
    expect(screen.getByText("厘米")).toBeInTheDocument();
  });

  test("shows lbs conversion", async () => {
    setupGrowthHandlers({
      entries: [
        createGrowthEntry({
          id: 1,
          weight_grams: 4300,
          measured_at: "2026-03-26T09:30:00.000Z",
        }),
      ],
    });
    renderAppAsAuthenticated(<Growth />);

    expect(await screen.findByText(/9\.5 磅/)).toBeInTheDocument();
  });

  test("shows empty state when no entries", async () => {
    setupGrowthHandlers({ entries: [] });
    renderAppAsAuthenticated(<Growth />);

    expect(await screen.findByText("暂无生长记录")).toBeInTheDocument();
  });

  test("opens add modal via FAB", async () => {
    setupGrowthHandlers({ entries: [] });
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Growth />);

    await user.click(await screen.findByText("添加"));

    expect(await screen.findByText("记录测量")).toBeInTheDocument();
    expect(screen.getByLabelText("体重（千克）")).toBeInTheDocument();
    expect(screen.getByLabelText("身高（厘米）")).toBeInTheDocument();
  });

  test("logs a weight entry and shows success toast", async () => {
    setupGrowthHandlers({ entries: [] });
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Growth />);

    await user.click(await screen.findByText("添加"));
    await user.type(await screen.findByLabelText("体重（千克）"), "4.30");
    await user.click(screen.getByRole("button", { name: "保存" }));

    expect(await screen.findByText("已保存生长记录")).toBeInTheDocument();
  });

  test("save button is disabled when both fields are empty", async () => {
    setupGrowthHandlers({ entries: [] });
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Growth />);

    await user.click(await screen.findByText("添加"));

    expect(screen.getByRole("button", { name: "保存" })).toBeDisabled();
  });

  test("shows error toast when log fails", async () => {
    setupGrowthHandlers({ entries: [] });
    server.use(
      http.post(`${TEST_BASE_URL}/api/growth`, () => {
        return HttpResponse.json({ error: "服务器错误" }, { status: 500 });
      }),
    );
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Growth />);

    await user.click(await screen.findByText("添加"));
    await user.type(await screen.findByLabelText("体重（千克）"), "4.30");
    await user.click(screen.getByRole("button", { name: "保存" }));

    expect(await screen.findByText("服务器错误")).toBeInTheDocument();
  });

  test("opens edit modal when clicking an entry", async () => {
    setupGrowthHandlers({
      entries: [
        createGrowthEntry({
          id: 1,
          weight_grams: 4300,
          measured_at: "2026-03-26T09:30:00.000Z",
        }),
      ],
    });
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Growth />);

    await user.click(await screen.findByText(/4\.30/));

    expect(await screen.findByText("编辑生长记录")).toBeInTheDocument();
  });

  test("opens edit modal with prefilled weight", async () => {
    setupGrowthHandlers({
      entries: [
        createGrowthEntry({
          id: 1,
          weight_grams: 4300,
          measured_at: "2026-03-26T09:30:00.000Z",
        }),
      ],
    });
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Growth />);

    await user.click(await screen.findByText(/4\.30/));

    expect(await screen.findByText("编辑生长记录")).toBeInTheDocument();
    expect(screen.getByLabelText("体重（千克）")).toHaveValue(4.3);
  });

  test("saves edited weight and shows success toast", async () => {
    setupGrowthHandlers({
      entries: [
        createGrowthEntry({
          id: 1,
          weight_grams: 4300,
          measured_at: "2026-03-26T09:30:00.000Z",
        }),
      ],
    });
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Growth />);

    await user.click(await screen.findByText(/4\.30/));
    expect(await screen.findByText("编辑生长记录")).toBeInTheDocument();

    const weightInput = screen.getByLabelText("体重（千克）");
    await user.clear(weightInput);
    await user.type(weightInput, "4.50");
    await user.click(screen.getByRole("button", { name: "保存" }));

    expect(await screen.findByText("生长记录已更新")).toBeInTheDocument();
    expect(screen.queryByText("编辑生长记录")).not.toBeInTheDocument();
  });

  test("saves edited height and shows success toast", async () => {
    setupGrowthHandlers({
      entries: [
        createGrowthEntry({
          id: 1,
          weight_grams: null,
          height_mm: 520,
          measured_at: "2026-03-26T09:30:00.000Z",
        }),
      ],
    });
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Growth />);

    await user.click(await screen.findByText(/52\.0/));
    expect(await screen.findByText("编辑生长记录")).toBeInTheDocument();

    const heightInput = screen.getByLabelText("身高（厘米）");
    await user.clear(heightInput);
    await user.type(heightInput, "54.5");
    await user.click(screen.getByRole("button", { name: "保存" }));

    expect(await screen.findByText("生长记录已更新")).toBeInTheDocument();
    expect(screen.queryByText("编辑生长记录")).not.toBeInTheDocument();
  });

  test("saves edited weight and height together", async () => {
    setupGrowthHandlers({
      entries: [
        createGrowthEntry({
          id: 1,
          weight_grams: 4300,
          height_mm: 520,
          measured_at: "2026-03-26T09:30:00.000Z",
        }),
      ],
    });
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Growth />);

    await user.click(await screen.findByText(/4\.30/));
    expect(await screen.findByText("编辑生长记录")).toBeInTheDocument();

    const weightInput = screen.getByLabelText("体重（千克）");
    await user.clear(weightInput);
    await user.type(weightInput, "4.50");

    const heightInput = screen.getByLabelText("身高（厘米）");
    await user.clear(heightInput);
    await user.type(heightInput, "55.0");

    await user.click(screen.getByRole("button", { name: "保存" }));

    expect(await screen.findByText("生长记录已更新")).toBeInTheDocument();
    expect(screen.queryByText("编辑生长记录")).not.toBeInTheDocument();
  });

  test("keeps edit modal open when save fails", async () => {
    setupGrowthHandlers({
      entries: [
        createGrowthEntry({
          id: 1,
          weight_grams: 4300,
          measured_at: "2026-03-26T09:30:00.000Z",
        }),
      ],
    });
    server.use(
      http.put(`${TEST_BASE_URL}/api/growth/:id`, () => {
        return HttpResponse.json({ error: "更新失败" }, { status: 500 });
      }),
    );
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Growth />);

    await user.click(await screen.findByText(/4\.30/));
    expect(await screen.findByText("编辑生长记录")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "保存" }));

    expect(await screen.findByText("更新失败")).toBeInTheDocument();
    expect(screen.getByText("编辑生长记录")).toBeInTheDocument();
  });

  test("closes edit modal without saving on close", async () => {
    setupGrowthHandlers({
      entries: [
        createGrowthEntry({
          id: 1,
          weight_grams: 4300,
          measured_at: "2026-03-26T09:30:00.000Z",
        }),
      ],
    });
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Growth />);

    await user.click(await screen.findByText(/4\.30/));
    expect(await screen.findByText("编辑生长记录")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "关闭" }));

    expect(screen.queryByText("编辑生长记录")).not.toBeInTheDocument();
  });

  test("deletes entry with double-tap confirmation", async () => {
    setupGrowthHandlers({
      entries: [
        createGrowthEntry({
          id: 1,
          weight_grams: 4300,
          measured_at: "2026-03-26T09:30:00.000Z",
        }),
      ],
    });
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Growth />);

    await user.click(await screen.findByText(/4\.30/));
    expect(await screen.findByText("编辑生长记录")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "删除" }));
    expect(await screen.findByText("再点一次确认删除")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "再点一次确认删除" }));

    expect(await screen.findByText("生长记录已删除")).toBeInTheDocument();
    expect(screen.queryByText("编辑生长记录")).not.toBeInTheDocument();
  });

  test("shows notes in entry list", async () => {
    setupGrowthHandlers({
      entries: [
        createGrowthEntry({
          id: 1,
          weight_grams: 4300,
          notes: "Day 36 weigh-in",
          measured_at: "2026-03-26T09:30:00.000Z",
        }),
      ],
    });
    renderAppAsAuthenticated(<Growth />);

    expect(await screen.findByText("Day 36 weigh-in")).toBeInTheDocument();
  });

  test("shows both weight and height when present", async () => {
    setupGrowthHandlers({
      entries: [
        createGrowthEntry({
          id: 1,
          weight_grams: 4300,
          height_mm: 545,
          measured_at: "2026-03-26T09:30:00.000Z",
        }),
      ],
    });
    renderAppAsAuthenticated(<Growth />);

    expect(await screen.findByText(/4\.30/)).toBeInTheDocument();
    expect(screen.getByText(/54\.5/)).toBeInTheDocument();
  });
});
