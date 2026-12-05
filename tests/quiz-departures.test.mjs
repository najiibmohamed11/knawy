import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";
import test from "node:test";
import { ConvexHttpClient } from "convex/browser";
import { anyApi as api } from "convex/server";

test(
  "departures and automatic closure are isolated to each active attempt",
  {
    skip:
      process.env.CONVEX_AGENT_MODE !== "anonymous" ||
      !process.env.CONVEX_DEPLOYMENT?.startsWith("anonymous:"),
  },
  async () => {
    const client = new ConvexHttpClient("http://127.0.0.1:3210");
    const teacher = (fn, args, subject = "departure-test-owner") => {
      const text = execFileSync(
        "node_modules/.bin/convex",
        [
          "run",
          fn,
          JSON.stringify(args),
          "--identity",
          JSON.stringify({ subject }),
        ],
        { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
      ).trim();
      return text ? JSON.parse(text) : null;
    };
    const quizId = teacher("quiz:creatQuiz", {
      name: "Focus test " + Date.now(),
      duration: 0,
    });
    const questionId = await client.mutation(api.question.createQuestion, {
      quizId,
      questionType: "Short Answer",
      question: "Question one",
    });
    const second = await client.mutation(api.question.createQuestion, {
      quizId,
      questionType: "Short Answer",
      question: "Question two",
    });
    const join = (name) =>
      client.mutation(api.student.createStudent, { quizId, name });
    const first = await join("First"),
      other = await join("Other");
    const event = (studentId, away) =>
      client.mutation(api.student.reportFocus, { quizId, studentId, away });
    const row = (studentId) =>
      client.query(api.student.getStudent, { quizId, studentId });
    const set = (limits) =>
      teacher("quiz:setDepartureLimits", { quizId, ...limits });
    const answer = (studentId, questionId) =>
      client.mutation(api.answers.submitAnswer, {
        quizId,
        studentId,
        questionId,
        answer: "Submitted",
        decision: "waiting",
      });
    const toggle = () => teacher("quiz:changeQuizStatus", { quizId });
    await event(first, true);
    assert.equal((await row(first)).departures, undefined);
    toggle();
    await answer(first, questionId);
    await event(first, true);
    await event(first, true);
    await event(first, false);
    await event(first, false);
    assert.equal((await row(first)).departures, 1);
    assert.throws(
      () =>
        teacher(
          "quiz:setDepartureLimits",
          { quizId, departureLimit: 2 },
          "other-owner",
        ),
      /Only the quiz owner/,
    );
    assert.throws(() => set({ awaySeconds: 0 }), /whole number/);
    set({ departureLimit: 2 });
    teacher("quiz:SwitchAiPrevention", { quizId });
    teacher("quiz:SwitchRandomizingQuestions", { quizId });
    await event(first, true);
    assert.equal((await row(first)).closedReason, "departures");
    assert.equal(
      await client.query(api.student.getFullQuizData, {
        quizId,
        studentId: first,
      }),
      "attempt closed",
    );
    await assert.rejects(answer(first, second), /attempt is closed/);
    const report = teacher("student:getAllStudentsInRoom", { quizId }).find(
      (s) => s._id === first,
    );
    assert.equal(report.departures, 2);
    assert.equal(report.answers.length, 1);
    assert.equal((await row(other)).closedReason, undefined);

    set({ awaySeconds: 2 });
    await event(other, true);
    await event(other, false);
    await wait(2200);
    assert.equal((await row(other)).closedReason, undefined);
    await event(other, true);
    toggle();
    toggle();
    await wait(2200);
    assert.equal((await row(other)).closedReason, undefined);
    await event(other, true);
    for (let i = 0; i < 50 && !(await row(other)).closedReason; i++)
      await wait(100);
    assert.equal((await row(other)).closedReason, "awayTime");
    await event(other, false);
    await assert.rejects(answer(other, questionId), /attempt is closed/);

    const done = await join("Completed");
    await answer(done, questionId);
    await answer(done, second);
    await event(done, true);
    assert.equal((await row(done)).departures, undefined);
  },
);
