export function cn(
  ...classes: (string | boolean | undefined | null)[]
): string {
  return classes.filter(Boolean).join(" ");
}

export function formatDuration(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;

  if (hrs > 0) {
    return `${hrs}小时${mins > 0 ? `${mins}分钟` : ""}`;
  }
  if (mins > 0) {
    return `${mins}分钟${secs > 0 ? `${secs}秒` : ""}`;
  }
  return `${secs}秒`;
}

export function formatTimerDisplay(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;

  const pad = (n: number) => n.toString().padStart(2, "0");

  if (hrs > 0) {
    return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}

export function formatTimeSince(isoString: string): string {
  const diff = Date.now() - new Date(isoString).getTime();
  const mins = Math.floor(diff / 60000);
  const hrs = Math.floor(mins / 60);

  if (mins < 1) return "刚刚";
  if (mins < 60) return `${mins}分钟前`;
  if (hrs < 24) {
    const remainingMins = mins % 60;
    return `${hrs}小时${remainingMins > 0 ? `${remainingMins}分钟` : ""}前`;
  }
  const days = Math.floor(hrs / 24);
  return `${days}天前`;
}

export function formatRelativeDay(isoString: string): string {
  const entryDate = new Date(isoString);
  const now = new Date();
  // Compare calendar days in local time
  const entryDay = new Date(
    entryDate.getFullYear(),
    entryDate.getMonth(),
    entryDate.getDate(),
  );
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round(
    (today.getTime() - entryDay.getTime()) / 86400000,
  );
  if (diffDays === 0) return "";
  if (diffDays === 1) return "昨天";
  return `${diffDays}天前`;
}

export function formatTime(isoString: string): string {
  const date = new Date(isoString);
  return date.toLocaleTimeString("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export function formatDate(dateStr: string): string {
  const date = new Date(dateStr + "T00:00:00");
  return date.toLocaleDateString("zh-CN", {
    weekday: "short",
    day: "numeric",
    month: "long",
  });
}

/**
 * Calendar date ("YYYY-MM-DD") of an ISO timestamp in the given timezone
 * (defaults to the device's local timezone). Timestamps from the API are
 * UTC, so slicing the first 10 characters gives the UTC date — wrong for
 * early-morning local times east of UTC.
 */
export function getLocalDate(
  isoString: string,
  timeZone: string = Intl.DateTimeFormat().resolvedOptions().timeZone,
): string {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(new Date(isoString));
}

export function getToday(): string {
  return getLocalDate(new Date().toISOString());
}

export function formatFrequency(days: number): string {
  if (days === 1) return "每天";
  if (days === 7) return "每周";
  return `每 ${days} 天`;
}

export function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "早上好";
  if (hour < 17) return "下午好";
  return "晚上好";
}
