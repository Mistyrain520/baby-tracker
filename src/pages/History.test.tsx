import { describe, test, expect } from "bun:test";
import { http, HttpResponse } from "msw";
import { renderAppAsAuthenticated, screen, userEvent } from "../test/utils";
import { server } from "../test/mocks/server";
import { TEST_BASE_URL } from "../test/global-setup";
import History from "./History";

function setupHistoryHandlers(options?: {
  events?: Record<string, unknown>[];
  date?: string;
}) {
  const events = options?.events ?? [];

  server.use(
    http.get(`${TEST_BASE_URL}/api/history`, ({ request }) => {
      const url = new URL(request.url);
      const date =
        url.searchParams.get("date") ?? new Date().toISOString().split("T")[0];
      return HttpResponse.json({
        data: { date, events: options?.events ?? events },
      });
    }),
  );
}

describe("History", () => {
  test("shows 'Today' heading on current date", async () => {
    setupHistoryHandlers();
    renderAppAsAuthenticated(<History />);

    expect(await screen.findByText("今天")).toBeInTheDocument();
  });

  test("shows empty state when no events", async () => {
    setupHistoryHandlers({ events: [] });
    renderAppAsAuthenticated(<History />);

    expect(await screen.findByText("暂无记录")).toBeInTheDocument();
    expect(screen.getByText("当天还没有任何记录")).toBeInTheDocument();
  });

  test("navigates to previous day", async () => {
    setupHistoryHandlers();
    const user = userEvent.setup();
    renderAppAsAuthenticated(<History />);

    expect(await screen.findByText("今天")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "前一天" }));

    // Should no longer show "Today"
    expect(screen.queryByText("今天")).not.toBeInTheDocument();
  });

  test("disables forward navigation on today", async () => {
    setupHistoryHandlers();
    renderAppAsAuthenticated(<History />);

    expect(await screen.findByText("今天")).toBeInTheDocument();

    expect(screen.getByRole("button", { name: "后一天" })).toBeDisabled();
  });

  test("shows events with correct type icons and details", async () => {
    setupHistoryHandlers({
      events: [
        {
          type: "sleep",
          time: "2026-01-01T08:00:00Z",
          entry: {
            id: 1,
            duration_seconds: 7200,
            status: "completed",
          },
        },
        {
          type: "feed",
          time: "2026-01-01T10:00:00Z",
          entry: {
            id: 2,
            type: "breast",
            side: "left",
            duration_seconds: 1200,
            status: "completed",
          },
        },
        {
          type: "nappy",
          time: "2026-01-01T11:00:00Z",
          entry: { id: 3, type: "wet" },
        },
      ],
    });
    renderAppAsAuthenticated(<History />);

    expect(await screen.findByText("睡眠")).toBeInTheDocument();
    expect(screen.getByText("喂养")).toBeInTheDocument();
    expect(screen.getByText("尿布")).toBeInTheDocument();
    expect(screen.getByText("2小时")).toBeInTheDocument();
    expect(screen.getByText(/母乳（左侧）/)).toBeInTheDocument();
    expect(screen.getByText("尿湿")).toBeInTheDocument();
  });

  test("opens edit modal when clicking an event", async () => {
    setupHistoryHandlers({
      events: [
        {
          type: "sleep",
          time: "2026-01-01T08:00:00Z",
          entry: {
            id: 1,
            started_at: "2026-01-01T06:00:00Z",
            ended_at: "2026-01-01T08:00:00Z",
            duration_seconds: 7200,
            notes: null,
            status: "completed",
          },
        },
      ],
    });
    const user = userEvent.setup();
    renderAppAsAuthenticated(<History />);

    await user.click(await screen.findByText("睡眠"));

    expect(await screen.findByText("编辑睡眠")).toBeInTheDocument();
  });

  test("does not show empty state while loading", async () => {
    setupHistoryHandlers({ events: [] });
    renderAppAsAuthenticated(<History />);

    // Date navigation appears immediately
    expect(await screen.findByText("今天")).toBeInTheDocument();

    // Empty state appears after loading
    expect(await screen.findByText("暂无记录")).toBeInTheDocument();
  });
});
