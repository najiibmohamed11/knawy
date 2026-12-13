export type ProctoringEventType =
  | "tab_switch"
  | "window_blur"
  | "fullscreen_exit"
  | "split_screen"
  | "copy_attempt"
  | "cut_attempt"
  | "paste_attempt"
  | "context_menu"
  | "drag_drop"
  | "shortcut_blocked"
  | "devtools_shortcut"
  | "duplicate_session"
  | "paste_burst";

export interface ProctoringEventMeta {
  label: string;
  weight: number;
  countsAsViolation: boolean;
}

export const PROCTORING_EVENT_META: Record<
  ProctoringEventType,
  ProctoringEventMeta
> = {
  tab_switch: {
    label: "Left quiz tab",
    weight: 2,
    countsAsViolation: false,
  },
  window_blur: {
    label: "Switched window",
    weight: 2,
    countsAsViolation: false,
  },
  fullscreen_exit: {
    label: "Exited fullscreen",
    weight: 3,
    countsAsViolation: true,
  },
  split_screen: {
    label: "Split-screen / sidebar detected",
    weight: 3,
    countsAsViolation: true,
  },
  copy_attempt: {
    label: "Copy attempt",
    weight: 3,
    countsAsViolation: true,
  },
  cut_attempt: {
    label: "Cut attempt",
    weight: 2,
    countsAsViolation: true,
  },
  paste_attempt: {
    label: "Paste attempt",
    weight: 4,
    countsAsViolation: true,
  },
  context_menu: {
    label: "Right-click blocked",
    weight: 1,
    countsAsViolation: false,
  },
  drag_drop: {
    label: "Drag/drop blocked",
    weight: 3,
    countsAsViolation: true,
  },
  shortcut_blocked: {
    label: "Restricted shortcut blocked",
    weight: 2,
    countsAsViolation: true,
  },
  devtools_shortcut: {
    label: "DevTools shortcut blocked",
    weight: 4,
    countsAsViolation: true,
  },
  duplicate_session: {
    label: "Opened in another tab/device",
    weight: 5,
    countsAsViolation: true,
  },
  paste_burst: {
    label: "Suspicious text burst",
    weight: 5,
    countsAsViolation: true,
  },
};

export interface ShuffledOption {
  text: string;
  originalIndex: number;
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Deterministically shuffles answer options per student + question so refreshes
 * keep the same display order while mapping cleanly back to originalIndex.
 */
export function shuffleOptionsForStudent(
  options: string[],
  studentId: string,
  questionId: string,
): ShuffledOption[] {
  const indexed: ShuffledOption[] = options.map((text, originalIndex) => ({
    text,
    originalIndex,
  }));
  if (indexed.length <= 1) return indexed;
  const rand = mulberry32(hashSeed(`${studentId}:${questionId}`));
  for (let i = indexed.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = indexed[i];
    indexed[i] = indexed[j];
    indexed[j] = tmp;
  }
  return indexed;
}

/**
 * Detects likely split-screen or AI browser sidebar usage on desktop screens.
 * Mobile/small screens (< 900px available width) are excluded to avoid false positives.
 */
export function isSplitScreenViewport(
  innerWidth: number,
  innerHeight: number,
  availWidth: number,
  availHeight: number,
): boolean {
  if (availWidth < 900 || availHeight < 500) return false;
  const widthRatio = innerWidth / availWidth;
  const heightRatio = innerHeight / availHeight;
  return widthRatio < 0.72 || heightRatio < 0.65;
}

/**
 * Detects sudden text insertions (e.g. voice-to-text injection, extension autofill,
 * or bypassed paste) in short-answer fields.
 */
export function isSuspiciousTypingBurst(
  prevLength: number,
  nextLength: number,
  elapsedMs: number,
): boolean {
  const delta = nextLength - prevLength;
  if (delta < 20) return false;
  return elapsedMs <= 350 || delta >= 45;
}

export interface IntegrityEventInput {
  type: ProctoringEventType;
  durationMs?: number;
}

export interface IntegrityAnswerInput {
  timeSpentMs?: number;
  pasteAttempts?: number;
  suspiciousPasteBurst?: boolean;
}

export interface IntegritySummary {
  level: "clean" | "watch" | "flagged";
  score: number;
  reasons: string[];
}

export function computeIntegritySummary(params: {
  departures?: number;
  closedReason?: string;
  events?: IntegrityEventInput[];
  answers?: IntegrityAnswerInput[];
}): IntegritySummary {
  const events = params.events ?? [];
  const answers = params.answers ?? [];
  const departures = params.departures ?? 0;

  let score = 0;
  const counts = new Map<ProctoringEventType, number>();

  for (const event of events) {
    const meta = PROCTORING_EVENT_META[event.type];
    score += meta ? meta.weight : 1;
    counts.set(event.type, (counts.get(event.type) ?? 0) + 1);
  }

  // Account for departures even if legacy attempts predate proctoringEvents
  const loggedLeaveCount =
    (counts.get("tab_switch") ?? 0) + (counts.get("window_blur") ?? 0);
  if (departures > loggedLeaveCount) {
    score += (departures - loggedLeaveCount) * 2;
  }

  let burstAnswers = 0;
  let fastAnswers = 0;
  for (const ans of answers) {
    if (ans.suspiciousPasteBurst) {
      burstAnswers++;
      score += 4;
    }
    if (ans.timeSpentMs !== undefined && ans.timeSpentMs > 0 && ans.timeSpentMs < 1500) {
      fastAnswers++;
      score += 1;
    }
  }

  if (params.closedReason) {
    score += 5;
  }

  const reasons: string[] = [];
  if (departures > 0) {
    reasons.push(`${departures} departure${departures === 1 ? "" : "s"}`);
  }
  const highSignalTypes: ProctoringEventType[] = [
    "duplicate_session",
    "paste_burst",
    "paste_attempt",
    "copy_attempt",
    "fullscreen_exit",
    "split_screen",
    "devtools_shortcut",
    "drag_drop",
  ];
  for (const type of highSignalTypes) {
    const c = counts.get(type);
    if (c) {
      reasons.push(`${c}× ${PROCTORING_EVENT_META[type].label.toLowerCase()}`);
    }
  }
  if (burstAnswers > 0 && !counts.get("paste_burst")) {
    reasons.push(`${burstAnswers} suspicious text burst${burstAnswers === 1 ? "" : "s"}`);
  }
  if (fastAnswers >= 2) {
    reasons.push(`${fastAnswers} unusually fast answers (<1.5s)`);
  }

  const level: IntegritySummary["level"] =
    score >= 8 || params.closedReason ? "flagged" : score >= 3 ? "watch" : "clean";

  return { level, score, reasons };
}
