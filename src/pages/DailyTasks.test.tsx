import { describe, test, expect } from "bun:test";
import { http, HttpResponse } from "msw";
import { renderAppAsAuthenticated, screen, userEvent } from "../test/utils";
import { server } from "../test/mocks/server";
import { TEST_BASE_URL } from "../test/global-setup";
import DailyTasks from "./DailyTasks";

interface TaskWithStatus {
  id: number;
  name: string;
  frequency_days: number;
  start_date: string | null;
  is_due: boolean;
  is_completed_today: boolean;
  last_completed_at: string | null;
  next_due_date: string | null;
}

function createTask(overrides?: Partial<TaskWithStatus>): TaskWithStatus {
  return {
    id: 1,
    name: "Vitamin D",
    frequency_days: 1,
    start_date: null,
    is_due: true,
    is_completed_today: false,
    last_completed_at: null,
    next_due_date: null,
    ...overrides,
  };
}

function setupDailyTasksHandlers(options?: { tasks?: TaskWithStatus[] }) {
  const tasks = options?.tasks ?? [createTask()];

  server.use(
    http.get(`${TEST_BASE_URL}/api/daily-tasks`, () => {
      return HttpResponse.json({ data: { tasks } });
    }),
  );
}

describe("DailyTasks", () => {
  test("shows due tasks and completed tasks in sections", async () => {
    setupDailyTasksHandlers({
      tasks: [
        createTask({
          id: 1,
          name: "Vitamin D",
          is_due: true,
          is_completed_today: false,
        }),
        createTask({
          id: 2,
          name: "Tummy time",
          is_due: true,
          is_completed_today: true,
        }),
      ],
    });
    renderAppAsAuthenticated(<DailyTasks />);

    expect(await screen.findByText("今日待办")).toBeInTheDocument();
    expect(screen.getByText("已完成")).toBeInTheDocument();
    expect(screen.getByText("Vitamin D")).toBeInTheDocument();
    expect(screen.getByText("Tummy time")).toBeInTheDocument();
  });

  test("shows empty state when no tasks", async () => {
    setupDailyTasksHandlers({ tasks: [] });
    renderAppAsAuthenticated(<DailyTasks />);

    expect(await screen.findByText("暂无任务")).toBeInTheDocument();
    expect(
      screen.getByText("点击“添加”创建第一个周期性任务"),
    ).toBeInTheDocument();
  });

  test("completes a due task", async () => {
    setupDailyTasksHandlers({
      tasks: [createTask({ id: 1, name: "Vitamin D", is_due: true })],
    });
    const user = userEvent.setup();
    renderAppAsAuthenticated(<DailyTasks />);

    await user.click(
      await screen.findByRole("button", { name: "完成Vitamin D" }),
    );

    // The page refreshes after completing
    expect(await screen.findByText("Vitamin D")).toBeInTheDocument();
  });

  test("uncompletes a completed task", async () => {
    setupDailyTasksHandlers({
      tasks: [
        createTask({
          id: 1,
          name: "Vitamin D",
          is_due: true,
          is_completed_today: true,
        }),
      ],
    });
    const user = userEvent.setup();
    renderAppAsAuthenticated(<DailyTasks />);

    await user.click(
      await screen.findByRole("button", { name: "取消完成Vitamin D" }),
    );

    expect(await screen.findByText("Vitamin D")).toBeInTheDocument();
  });

  test("opens add modal and creates a task", async () => {
    setupDailyTasksHandlers({ tasks: [] });
    const user = userEvent.setup();
    renderAppAsAuthenticated(<DailyTasks />);

    await user.click(await screen.findByText("添加"));
    await user.type(await screen.findByLabelText("任务名称"), "Bath time");
    await user.click(screen.getByRole("button", { name: "添加任务" }));

    expect(await screen.findByText("任务已创建")).toBeInTheDocument();
  });

  test("opens edit modal when clicking a task", async () => {
    setupDailyTasksHandlers({
      tasks: [createTask({ id: 1, name: "Vitamin D", is_due: true })],
    });
    const user = userEvent.setup();
    renderAppAsAuthenticated(<DailyTasks />);

    await user.click(await screen.findByText("Vitamin D"));

    expect(await screen.findByText("编辑任务")).toBeInTheDocument();
  });

  test("shows error toast when complete fails", async () => {
    setupDailyTasksHandlers({
      tasks: [createTask({ id: 1, name: "Vitamin D", is_due: true })],
    });
    server.use(
      http.post(`${TEST_BASE_URL}/api/daily-tasks/:id/complete`, () => {
        return HttpResponse.json({ error: "完成失败" }, { status: 500 });
      }),
    );
    const user = userEvent.setup();
    renderAppAsAuthenticated(<DailyTasks />);

    await user.click(
      await screen.findByRole("button", { name: "完成Vitamin D" }),
    );

    expect(await screen.findByText("完成失败")).toBeInTheDocument();
  });

  test("shows upcoming tasks section", async () => {
    setupDailyTasksHandlers({
      tasks: [
        createTask({
          id: 1,
          name: "Weekly bath",
          frequency_days: 7,
          is_due: false,
          is_completed_today: false,
          next_due_date: "2026-03-25",
        }),
      ],
    });
    renderAppAsAuthenticated(<DailyTasks />);

    expect(await screen.findByText("即将到期")).toBeInTheDocument();
    expect(screen.getByText("Weekly bath")).toBeInTheDocument();
  });

  test("opens edit modal with prefilled data", async () => {
    setupDailyTasksHandlers({
      tasks: [
        createTask({
          id: 1,
          name: "Vitamin D",
          frequency_days: 1,
          is_due: true,
        }),
      ],
    });
    const user = userEvent.setup();
    renderAppAsAuthenticated(<DailyTasks />);

    await user.click(await screen.findByText("Vitamin D"));

    expect(await screen.findByText("编辑任务")).toBeInTheDocument();
    expect(screen.getByLabelText("任务名称")).toHaveValue("Vitamin D");
    expect(screen.getByLabelText("频率（天）")).toHaveValue(1);
  });

  test("keeps edit modal open when save fails", async () => {
    setupDailyTasksHandlers({
      tasks: [createTask({ id: 1, name: "Vitamin D", is_due: true })],
    });
    server.use(
      http.put(`${TEST_BASE_URL}/api/daily-tasks/:id`, () => {
        return HttpResponse.json({ error: "更新失败" }, { status: 500 });
      }),
    );
    const user = userEvent.setup();
    renderAppAsAuthenticated(<DailyTasks />);

    await user.click(await screen.findByText("Vitamin D"));
    expect(await screen.findByText("编辑任务")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "保存" }));

    expect(await screen.findByText("更新失败")).toBeInTheDocument();
    expect(screen.getByText("编辑任务")).toBeInTheDocument();
  });

  test("closes add modal without saving on close", async () => {
    setupDailyTasksHandlers({ tasks: [] });
    const user = userEvent.setup();
    renderAppAsAuthenticated(<DailyTasks />);

    await user.click(await screen.findByText("添加"));
    expect(await screen.findByText("新建任务")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "关闭" }));

    expect(screen.queryByText("新建任务")).not.toBeInTheDocument();
  });

  test("keeps add modal open when create fails", async () => {
    setupDailyTasksHandlers({ tasks: [] });
    server.use(
      http.post(`${TEST_BASE_URL}/api/daily-tasks`, () => {
        return HttpResponse.json({ error: "创建失败" }, { status: 500 });
      }),
    );
    const user = userEvent.setup();
    renderAppAsAuthenticated(<DailyTasks />);

    await user.click(await screen.findByText("添加"));
    await user.type(await screen.findByLabelText("任务名称"), "Bath time");
    await user.click(screen.getByRole("button", { name: "添加任务" }));

    expect(await screen.findByText("创建失败")).toBeInTheDocument();
    expect(screen.getByText("新建任务")).toBeInTheDocument();
  });

  test("deletes task with double-tap confirmation", async () => {
    setupDailyTasksHandlers({
      tasks: [createTask({ id: 1, name: "Vitamin D", is_due: true })],
    });
    const user = userEvent.setup();
    renderAppAsAuthenticated(<DailyTasks />);

    await user.click(await screen.findByText("Vitamin D"));
    expect(await screen.findByText("编辑任务")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "删除" }));
    expect(await screen.findByText("再点一次确认删除")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "再点一次确认删除" }));

    expect(await screen.findByText("任务已删除")).toBeInTheDocument();
    expect(screen.queryByText("编辑任务")).not.toBeInTheDocument();
  });

  test("does not show empty state while loading", async () => {
    setupDailyTasksHandlers({ tasks: [] });
    renderAppAsAuthenticated(<DailyTasks />);

    // Add button appears in header immediately
    expect(await screen.findByText("添加")).toBeInTheDocument();

    // Empty state appears after loading
    expect(await screen.findByText("暂无任务")).toBeInTheDocument();
  });
});
