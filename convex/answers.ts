import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { isOnLockedRoster } from "../lib/roster";

export const submitAnswer = mutation({
  args: {
    questionId: v.id("questions"),
    studentId: v.string(),
    answer: v.union(v.string(), v.number()),
    quizId: v.string(),
    // Kept optional for backwards compatibility with older clients/tests;
    // grading is always computed server-side.
    decision: v.optional(
      v.union(
        v.literal("correct"),
        v.literal("incorrect"),
        v.literal("waiting"),
      ),
    ),
    sessionId: v.optional(v.string()),
    timeSpentMs: v.optional(v.number()),
    pasteAttempts: v.optional(v.number()),
    keystrokes: v.optional(v.number()),
    suspiciousPasteBurst: v.optional(v.boolean()),
    timedOut: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const studentId = ctx.db.normalizeId("students", args.studentId);
    const quizId = ctx.db.normalizeId("quizzes", args.quizId);
    if (!studentId) {
      throw new ConvexError("the student Id is not valid");
    }
    if (!quizId) {
      throw new ConvexError("the quiz Id is not valid");
    }
    if (args.answer == undefined) {
      throw new ConvexError("answer is required");
    }
    const student = await ctx.db.get(studentId);
    const quiz = await ctx.db.get(quizId);
    const question = await ctx.db.get(args.questionId);
    if (
      !quiz ||
      question?.quizId !== quizId ||
      student?.quizId !== quizId ||
      (quiz.restriction && !isOnLockedRoster(student))
    ) {
      throw new ConvexError(
        "Student or question is unavailable for this quiz.",
      );
    }
    if (
      student.closedReason ||
      (student.awayDeadline !== undefined && Date.now() >= student.awayDeadline)
    ) {
      throw new ConvexError("This attempt is closed.");
    }
    if (
      quiz.settings.singleSessionLock &&
      student.activeSessionId &&
      args.sessionId &&
      student.activeSessionId !== args.sessionId
    ) {
      throw new ConvexError(
        "Another browser session is active for this quiz.",
      );
    }

    const existingAnswers = await ctx.db
      .query("answers")
      .withIndex("by_student_and_quiz", (q) =>
        q.eq("studentId", studentId).eq("quizId", quizId),
      )
      .collect();
    if (existingAnswers.some((a) => a.questionId === args.questionId)) {
      throw new ConvexError("You already answered this question.");
    }

    // Server-side grading: never trust client-supplied decisions.
    let decision: "correct" | "incorrect" | "waiting";
    if (question.questionType === "Short Answer") {
      decision = args.timedOut && args.answer === "" ? "incorrect" : "waiting";
    } else if (
      typeof args.answer === "number" &&
      question.correctAnswerIndex !== undefined
    ) {
      decision =
        args.answer === question.correctAnswerIndex ? "correct" : "incorrect";
    } else {
      decision = "incorrect";
    }

    await ctx.db.insert("answers", {
      studentId,
      quizId,
      answer: args.answer,
      questionId: args.questionId,
      decision,
      ...(args.timeSpentMs !== undefined && {
        timeSpentMs: Math.max(0, Math.round(args.timeSpentMs)),
      }),
      ...(args.pasteAttempts !== undefined && {
        pasteAttempts: Math.max(0, Math.round(args.pasteAttempts)),
      }),
      ...(args.keystrokes !== undefined && {
        keystrokes: Math.max(0, Math.round(args.keystrokes)),
      }),
      ...(args.suspiciousPasteBurst && { suspiciousPasteBurst: true }),
      ...(args.timedOut && { timedOut: true }),
    });

    const completedQuestions = existingAnswers.length + 1;
    let finishedWhileAway = false;
    if (student.awaySince !== undefined) {
      const questions = await ctx.db
        .query("questions")
        .withIndex("by_quiz", (q) => q.eq("quizId", quizId))
        .take(completedQuestions + 1);
      finishedWhileAway = completedQuestions >= questions.length;
    }
    await ctx.db.patch(studentId, {
      completedQuestions,
      ...(finishedWhileAway && {
        awaySince: undefined,
        awayDeadline: undefined,
      }),
    });
  },
});

export const teacherDecision = mutation({
  args: {
    answeId: v.id("answers"),
    decision: v.union(v.literal("correct"), v.literal("incorrect")),
  },
  handler: async (ctx, args) => {
    const teacher = await ctx.auth.getUserIdentity();
    if (!teacher?.subject) throw new ConvexError("not authenticated");
    const answer = await ctx.db.get(args.answeId);
    if (!answer) throw new ConvexError("Answer not found.");
    const quiz = await ctx.db.get(answer.quizId);
    const owner =
      typeof quiz?.teacher === "string" ? quiz.teacher : quiz?.teacher?.subject;
    if (owner !== teacher.subject) {
      throw new ConvexError("Only the quiz owner can grade answers.");
    }
    await ctx.db.patch(args.answeId, { decision: args.decision });
  },
});

export const getScore = query({
  args: { studentId: v.string(), quizId: v.string() },
  handler: async (ctx, args) => {
    const studentId = ctx.db.normalizeId("students", args.studentId);
    if (!studentId) return "the student Id is not valid";
    const quizId = ctx.db.normalizeId("quizzes", args.quizId);
    if (!quizId) return "the quiz Id is not valid";
    const answers = await ctx.db
      .query("answers")
      .withIndex("by_student_and_quiz", (answer) => {
        return answer.eq("studentId", studentId).eq("quizId", quizId);
      })
      .collect();
    const questionsLength = (
      await ctx.db
        .query("questions")
        .withIndex("by_quiz", (answer) => {
          return answer.eq("quizId", quizId);
        })
        .collect()
    ).length;

    let correctAnswers = 0;
    let inCorrectAnswers = 0;
    let waiting = 0;

    answers.forEach((answer) => {
      if (answer.decision === "correct") {
        correctAnswers++;
        return;
      } else if (answer.decision === "incorrect") {
        inCorrectAnswers++;
        return;
      } else {
        waiting++;
      }
    });

    return { correctAnswers, inCorrectAnswers, waiting, questionsLength };
  },
});
