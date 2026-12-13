import {
  isOnLockedRoster,
  normalizeStudentId,
  validStudentId,
} from "../lib/roster";
import { PROCTORING_EVENT_META } from "../lib/proctoring";
import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import { internalMutation, mutation, query } from "./_generated/server";

const proctoringEventTypeValidator = v.union(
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
);

export const createStudent = mutation({
  args: { name: v.string(), quizId: v.string() },
  handler: async (ctx, args) => {
    const quizId = ctx.db.normalizeId("quizzes", args.quizId);
    if (!quizId) throw new ConvexError("this quiz is not valid");
    const quiz = await ctx.db.get(quizId);
    if (!quiz) throw new ConvexError("Quiz not found.");
    if (quiz.restriction)
      throw new ConvexError("This quiz requires an allowed student ID.");
    const studentId = await ctx.db.insert("students", {
      name: args.name,
      quizId: quizId,
      completedQuestions: 0,
    });
    return studentId;
  },
});

export const getStudent = query({
  args: { studentId: v.string(), quizId: v.string() },
  handler: async (ctx, args) => {
    const id = ctx.db.normalizeId("students", args.studentId);
    if (!id) return null;
    const studentInfo = await ctx.db.get(id);
    if (studentInfo?.quizId !== args.quizId) return null;
    return studentInfo;
  },
});

export const getAllStudentsInRoom = query({
  args: { quizId: v.string() },
  handler: async (ctx, args) => {
    const user = await ctx.auth.getUserIdentity();
    if (!user?.subject) return "not authenticated";

    const quizId = ctx.db.normalizeId("quizzes", args.quizId);
    if (!quizId) return "this quiz  is not valid quiz";

    const quiz = await ctx.db.get(quizId);
    const owner =
      typeof quiz?.teacher === "string" ? quiz.teacher : quiz?.teacher?.subject;
    if (owner !== user.subject) return "not authenticated";
    const students = await ctx.db
      .query("students")
      .withIndex("by_quiz", (student) => {
        return student.eq("quizId", quizId);
      })
      .collect();
    const studentAnswers = await ctx.db
      .query("answers")
      .withIndex("by_quiz", (answer) => answer.eq("quizId", quizId))
      .collect();
    const proctoringEvents = await ctx.db
      .query("proctoringEvents")
      .withIndex("by_quiz", (event) => event.eq("quizId", quizId))
      .collect();
    const studentWithAnswers = students.map((student) => {
      const thisStudentsAnswers = studentAnswers.filter(
        (answer) => answer.studentId === student._id,
      );
      const thisStudentsEvents = proctoringEvents
        .filter((event) => event.studentId === student._id)
        .sort((a, b) => b.timestamp - a.timestamp);
      return {
        ...student,
        answers: thisStudentsAnswers,
        events: thisStudentsEvents,
      };
    });
    return studentWithAnswers;
  },
});

export const getFullQuizData = query({
  args: { studentId: v.string(), quizId: v.string() },
  handler: async (ctx, args) => {
    const studentId = ctx.db.normalizeId("students", args.studentId);
    const quizId = ctx.db.normalizeId("quizzes", args.quizId);
    if (!quizId || !studentId) return null;
    const quizInfo = await ctx.db.get(quizId);
    if (!quizInfo) return null;
    const studentInfo = await ctx.db.get(studentId);
    if (
      !studentInfo ||
      (quizInfo.restriction && !isOnLockedRoster(studentInfo))
    )
      return null;
    if (studentInfo.quizId !== quizId) return null;
    if (studentInfo.closedReason) return "attempt closed";
    if (quizInfo.status === "pause") return "paused";
    if (quizInfo.duration && quizInfo.expiresAt) {
      const remainingTime = Math.max(0, quizInfo.expiresAt - Date.now());
      if (remainingTime === 0) return "expired";
    }

    const rawQuestions = await ctx.db
      .query("questions")
      .withIndex("by_quiz", (question) => {
        return question.eq("quizId", quizId);
      })
      .collect();
    if (rawQuestions.length === 0) return "no questions";

    // Never expose correctAnswerIndex or answer to student clients.
    const questions = rawQuestions.map((q) => ({
      _id: q._id,
      _creationTime: q._creationTime,
      quizId: q.quizId,
      questionType: q.questionType,
      question: q.question,
      options: q.options,
    }));

    const existingAnswers = await ctx.db
      .query("answers")
      .withIndex("by_student_and_quiz", (q) =>
        q.eq("studentId", studentId).eq("quizId", quizId),
      )
      .collect();
    const answeredQuestionIds = existingAnswers.map((a) => a.questionId);

    return { questions, quizInfo, studentInfo, answeredQuestionIds };
  },
});

