import {
  BREAST_SIDES,
  FEED_TYPES,
  NAPPY_TYPES,
  TIMER_STATUSES,
} from "../../shared/constants";

export type FeedType = (typeof FEED_TYPES)[number];
export type NappyType = (typeof NAPPY_TYPES)[number];
export type BreastSide = (typeof BREAST_SIDES)[number];
export type TimerStatus = (typeof TIMER_STATUSES)[number];

const feedTypeLabels: Record<FeedType, string> = {
  breast: "母乳",
  formula: "配方奶",
  expressed: "挤母乳",
};

const nappyTypeLabels: Record<NappyType, string> = {
  wet: "尿湿",
  dirty: "便便",
  both: "混合",
};

const breastSideLabels: Record<BreastSide, string> = {
  left: "左侧",
  right: "右侧",
};

const timerStatusLabels: Record<TimerStatus, string> = {
  active: "进行中",
  paused: "已暂停",
  completed: "已完成",
};

export function feedTypeLabel(type: string): string {
  return feedTypeLabels[type as FeedType] ?? type;
}

export function nappyTypeLabel(type: string): string {
  return nappyTypeLabels[type as NappyType] ?? type;
}

export function breastSideLabel(side: string): string {
  return breastSideLabels[side as BreastSide] ?? side;
}

export function timerStatusLabel(status: string): string {
  return timerStatusLabels[status as TimerStatus] ?? status;
}
