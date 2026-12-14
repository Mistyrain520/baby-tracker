import { describe, test, expect } from "bun:test";
import {
  cn,
  formatDuration,
  formatTimerDisplay,
  formatTimeSince,
  formatRelativeDay,
  formatTime,
  formatDate,
  formatFrequency,
  getGreeting,
  getLocalDate,
  getToday,
} from "./utils";

describe("cn", () => {
  test("joins class names", () => {
    expect(cn("a", "b", "c")).toBe("a b c");
  });

  test("filters falsy values", () => {
    expect(cn("a", false, null, undefined, "b")).toBe("a b");
  });

  test("returns empty string for no classes", () => {
    expect(cn()).toBe("");
  });
});

describe("formatDuration", () => {
  test("formats seconds only", () => {
    expect(formatDuration(45)).toBe("45秒");
  });

  test("formats minutes and seconds", () => {
    expect(formatDuration(125)).toBe("2分钟5秒");
  });

  test("formats hours and minutes", () => {
    expect(formatDuration(3725)).toBe("1小时2分钟");
  });

  test("formats zero", () => {
    expect(formatDuration(0)).toBe("0秒");
  });
});

describe("formatTimerDisplay", () => {
  test("formats with minutes and seconds", () => {
    expect(formatTimerDisplay(65)).toBe("01:05");
  });

  test("formats with hours", () => {
    expect(formatTimerDisplay(3661)).toBe("01:01:01");
  });

  test("formats zero", () => {
    expect(formatTimerDisplay(0)).toBe("00:00");
  });
});

describe("formatTimeSince", () => {
  test("returns '刚刚' for recent times", () => {
    const now = new Date().toISOString();
    expect(formatTimeSince(now)).toBe("刚刚");
  });

  test("returns minutes ago", () => {
    const fiveMinAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString();
    expect(formatTimeSince(fiveMinAgo)).toBe("5分钟前");
  });

  test("returns hours and minutes ago", () => {
    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
    expect(formatTimeSince(twoHoursAgo)).toBe("2小时前");
  });
});

describe("formatRelativeDay", () => {
  test("returns empty string for today", () => {
    const now = new Date().toISOString();
    expect(formatRelativeDay(now)).toBe("");
  });

  test("returns '昨天' for yesterday", () => {
    const yesterday = new Date(Date.now() - 86400000).toISOString();
    expect(formatRelativeDay(yesterday)).toBe("昨天");
  });

  test("returns days ago for older dates", () => {
    const threeDaysAgo = new Date(Date.now() - 3 * 86400000).toISOString();
    expect(formatRelativeDay(threeDaysAgo)).toBe("3天前");
  });
});

describe("formatTime", () => {
  test("formats ISO string to HH:MM", () => {
    const result = formatTime("2026-01-15T14:30:00Z");
    // Result depends on timezone, just check format
    expect(result).toMatch(/^\d{2}:\d{2}$/);
  });
});

describe("formatDate", () => {
  test("formats date string", () => {
    const result = formatDate("2026-03-23");
    expect(result).toMatch(/周[一二三四五六日]/);
    expect(result).toContain("23");
    expect(result).toContain("3月");
  });
});

describe("formatFrequency", () => {
  test("returns '每天' for 1 day", () => {
    expect(formatFrequency(1)).toBe("每天");
  });

  test("returns '每周' for 7 days", () => {
    expect(formatFrequency(7)).toBe("每周");
  });

  test("returns '每 N 天' for other values", () => {
    expect(formatFrequency(3)).toBe("每 3 天");
  });
});

describe("getGreeting", () => {
  test("returns a greeting string", () => {
    const result = getGreeting();
    expect(["早上好", "下午好", "晚上好"].includes(result)).toBe(true);
  });
});

describe("getLocalDate", () => {
  test("early-morning Shanghai time counts as that local day, not the UTC day", () => {
    // 03:33 on 2026-12-12 in Asia/Shanghai is still 2026-12-11 in UTC;
    // slicing the ISO string would bucket it into the previous day.
    expect(getLocalDate("2026-12-11T19:33:00.000Z", "Asia/Shanghai")).toBe(
      "2026-12-12",
    );
    expect(getLocalDate("2026-12-11T23:10:00.000Z", "Asia/Shanghai")).toBe(
      "2026-12-12",
    );
  });

  test("getToday is the local date of now", () => {
    expect(getToday()).toBe(getLocalDate(new Date().toISOString()));
  });
});