export const findStudentInLockedQuiz = query({
  args: { uniqueId: v.string(), quizId: v.string() },
  handler: async (ctx, args) => {
    const quizId = ctx.db.normalizeId("quizzes", args.quizId);
    if (!quizId) {
      throw new ConvexError("invalid quiz id");
    }
    const quiz = await ctx.db.get(quizId);
    if (!quiz?.restriction || !validStudentId(args.uniqueId))
      return "student not found";
    const student = await ctx.db
      .query("students")
      .withIndex("by_uniqueId", (student) =>
        student
          .eq("uniqueId", normalizeStudentId(args.uniqueId))
          .eq("quizId", quizId),
      )
      .unique();
    if (!student || !isOnLockedRoster(student)) {
      return "student not found";
    }
    return student._id;
  },
});

export const reportFocus = mutation({
  args: {
    studentId: v.id("students"),
    quizId: v.id("quizzes"),
    away: v.boolean(),
    questionId: v.optional(v.id("questions")),
    reason: v.optional(
      v.union(v.literal("tab_switch"), v.literal("window_blur")),
    ),
  },
  handler: async (ctx, { studentId, quizId, away, questionId, reason }) => {
    const student = await ctx.db.get(studentId);
    const quiz = await ctx.db.get(quizId);
    const now = Date.now();
    if (
      !quiz ||
      student?.quizId !== quizId ||
      student.closedReason ||
      quiz.status !== "active" ||
      (quiz.expiresAt !== undefined && quiz.expiresAt <= now) ||
      (quiz.restriction && !isOnLockedRoster(student))
    )
      return;
    if (away === (student.awaySince !== undefined)) return;
    if (!away) {
      const durationMs =
        student.awaySince !== undefined
          ? Math.max(0, now - student.awaySince)
          : undefined;
      const late =
        student.awayDeadline !== undefined && now >= student.awayDeadline;
      await ctx.db.patch(studentId, {
        awaySince: undefined,
        awayDeadline: undefined,
        ...(late && { closedReason: "awayTime" as const }),
      });
      if (durationMs !== undefined) {
        const recentEvents = await ctx.db
          .query("proctoringEvents")
          .withIndex("by_student_and_quiz", (q) =>
            q.eq("studentId", studentId).eq("quizId", quizId),
          )
          .order("desc")
          .take(5);
        const openLeave = recentEvents.find(
          (e) =>
            (e.type === "tab_switch" || e.type === "window_blur") &&
            e.durationMs === undefined,
        );
        if (openLeave) {
          await ctx.db.patch(openLeave._id, { durationMs });
        }
      }
      return;
    }
    const questions = await ctx.db
      .query("questions")
      .withIndex("by_quiz", (q) => q.eq("quizId", quizId))
      .take(student.completedQuestions + 1);
    if (student.completedQuestions >= questions.length) return;

    const departures = (student.departures ?? 0) + 1;
    await ctx.db.insert("proctoringEvents", {
      quizId,
      studentId,
      questionId,
      type: reason ?? "tab_switch",
      timestamp: now,
    });

    if (
      quiz.settings.departureLimit &&
      departures >= quiz.settings.departureLimit
    ) {
      await ctx.db.patch(studentId, { departures, closedReason: "departures" });
      return;
    }
    const awayDeadline = quiz.settings.awaySeconds
      ? now + quiz.settings.awaySeconds * 1000
      : undefined;
    await ctx.db.patch(studentId, { departures, awaySince: now, awayDeadline });
    if (awayDeadline !== undefined) {
      await ctx.scheduler.runAt(
        awayDeadline,
        internal.student.closeAwayAttempt,
        { studentId, awayDeadline },
      );
    }
  },
});

export const claimSession = mutation({
  args: {
    quizId: v.id("quizzes"),
    studentId: v.id("students"),
    sessionId: v.string(),
  },
  handler: async (ctx, { quizId, studentId, sessionId }) => {
    const student = await ctx.db.get(studentId);
    const quiz = await ctx.db.get(quizId);
    const now = Date.now();
    if (
      !quiz ||
      student?.quizId !== quizId ||
      student.closedReason ||
      (quiz.restriction && !isOnLockedRoster(student))
    ) {
      return { ok: false };
    }
    if (student.activeSessionId === sessionId) {
      return { ok: true };
    }
    let nextViolationCount = student.violationCount ?? 0;
    let shouldClose = false;
    if (
      student.activeSessionId &&
      student.activeSessionId !== sessionId &&
      quiz.status === "active"
    ) {
      await ctx.db.insert("proctoringEvents", {
        quizId,
        studentId,
        type: "duplicate_session",
        detail: "Attempt opened in a different browser tab or device",
        timestamp: now,
      });
      nextViolationCount += 1;
      if (
        quiz.settings.violationLimit &&
        nextViolationCount >= quiz.settings.violationLimit
      ) {
        shouldClose = true;
      }
    }
    await ctx.db.patch(studentId, {
      activeSessionId: sessionId,
      sessionClaimedAt: now,
      ...(nextViolationCount > (student.violationCount ?? 0) && {
        violationCount: nextViolationCount,
      }),
      ...(shouldClose && { closedReason: "violations" as const }),
    });
    return { ok: !shouldClose };
  },
});

