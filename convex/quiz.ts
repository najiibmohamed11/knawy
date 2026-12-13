import type { MutationCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { ConvexError } from "convex/values";
import { normalizeStudentId, validStudentId } from "../lib/roster";

export const creatQuiz = mutation({
  args: {
    name: v.string(),
    duration: v.number(),
  },
  handler: async (ctx, args) => {
    const teacher = await ctx.auth.getUserIdentity();
    if (!teacher?.subject) {
      throw new ConvexError("not authanticated");
    }
    const isQuizExsist = await ctx.db
      .query("quizzes")
      .filter((quiz) => quiz.eq(quiz.field("name"), args.name))
      .first();

    if (isQuizExsist) {
      throw new ConvexError("This Quiz Already exsist");
    }

    const quizId = await ctx.db.insert("quizzes", {
      teacher: teacher.subject,
      name: args.name,
      duration: args.duration,
      status: "pause",
      remainingTime: args.duration,
      expiresAt: undefined,
      settings: {
        aiPrevention: true,
        randomizingQuestions: true,
        shuffleOptions: true,
        singleSessionLock: true,
      },
      numberOfQuestions: 0,
    });

    return quizId;
  },
});

export const getQuiz = query({
  args: { quizId: v.string() },
  handler: async (ctx, args) => {
    const quizId = ctx.db.normalizeId("quizzes", args.quizId);
    if (!quizId) {
      return "Invalid quiz ID";
    }
    const quiz = await ctx.db.get(quizId);
    if (!quiz) {
      return "Quiz does not exist";
    }

    return quiz;
  },
});

export const getQuizzes = query({
  args: {},
  handler: async (ctx) => {
    const user = await ctx.auth.getUserIdentity();
    if (!user?.subject) {
      return "not authenticated";
    }
    const quizzes = await ctx.db
      .query("quizzes")
      .filter((quiz) => quiz.eq(quiz.field("teacher"), user.subject))
      .order("desc")
      .collect();
    return quizzes;
  },
});

export const getQuizDetails = query({
  args: { quizId: v.string() },
  handler: async (ctx, args) => {
    const user = await ctx.auth.getUserIdentity();
    if (!user?.subject) {
      return "not authenticated";
    }
    const quizId = ctx.db.normalizeId("quizzes", args.quizId);
    if (!quizId) {
      return "Invalid quiz ID";
    }
    const quizInfo = await ctx.db.get(quizId);
    if (!quizInfo) {
      return "Quiz does not exist";
    }
    if (quizInfo.teacher !== user.subject) {
      return "this quiz is not your's";
    }
    const questions = await ctx.db
      .query("questions")
      .withIndex("by_quiz", (question) => question.eq("quizId", quizId))
      .collect();
    const students = await ctx.db
      .query("students")
      .withIndex("by_quiz", (student) => student.eq("quizId", quizId))
      .collect();
    return {
      quizInfo,
      questions: questions,
      students: students.length,
    };
  },
});

export const FindQuiz = query({
  args: { quizName: v.string() },
  handler: async (ctx, arg) => {
    if (!arg.quizName.trim()) {
      return "please provide quiz name";
    }

    const isQuizExsist = await ctx.db
      .query("quizzes")
      .filter((quiz) => quiz.eq(quiz.field("name"), arg.quizName))
      .first();

    if (!isQuizExsist) {
      throw new ConvexError(
        "this quiz does not exist. Please check the quiz name and try again.",
      );
    }
    return isQuizExsist;
  },
});

export const changeQuizStatus = mutation({
  args: { quizId: v.string() },
  handler: async (ctx, args) => {
    const user = await ctx.auth.getUserIdentity();
    if (!user?.subject) {
      throw new ConvexError("not authenticated");
    }
    const quizId = ctx.db.normalizeId("quizzes", args.quizId);
    if (!quizId) {
      throw new ConvexError("quiz is invalid one");
    }
    const quiz = await ctx.db.get(quizId);
    if (!quiz) {
      throw new ConvexError("quiz data not found ");
    }
    const owner =
      typeof quiz.teacher === "string" ? quiz.teacher : quiz.teacher?.subject;
    if (owner !== user.subject) {
      throw new ConvexError("Only the quiz owner can change quiz status.");
    }
    if (quiz.status === "active") await clearAwayPeriods(ctx, quizId);
    //activation the quiz when quiz have remaining time
    if (quiz.status === "pause" && quiz.remainingTime) {
      const now = Date.now();
      const expiresAt = now + quiz.remainingTime;
      await ctx.db.patch(quizId, { expiresAt, status: "active" });
    }
    //pause when the toom is active and have expiaraton Date
    else if (quiz.status === "active" && quiz.expiresAt && quiz.duration) {
      const now = Date.now();
      const remainingTime = Math.max(0, quiz.expiresAt - now);
      await ctx.db.patch(quizId, {
        expiresAt: undefined,
        status: "pause",
        remainingTime: remainingTime,
      });
    }
    //if the quiz doesnt have timing thing
    else if (!quiz.duration && !quiz.remainingTime && !quiz.expiresAt) {
      await ctx.db.patch(quizId, {
        status: quiz.status === "active" ? "pause" : "active",
      });
    } else {
      throw new ConvexError("you can't restart ended quiz");
    }
  },
});

export const lockQuiz = mutation({
  args: {
    students: v.array(v.record(v.string(), v.string())),
    uniqueColumnForSearch: v.string(),
    quizId: v.string(),
    columns: v.array(v.string()),
  },
  handler: async (
    ctx,
    { columns, quizId, students, uniqueColumnForSearch },
  ) => {
    const user = await ctx.auth.getUserIdentity();
    if (!user?.subject) {
      throw new ConvexError("not authenticated");
    }
    const valiQuizId = ctx.db.normalizeId("quizzes", quizId);
    if (!valiQuizId) {
      throw new ConvexError("quiz is invalid one");
    }
    const quiz = await ctx.db.get(valiQuizId);
    if (!quiz) {
      throw new ConvexError("quiz data not found ");
    }

    const owner =
      typeof quiz.teacher === "string" ? quiz.teacher : quiz.teacher?.subject;
    if (owner !== user.subject)
      throw new ConvexError("Only the quiz owner can change admission.");
    if (
      !columns.includes(uniqueColumnForSearch) ||
      !columns.every((c) => c.trim()) ||
      new Set(columns).size !== columns.length ||
      columns.length > 2
    ) {
      throw new ConvexError("Choose a valid ID column.");
    }
    const secondary = columns.find(
      (column) => column !== uniqueColumnForSearch,
    );
    const selected = new Map<string, string>();
    for (const row of students) {
      const raw = row[uniqueColumnForSearch];
      if (typeof raw !== "string" || !validStudentId(raw))
        throw new ConvexError("Enter a valid student ID.");
      const id = normalizeStudentId(raw);
      if (selected.has(id)) throw new ConvexError("Duplicate student ID.");
      selected.set(id, secondary ? (row[secondary] ?? "").trim() : "");
    }

    const existing = await ctx.db
      .query("students")
      .withIndex("by_quiz", (q) => q.eq("quizId", valiQuizId))
      .collect();
    for (const student of existing) {
      const id = normalizeStudentId(student.uniqueId ?? student._id);
      const name = selected.get(id);
      await ctx.db.patch(student._id, {
        admissionDenied: name === undefined,
        ...(name !== undefined && {
          uniqueId: id,
          secondaryIdentifier: name || undefined,
        }),
      });
      selected.delete(id);
    }
    for (const [uniqueId, name] of selected) {
      await ctx.db.insert("students", {
        quizId: valiQuizId,
        completedQuestions: 0,
        uniqueId,
        secondaryIdentifier: name || undefined,
      });
    }
    await ctx.db.patch(valiQuizId, {
      restriction: {
        uniqueColumn: uniqueColumnForSearch,
        otherColumn: secondary,
      },
    });
  },
});

export const unlockQuiz = mutation({
  args: { quizId: v.string() },
  handler: async (ctx, args) => {
    const user = await ctx.auth.getUserIdentity();
    if (!user?.subject) {
      throw new ConvexError("not authenticated");
    }
    const quizId = ctx.db.normalizeId("quizzes", args.quizId);
    if (!quizId) {
      throw new ConvexError("quiz is invalid one");
    }
    const quiz = await ctx.db.get(quizId);
    if (!quiz) {
      throw new ConvexError("quiz data not found ");
    }

    const owner =
      typeof quiz.teacher === "string" ? quiz.teacher : quiz.teacher?.subject;
    if (owner !== user.subject)
      throw new ConvexError("Only the quiz owner can change admission.");
    await ctx.db.patch(quizId, { restriction: undefined });
  },
});

export const SwitchRandomizingQuestions = mutation({
  args: { quizId: v.string() },
  handler: async (ctx, args) => {
    const user = await ctx.auth.getUserIdentity();
    if (!user?.subject) {
      throw new ConvexError("not authenticated");
    }
    const quizId = ctx.db.normalizeId("quizzes", args.quizId);
    if (!quizId) {
      throw new ConvexError("quiz is invalid one");
    }
    const quiz = await ctx.db.get(quizId);
    if (!quiz) {
      throw new ConvexError("quiz data not found ");
    }
    const owner =
      typeof quiz.teacher === "string" ? quiz.teacher : quiz.teacher?.subject;
    if (owner !== user.subject) {
      throw new ConvexError("Only the quiz owner can change quiz settings.");
    }

    await ctx.db.patch(quizId, {
      settings: {
        ...quiz.settings,
        randomizingQuestions: !quiz.settings.randomizingQuestions,
      },
    });
  },
});
export const SwitchAiPrevention = mutation({
  args: { quizId: v.string() },
  handler: async (ctx, args) => {
    const user = await ctx.auth.getUserIdentity();
    if (!user?.subject) {
      throw new ConvexError("not authenticated");
    }
    const quizId = ctx.db.normalizeId("quizzes", args.quizId);
    if (!quizId) {
      throw new ConvexError("quiz is invalid one");
    }
    const quiz = await ctx.db.get(quizId);
    if (!quiz) {
      throw new ConvexError("quiz data not found ");
    }
    const owner =
      typeof quiz.teacher === "string" ? quiz.teacher : quiz.teacher?.subject;
    if (owner !== user.subject) {
      throw new ConvexError("Only the quiz owner can change quiz settings.");
    }

    await ctx.db.patch(quizId, {
      settings: {
        ...quiz.settings,
        aiPrevention: !quiz.settings.aiPrevention,
      },
    });
  },
});

export const updateAntiCheatSettings = mutation({
  args: {
    quizId: v.id("quizzes"),
    requireFullscreen: v.optional(v.boolean()),
    blockSplitScreen: v.optional(v.boolean()),
    shuffleOptions: v.optional(v.boolean()),
    singleSessionLock: v.optional(v.boolean()),
    questionTimeLimitSeconds: v.optional(v.union(v.number(), v.null())),
    violationLimit: v.optional(v.union(v.number(), v.null())),
  },
  handler: async (ctx, args) => {
    const user = await ctx.auth.getUserIdentity();
    const quiz = await ctx.db.get(args.quizId);
    const owner =
      typeof quiz?.teacher === "string" ? quiz.teacher : quiz?.teacher?.subject;
    if (!user?.subject || !quiz || owner !== user.subject) {
      throw new ConvexError("Only the quiz owner can change quiz settings.");
    }

    const nextSettings = { ...quiz.settings };
    if (args.requireFullscreen !== undefined) {
      nextSettings.requireFullscreen = args.requireFullscreen;
    }
    if (args.blockSplitScreen !== undefined) {
      nextSettings.blockSplitScreen = args.blockSplitScreen;
    }
    if (args.shuffleOptions !== undefined) {
      nextSettings.shuffleOptions = args.shuffleOptions;
    }
    if (args.singleSessionLock !== undefined) {
      nextSettings.singleSessionLock = args.singleSessionLock;
    }
    if (args.questionTimeLimitSeconds !== undefined) {
      if (args.questionTimeLimitSeconds === null) {
        nextSettings.questionTimeLimitSeconds = undefined;
      } else {
        if (
          !Number.isSafeInteger(args.questionTimeLimitSeconds) ||
          args.questionTimeLimitSeconds < 5 ||
          args.questionTimeLimitSeconds > 3600
        ) {
          throw new ConvexError(
            "Question time limit must be between 5 and 3600 seconds.",
          );
        }
        nextSettings.questionTimeLimitSeconds = args.questionTimeLimitSeconds;
      }
    }
    if (args.violationLimit !== undefined) {
      if (args.violationLimit === null) {
        nextSettings.violationLimit = undefined;
      } else {
        if (
          !Number.isSafeInteger(args.violationLimit) ||
          args.violationLimit < 1 ||
          args.violationLimit > 100
        ) {
          throw new ConvexError(
            "Violation limit must be a whole number between 1 and 100.",
          );
        }
        nextSettings.violationLimit = args.violationLimit;
      }
    }

    await ctx.db.patch(args.quizId, { settings: nextSettings });
  },
});

export const deleteQuiz = mutation({
  args: { quizId: v.string() },
  handler: async (ctx, args) => {
    const user = await ctx.auth.getUserIdentity();
    if (!user?.subject) {
      throw new ConvexError("not authenticated");
    }
    const quizId = ctx.db.normalizeId("quizzes", args.quizId);
    if (!quizId) {
      throw new ConvexError("quiz is invalid one");
    }
    const quiz = await ctx.db.get(quizId);
    if (!quiz) {
      throw new ConvexError("quiz data not found ");
    }
    const owner =
      typeof quiz.teacher === "string" ? quiz.teacher : quiz.teacher?.subject;
    if (owner !== user.subject) {
      throw new ConvexError("Only the quiz owner can delete this quiz.");
    }

    const studentsInQuiz = await ctx.db
      .query("students")
      .withIndex("by_quiz", (student) => student.eq("quizId", quizId))
      .collect();
    if (studentsInQuiz.length > 0) {
      for (const student of studentsInQuiz) {
        await ctx.db.delete(student._id);
      }
    }
    const questionsInQuiz = await ctx.db
      .query("questions")
      .withIndex("by_quiz", (student) => student.eq("quizId", quizId))
      .collect();
    if (questionsInQuiz.length > 0) {
      for (const question of questionsInQuiz) {
        await ctx.db.delete(question._id);
      }
    }
    const answersInQuiz = await ctx.db
      .query("answers")
      .withIndex("by_quiz", (student) => student.eq("quizId", quizId))
      .collect();
    if (answersInQuiz.length > 0) {
      for (const question of answersInQuiz) {
        await ctx.db.delete(question._id);
      }
    }
    const eventsInQuiz = await ctx.db
      .query("proctoringEvents")
      .withIndex("by_quiz", (event) => event.eq("quizId", quizId))
      .collect();
    for (const event of eventsInQuiz) {
      await ctx.db.delete(event._id);
    }
    await ctx.db.delete(quizId);
  },
});

export const restartEndedQuiz = mutation({
  args: { quizId: v.id("quizzes"), duration: v.number() },
  handler: async (ctx, args) => {
    const user = await ctx.auth.getUserIdentity();
    if (!user?.subject) {
      throw new ConvexError("not authenticated");
    }
    const quizId = ctx.db.normalizeId("quizzes", args.quizId);
    if (!quizId) {
      throw new ConvexError("quiz is invalid one");
    }
    const quiz = await ctx.db.get(quizId);
    if (!quiz) {
      throw new ConvexError("quiz data not found ");
    }
    const owner =
      typeof quiz.teacher === "string" ? quiz.teacher : quiz.teacher?.subject;
    if (owner !== user.subject) {
      throw new ConvexError("Only the quiz owner can restart this quiz.");
    }
    await clearAwayPeriods(ctx, quizId);
    if (args.duration === 0) {
      await ctx.db.patch(args.quizId, {
        status: "active",
        duration: 0,
        remainingTime: 0,
        expiresAt: undefined,
      });
      return;
    }
    const expiresAt = Date.now() + args.duration;
    await ctx.db.patch(args.quizId, {
      status: "active",
      duration: args.duration,
      remainingTime: args.duration,
      expiresAt: expiresAt,
    });
  },
});

async function clearAwayPeriods(ctx: MutationCtx, quizId: Id<"quizzes">) {
  const away = await ctx.db
    .query("students")
    .withIndex("by_quiz", (q) => q.eq("quizId", quizId))
    .filter((q) => q.neq(q.field("awaySince"), undefined))
    .collect();
  for (const student of away) {
    await ctx.db.patch(student._id, {
      awaySince: undefined,
      awayDeadline: undefined,
    });
  }
}

export const setDepartureLimits = mutation({
  args: {
    quizId: v.id("quizzes"),
    departureLimit: v.optional(v.number()),
    awaySeconds: v.optional(v.number()),
  },
  handler: async (ctx, { quizId, departureLimit, awaySeconds }) => {
    const user = await ctx.auth.getUserIdentity();
    const quiz = await ctx.db.get(quizId);
    if (
      !user ||
      !quiz ||
      (typeof quiz.teacher === "string"
        ? quiz.teacher
        : quiz.teacher?.subject) !== user.subject
    ) {
      throw new ConvexError("Only the quiz owner can change these limits.");
    }
    for (const limit of [departureLimit, awaySeconds]) {
      if (
        limit !== undefined &&
        (!Number.isSafeInteger(limit) || limit < 1 || limit > 86400)
      ) {
        throw new ConvexError("Use a whole number between 1 and 86400.");
      }
    }
    // A change applies on the next departure. Invalidate old timed jobs without counting a new exit.
    if (awaySeconds !== quiz.settings.awaySeconds) {
      const pending = await ctx.db
        .query("students")
        .withIndex("by_quiz", (q) => q.eq("quizId", quizId))
        .filter((q) => q.neq(q.field("awayDeadline"), undefined))
        .collect();
      for (const student of pending)
        await ctx.db.patch(student._id, { awayDeadline: undefined });
    }
    await ctx.db.patch(quizId, {
      settings: { ...quiz.settings, departureLimit, awaySeconds },
    });
  },
});
