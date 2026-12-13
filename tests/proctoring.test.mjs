import assert from "node:assert/strict";
import { test } from "node:test";
import {
  computeIntegritySummary,
  isSplitScreenViewport,
  isSuspiciousTypingBurst,
  shuffleOptionsForStudent,
} from "../lib/proctoring.ts";

test("shuffleOptionsForStudent is deterministic per student and preserves originalIndex", () => {
  const options = ["Alpha", "Beta", "Gamma", "Delta"];
  const first = shuffleOptionsForStudent(options, "student-1", "q-1");
  const repeat = shuffleOptionsForStudent(options, "student-1", "q-1");
  assert.deepEqual(first, repeat);
  assert.deepEqual(
    first.map((o) => o.originalIndex).sort(),
    [0, 1, 2, 3],
  );
  for (const item of first) {
    assert.equal(options[item.originalIndex], item.text);
  }
});

test("isSplitScreenViewport flags shrunken desktop windows but ignores mobile", () => {
  // Desktop full screen -> OK
  assert.equal(isSplitScreenViewport(1440, 820, 1440, 900), false);
  // Desktop split screen (50% width) -> Flagged
  assert.equal(isSplitScreenViewport(720, 820, 1440, 900), true);
  // Desktop short height -> Flagged
  assert.equal(isSplitScreenViewport(1400, 500, 1440, 900), true);
  // Mobile viewport -> Ignored
  assert.equal(isSplitScreenViewport(390, 740, 390, 844), false);
});

test("isSuspiciousTypingBurst flags large rapid insertions and allows normal typing", () => {
  assert.equal(isSuspiciousTypingBurst(10, 11, 80), false);
  assert.equal(isSuspiciousTypingBurst(0, 25, 200), true);
  assert.equal(isSuspiciousTypingBurst(10, 60, 1200), true);
  assert.equal(isSuspiciousTypingBurst(0, 15, 100), false);
});

test("computeIntegritySummary scores clean, watch, and flagged students accurately", () => {
  const clean = computeIntegritySummary({
    departures: 0,
    events: [],
    answers: [{ timeSpentMs: 8000 }],
  });
  assert.equal(clean.level, "clean");
  assert.equal(clean.score, 0);

  const watch = computeIntegritySummary({
    departures: 1,
    events: [{ type: "tab_switch", durationMs: 4000 }, { type: "copy_attempt" }],
  });
  assert.equal(watch.level, "watch");
  assert.ok(watch.reasons.some((r) => r.includes("copy attempt")));

  const flagged = computeIntegritySummary({
    departures: 2,
    events: [
      { type: "paste_attempt" },
      { type: "duplicate_session" },
      { type: "fullscreen_exit" },
    ],
    answers: [{ suspiciousPasteBurst: true, timeSpentMs: 900 }],
  });
  assert.equal(flagged.level, "flagged");
  assert.ok(flagged.score >= 8);
});