export const logProctoringEvent = mutation({
  args: {
    quizId: v.id("quizzes"),
    studentId: v.id("students"),
    questionId: v.optional(v.id("questions")),
    type: proctoringEventTypeValidator,
    detail: v.optional(v.string()),
    durationMs: v.optional(v.number()),
  },
  handler: async (
    ctx,
    { quizId, studentId, questionId, type, detail, durationMs },
  ) => {
    const student = await ctx.db.get(studentId);
    const quiz = await ctx.db.get(quizId);
    const now = Date.now();
    if (
      !quiz ||
      student?.quizId !== quizId ||
      student.closedReason ||
      quiz.status !== "active" ||
      (quiz.expiresAt !== undefined && quiz.expiresAt <= now) ||
      (quiz.restriction && !isOnLockedRoster(student))
    ) {
      return;
    }

    const questions = await ctx.db
      .query("questions")
      .withIndex("by_quiz", (q) => q.eq("quizId", quizId))
      .take(student.completedQuestions + 1);
    if (student.completedQuestions >= questions.length) return;

    await ctx.db.insert("proctoringEvents", {
      quizId,
      studentId,
      questionId,
      type,
      detail,
      durationMs,
      timestamp: now,
    });

    const meta = PROCTORING_EVENT_META[type];
    if (meta?.countsAsViolation) {
      const violationCount = (student.violationCount ?? 0) + 1;
      const shouldClose =
        quiz.settings.violationLimit !== undefined &&
        violationCount >= quiz.settings.violationLimit;
      await ctx.db.patch(studentId, {
        violationCount,
        ...(shouldClose && { closedReason: "violations" as const }),
      });
    }
  },
});

export const reopenAttempt = mutation({
  args: {
    quizId: v.id("quizzes"),
    studentId: v.id("students"),
  },
  handler: async (ctx, { quizId, studentId }) => {
    const user = await ctx.auth.getUserIdentity();
    const quiz = await ctx.db.get(quizId);
    const owner =
      typeof quiz?.teacher === "string" ? quiz.teacher : quiz?.teacher?.subject;
    if (!user?.subject || !quiz || owner !== user.subject) {
      throw new ConvexError("Only the quiz owner can reopen an attempt.");
    }
    const student = await ctx.db.get(studentId);
    if (!student || student.quizId !== quizId) {
      throw new ConvexError("Student not found in this quiz.");
    }
    await ctx.db.patch(studentId, {
      closedReason: undefined,
      awaySince: undefined,
      awayDeadline: undefined,
    });
  },
});

export const closeAttemptByTeacher = mutation({
  args: {
    quizId: v.id("quizzes"),
    studentId: v.id("students"),
  },
  handler: async (ctx, { quizId, studentId }) => {
    const user = await ctx.auth.getUserIdentity();
    const quiz = await ctx.db.get(quizId);
    const owner =
      typeof quiz?.teacher === "string" ? quiz.teacher : quiz?.teacher?.subject;
    if (!user?.subject || !quiz || owner !== user.subject) {
      throw new ConvexError("Only the quiz owner can close an attempt.");
    }
    const student = await ctx.db.get(studentId);
    if (!student || student.quizId !== quizId) {
      throw new ConvexError("Student not found in this quiz.");
    }
    await ctx.db.patch(studentId, {
      closedReason: "teacher",
      awaySince: undefined,
      awayDeadline: undefined,
    });
  },
});

export const closeAwayAttempt = internalMutation({
  args: { studentId: v.id("students"), awayDeadline: v.number() },
  handler: async (ctx, { studentId, awayDeadline }) => {
    const student = await ctx.db.get(studentId);
    if (
      !student ||
      student.awayDeadline !== awayDeadline ||
      student.closedReason
    )
      return;
    const quiz = await ctx.db.get(student.quizId);
    const expired =
      quiz?.expiresAt !== undefined && quiz.expiresAt <= awayDeadline;
    await ctx.db.patch(studentId, {
      awaySince: undefined,
      awayDeadline: undefined,
      ...(quiz?.status === "active" &&
        !expired && { closedReason: "awayTime" as const }),
    });
  },
});
