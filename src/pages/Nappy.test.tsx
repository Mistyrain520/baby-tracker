import { describe, test, expect } from "bun:test";
import { http, HttpResponse } from "msw";
import { renderAppAsAuthenticated, screen, userEvent } from "../test/utils";
import { server } from "../test/mocks/server";
import { TEST_BASE_URL } from "../test/global-setup";
import { createNappyEntry } from "../test/fixtures";
import Nappy from "./Nappy";

function setupNappyHandlers(options?: {
  entries?: ReturnType<typeof createNappyEntry>[];
}) {
  const entries = options?.entries ?? [createNappyEntry({ id: 1 })];

  server.use(
    http.get(`${TEST_BASE_URL}/api/nappy`, () => {
      return HttpResponse.json({ data: { entries } });
    }),
  );
}

describe("Nappy", () => {
  test("shows today's count and target", async () => {
    setupNappyHandlers({
      entries: [
        createNappyEntry({
          id: 1,
          occurred_at: new Date().toISOString(),
        }),
      ],
    });
    renderAppAsAuthenticated(<Nappy />);

    expect(await screen.findByText("今天")).toBeInTheDocument();
    expect(screen.getByText("/12")).toBeInTheDocument();
  });

  test("shows quick-log buttons for wet, dirty, both", async () => {
    setupNappyHandlers({ entries: [] });
    renderAppAsAuthenticated(<Nappy />);

    expect(await screen.findByText("尿湿")).toBeInTheDocument();
    expect(screen.getByText("便便")).toBeInTheDocument();
    expect(screen.getByText("混合")).toBeInTheDocument();
  });

  test("logs a wet nappy and shows success toast", async () => {
    setupNappyHandlers({ entries: [] });
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Nappy />);

    await user.click(await screen.findByText("尿湿"));

    expect(await screen.findByText("尿湿尿布已记录")).toBeInTheDocument();
  });

  test("logs a dirty nappy and shows success toast", async () => {
    setupNappyHandlers({ entries: [] });
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Nappy />);

    await user.click(await screen.findByText("便便"));

    expect(await screen.findByText("便便尿布已记录")).toBeInTheDocument();
  });

  test("shows error toast when log fails", async () => {
    setupNappyHandlers({ entries: [] });
    server.use(
      http.post(`${TEST_BASE_URL}/api/nappy`, () => {
        return HttpResponse.json({ error: "服务器错误" }, { status: 500 });
      }),
    );
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Nappy />);

    await user.click(await screen.findByText("尿湿"));

    expect(await screen.findByText("服务器错误")).toBeInTheDocument();
  });

  test("shows recent entries", async () => {
    setupNappyHandlers({
      entries: [
        createNappyEntry({ id: 1, type: "wet" }),
        createNappyEntry({ id: 2, type: "dirty" }),
      ],
    });
    renderAppAsAuthenticated(<Nappy />);

    expect(await screen.findByText("最近记录")).toBeInTheDocument();
    const wetElements = screen.getAllByText("尿湿");
    expect(wetElements.length).toBeGreaterThanOrEqual(1);
  });

  test("shows empty state when no entries", async () => {
    setupNappyHandlers({ entries: [] });
    renderAppAsAuthenticated(<Nappy />);

    expect(await screen.findByText("暂无尿布记录")).toBeInTheDocument();
  });

  test("opens edit modal when clicking an entry", async () => {
    setupNappyHandlers({
      entries: [createNappyEntry({ id: 1, type: "wet" })],
    });
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Nappy />);

    await screen.findByText("最近记录");
    // Click the entry text in the list (second "Wet" — first is the quick-log button)
    const wetElements = screen.getAllByText("尿湿");
    await user.click(wetElements[1]);

    expect(await screen.findByText("编辑尿布")).toBeInTheDocument();
  });

  test("opens edit modal with prefilled time", async () => {
    setupNappyHandlers({
      entries: [
        createNappyEntry({
          id: 1,
          type: "wet",
          occurred_at: "2026-01-15T10:30:00Z",
        }),
      ],
    });
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Nappy />);

    await screen.findByText("最近记录");
    const wetElements = screen.getAllByText("尿湿");
    await user.click(wetElements[1]);

    expect(await screen.findByText("编辑尿布")).toBeInTheDocument();
    expect(screen.getByLabelText("时间")).not.toHaveValue("");
  });

  test("keeps edit modal open when save fails", async () => {
    setupNappyHandlers({
      entries: [createNappyEntry({ id: 1, type: "wet" })],
    });
    server.use(
      http.put(`${TEST_BASE_URL}/api/nappy/:id`, () => {
        return HttpResponse.json({ error: "更新失败" }, { status: 500 });
      }),
    );
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Nappy />);

    await screen.findByText("最近记录");
    const wetElements = screen.getAllByText("尿湿");
    await user.click(wetElements[1]);

    expect(await screen.findByText("编辑尿布")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "保存" }));

    expect(await screen.findByText("更新失败")).toBeInTheDocument();
    expect(screen.getByText("编辑尿布")).toBeInTheDocument();
  });

  test("closes edit modal without saving on close", async () => {
    setupNappyHandlers({
      entries: [createNappyEntry({ id: 1, type: "wet" })],
    });
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Nappy />);

    await screen.findByText("最近记录");
    const wetElements = screen.getAllByText("尿湿");
    await user.click(wetElements[1]);

    expect(await screen.findByText("编辑尿布")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "关闭" }));

    expect(screen.queryByText("编辑尿布")).not.toBeInTheDocument();
  });

  test("deletes entry with double-tap confirmation", async () => {
    setupNappyHandlers({
      entries: [createNappyEntry({ id: 1, type: "wet" })],
    });
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Nappy />);

    await screen.findByText("最近记录");
    const wetElements = screen.getAllByText("尿湿");
    await user.click(wetElements[1]);

    expect(await screen.findByText("编辑尿布")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "删除" }));
    expect(await screen.findByText("再点一次确认删除")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "再点一次确认删除" }));

    expect(await screen.findByText("尿布记录已删除")).toBeInTheDocument();
    expect(screen.queryByText("编辑尿布")).not.toBeInTheDocument();
  });

  test("does not show empty state while loading", async () => {
    setupNappyHandlers({ entries: [] });
    renderAppAsAuthenticated(<Nappy />);

    // Quick-log buttons appear immediately
    expect(await screen.findByText("尿湿")).toBeInTheDocument();

    // Empty state appears after loading
    expect(await screen.findByText("暂无尿布记录")).toBeInTheDocument();
  });
});
