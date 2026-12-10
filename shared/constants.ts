export const TOKEN_KEY = "baby_tracker_token";
export const PIN_LENGTH = 11;
export const PIN_PATTERN = /^\d{11}$/;

export const FEED_TYPES = ["breast", "formula", "expressed"] as const;
export const NAPPY_TYPES = ["wet", "dirty", "both"] as const;
export const TIMER_STATUSES = ["active", "paused", "completed"] as const;
export const BREAST_SIDES = ["left", "right"] as const;
