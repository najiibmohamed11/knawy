import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  questions: defineTable({
    questionType: v.union(
      v.literal("MCQ"),
      v.literal("True/False"),
      v.literal("Short Answer"),
    ),
    quizId: v.id("quizzes"),
    question: v.string(),
    options: v.optional(v.array(v.string())),
    correctAnswerIndex: v.optional(v.number()),
    answer: v.optional(v.string()),
  }).index("by_quiz", ["quizId"]),
  quizzes: defineTable({
    name: v.string(),
    duration: v.number(),
    status: v.union(v.literal("active"), v.literal("pause")),
    remainingTime: v.number(),
    expiresAt: v.optional(v.number()),
    restriction: v.optional(
      v.object({
        uniqueColumn: v.string(),
        otherColumn: v.optional(v.string()),
      }),
    ),
    settings: v.object({
      departureLimit: v.optional(v.number()),
      awaySeconds: v.optional(v.number()),
      aiPrevention: v.boolean(),
      randomizingQuestions: v.boolean(),
      requireFullscreen: v.optional(v.boolean()),
      blockSplitScreen: v.optional(v.boolean()),
      shuffleOptions: v.optional(v.boolean()),
      singleSessionLock: v.optional(v.boolean()),
      questionTimeLimitSeconds: v.optional(v.number()),
      violationLimit: v.optional(v.number()),
    }),
    numberOfQuestions: v.number(),
    teacher: v.optional(
      v.union(
        v.string(),
        v.object({
          email: v.string(),
          emailVerified: v.boolean(),
          familyName: v.string(),
          givenName: v.string(),
          issuer: v.string(),
          name: v.string(),
          phoneNumberVerified: v.boolean(),
          pictureUrl: v.string(),
          subject: v.string(),
          tokenIdentifier: v.string(),
          updatedAt: v.string(),
        }),
      ),
    ),
  }),
  students: defineTable({
    name: v.optional(v.string()),
    quizId: v.id("quizzes"),
    departures: v.optional(v.number()),
    awaySince: v.optional(v.number()),
    awayDeadline: v.optional(v.number()),
    closedReason: v.optional(
      v.union(
        v.literal("departures"),
        v.literal("awayTime"),
        v.literal("violations"),
        v.literal("teacher"),
      ),
    ),
    admissionDenied: v.optional(v.boolean()),
    uniqueId: v.optional(v.string()),
    secondaryIdentifier: v.optional(v.string()),
    completedQuestions: v.number(),
    activeSessionId: v.optional(v.string()),
    sessionClaimedAt: v.optional(v.number()),
    violationCount: v.optional(v.number()),
  })
    .index("by_quiz", ["quizId"])
    .index("by_uniqueId", ["uniqueId", "quizId"]),
  answers: defineTable({
    studentId: v.id("students"),
    quizId: v.id("quizzes"),
    questionId: v.id("questions"),
    answer: v.union(v.string(), v.number()),
    decision: v.union(
      v.literal("correct"),
      v.literal("incorrect"),
      v.literal("waiting"),
    ),
    timeSpentMs: v.optional(v.number()),
    pasteAttempts: v.optional(v.number()),
    keystrokes: v.optional(v.number()),
    suspiciousPasteBurst: v.optional(v.boolean()),
    timedOut: v.optional(v.boolean()),
  })
    .index("by_quiz", ["quizId"])
    .index("by_student_and_quiz", ["studentId", "quizId"])
    .index("by_question", ["questionId"])
    .index("by_student", ["studentId"]),
  proctoringEvents: defineTable({
    quizId: v.id("quizzes"),
    studentId: v.id("students"),
    questionId: v.optional(v.id("questions")),
    type: v.union(
      v.literal("tab_switch"),
      v.literal("window_blur"),
      v.literal("fullscreen_exit"),
      v.literal("split_screen"),
      v.literal("copy_attempt"),
      v.literal("cut_attempt"),
      v.literal("paste_attempt"),
      v.literal("context_menu"),
      v.literal("drag_drop"),
      v.literal("shortcut_blocked"),
      v.literal("devtools_shortcut"),
      v.literal("duplicate_session"),
      v.literal("paste_burst"),
    ),
    detail: v.optional(v.string()),
    durationMs: v.optional(v.number()),
    timestamp: v.number(),
  })
    .index("by_quiz", ["quizId"])
    .index("by_student_and_quiz", ["studentId", "quizId"]),
});
