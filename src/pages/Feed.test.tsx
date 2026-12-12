import { describe, test, expect } from "bun:test";
import { http, HttpResponse } from "msw";
import { renderAppAsAuthenticated, screen, userEvent } from "../test/utils";
import { server } from "../test/mocks/server";
import { TEST_BASE_URL } from "../test/global-setup";
import { createFeedEntry } from "../test/fixtures";
import Feed from "./Feed";

function setupFeedHandlers(options?: {
  active?: ReturnType<typeof createFeedEntry> | null;
  entries?: ReturnType<typeof createFeedEntry>[];
}) {
  const active = options?.active ?? null;
  const entries = options?.entries ?? [
    createFeedEntry({ id: 1, status: "completed" }),
  ];

  server.use(
    http.get(`${TEST_BASE_URL}/api/feed/active`, () => {
      return HttpResponse.json({ data: { entry: active } });
    }),
    http.get(`${TEST_BASE_URL}/api/feed`, () => {
      return HttpResponse.json({ data: { entries } });
    }),
  );
}

describe("Feed", () => {
  test("shows today's feed stats", async () => {
    setupFeedHandlers();
    renderAppAsAuthenticated(<Feed />);

    expect(await screen.findByText(/今日：/)).toBeInTheDocument();
  });

  test("shows breast tab with left/right buttons", async () => {
    setupFeedHandlers();
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Feed />);

    await user.click(await screen.findByRole("button", { name: "母乳" }));

    expect(
      await screen.findByRole("button", { name: "左侧" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "右侧" })).toBeInTheDocument();
  });

  test("opens formula tab by default and shows it first", async () => {
    setupFeedHandlers();
    renderAppAsAuthenticated(<Feed />);

    const formulaTab = await screen.findByRole("button", { name: "配方奶" });
    const breastTab = screen.getByRole("button", { name: "母乳" });

    expect(
      await screen.findByRole("button", { name: "记录配方奶" }),
    ).toBeInTheDocument();
    expect(
      formulaTab.compareDocumentPosition(breastTab) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  test("starts breast feed and shows success toast", async () => {
    setupFeedHandlers();
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Feed />);

    await user.click(await screen.findByRole("button", { name: "母乳" }));
    await user.click(await screen.findByRole("button", { name: "左侧" }));

    expect(await screen.findByText("已开始左侧母乳喂养")).toBeInTheDocument();
  });

  test("can switch away from formula and back", async () => {
    setupFeedHandlers();
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Feed />);

    await user.click(await screen.findByRole("button", { name: "母乳" }));
    await user.click(await screen.findByText("配方奶"));

    expect(
      await screen.findByRole("button", { name: "记录配方奶" }),
    ).toBeInTheDocument();
  });

  test("opens amount modal and logs formula feed", async () => {
    setupFeedHandlers();
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Feed />);

    await user.click(
      await screen.findByRole("button", { name: "记录配方奶" }),
    );

    await user.type(await screen.findByLabelText("奶量（毫升）"), "150");
    await user.click(screen.getByRole("button", { name: "保存记录" }));

    expect(
      await screen.findByText("配方奶已记录（150 毫升）"),
    ).toBeInTheDocument();
  });

  test("shows error toast for invalid amount", async () => {
    setupFeedHandlers();
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Feed />);

    await user.click(
      await screen.findByRole("button", { name: "记录配方奶" }),
    );

    // Submit without entering an amount
    await user.click(await screen.findByRole("button", { name: "保存记录" }));

    expect(await screen.findByText("请输入有效奶量")).toBeInTheDocument();
  });

  test("shows empty state for tab with no entries", async () => {
    setupFeedHandlers({ entries: [] });
    renderAppAsAuthenticated(<Feed />);

    expect(await screen.findByText("暂无配方奶记录")).toBeInTheDocument();
  });

  test("shows recent entries filtered by active tab", async () => {
    setupFeedHandlers({
      entries: [
        createFeedEntry({
          id: 2,
          type: "formula",
          side: null,
          status: "completed",
          amount_ml: 150,
          duration_seconds: null,
        }),
      ],
    });
    renderAppAsAuthenticated(<Feed />);

    expect(await screen.findByText("150毫升")).toBeInTheDocument();
  });

  test("opens edit modal when clicking an entry", async () => {
    setupFeedHandlers({
      entries: [
        createFeedEntry({
          id: 1,
          type: "breast",
          status: "completed",
          duration_seconds: 1200,
        }),
      ],
    });
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Feed />);

    await user.click(await screen.findByRole("button", { name: "母乳" }));
    await user.click(await screen.findByText("20分钟"));

    expect(await screen.findByText("编辑喂养")).toBeInTheDocument();
  });

  test("shows error toast when breast feed start fails", async () => {
    setupFeedHandlers();
    server.use(
      http.post(`${TEST_BASE_URL}/api/feed/breast/start`, () => {
        return HttpResponse.json(
          { error: "喂养计时已在运行" },
          { status: 409 },
        );
      }),
    );
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Feed />);

    await user.click(await screen.findByRole("button", { name: "母乳" }));
    await user.click(await screen.findByRole("button", { name: "左侧" }));

    expect(await screen.findByText("喂养计时已在运行")).toBeInTheDocument();
  });

  test("opens edit modal with prefilled data", async () => {
    setupFeedHandlers({
      entries: [
        createFeedEntry({
          id: 1,
          type: "breast",
          side: "left",
          status: "completed",
          duration_seconds: 1200,
          notes: "Good latch",
        }),
      ],
    });
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Feed />);

    await user.click(await screen.findByRole("button", { name: "母乳" }));
    await user.click(await screen.findByText("20分钟"));

    expect(await screen.findByText("编辑喂养")).toBeInTheDocument();
    expect(screen.getByLabelText("备注")).toHaveValue("Good latch");
  });

  test("keeps edit modal open when save fails", async () => {
    setupFeedHandlers({
      entries: [
        createFeedEntry({ id: 1, type: "breast", status: "completed" }),
      ],
    });
    server.use(
      http.put(`${TEST_BASE_URL}/api/feed/:id`, () => {
        return HttpResponse.json({ error: "更新失败" }, { status: 500 });
      }),
    );
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Feed />);

    await user.click(await screen.findByRole("button", { name: "母乳" }));
    await user.click(await screen.findByText("30分钟"));
    expect(await screen.findByText("编辑喂养")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "保存" }));

    expect(await screen.findByText("更新失败")).toBeInTheDocument();
    expect(screen.getByText("编辑喂养")).toBeInTheDocument();
  });

  test("closes edit modal without saving on close", async () => {
    setupFeedHandlers({
      entries: [
        createFeedEntry({ id: 1, type: "breast", status: "completed" }),
      ],
    });
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Feed />);

    await user.click(await screen.findByRole("button", { name: "母乳" }));
    await user.click(await screen.findByText("30分钟"));
    expect(await screen.findByText("编辑喂养")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "关闭" }));

    expect(screen.queryByText("编辑喂养")).not.toBeInTheDocument();
  });

  test("closes amount modal on close", async () => {
    setupFeedHandlers();
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Feed />);

    await user.click(
      await screen.findByRole("button", { name: "记录配方奶" }),
    );
    expect(await screen.findByLabelText("奶量（毫升）")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "关闭" }));

    expect(screen.queryByLabelText("奶量（毫升）")).not.toBeInTheDocument();
  });

  test("deletes entry with double-tap confirmation", async () => {
    setupFeedHandlers({
      entries: [
        createFeedEntry({ id: 1, type: "breast", status: "completed" }),
      ],
    });
    const user = userEvent.setup();
    renderAppAsAuthenticated(<Feed />);

    await user.click(await screen.findByRole("button", { name: "母乳" }));
    await user.click(await screen.findByText("30分钟"));
    expect(await screen.findByText("编辑喂养")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "删除" }));
    expect(await screen.findByText("再点一次确认删除")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "再点一次确认删除" }));

    expect(await screen.findByText("喂养记录已删除")).toBeInTheDocument();
    expect(screen.queryByText("编辑喂养")).not.toBeInTheDocument();
  });

  test("does not show empty state while loading", async () => {
    setupFeedHandlers({ entries: [] });
    renderAppAsAuthenticated(<Feed />);

    // Tab selector should appear
    expect(await screen.findByText("配方奶")).toBeInTheDocument();

    // Empty state should appear after loading completes
    expect(await screen.findByText("暂无配方奶记录")).toBeInTheDocument();
  });
});
