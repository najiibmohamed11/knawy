import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createQuestionFilter,
  normalizeQuestion,
  promptSchema,
  questionTypes,
  questionSchema,
  topicLimit,
} from "../schema/ai.ts";

const request = {
  questionsLength: "10",
  questionsTypes: [...questionTypes],
  topicAboutTheQuiz: "Algebra",
};
const mcq = {
  question: "2 + 2?",
  questionType: "Multiple Choice",
  choices: { a: "1", b: "2", c: "3", d: "4" },
  answer: "D",
};

test("reject invalid or excessive prompts before using Gemini", () => {
  for (const change of [
    { questionsTypes: [] },
    { questionsTypes: ["Short Answer", "Short Answer"] },
    { questionsLength: "500" },
    { topicAboutTheQuiz: "   " },
    { topicAboutTheQuiz: "a".repeat(topicLimit + 1) },
  ]) {
    assert.equal(
      promptSchema.safeParse({ ...request, ...change }).success,
      false,
    );
  }
});

test("map option letters and true/false labels to the quiz's zero-based answer order", () => {
  const result = questionSchema.parse(normalizeQuestion(mcq));
  assert.equal(result.options[result.correctIndex], "4");
  for (const [answer, index] of [
    ["True", 0],
    ["false", 1],
  ]) {
    assert.equal(
      normalizeQuestion({ ...mcq, questionType: "True/False", answer })
        .correctIndex,
      index,
    );
  }
});

test("skip invalid answers without losing later valid questions", () => {
  const accept = createQuestionFilter(request);
  for (const change of [
    { choices: undefined },
    { answer: "E" },
    { choices: { ...mcq.choices, d: " 3 " } },
    { questionType: "Short Answer", answer: " " },
    { questionType: "True/False", answer: "maybe" },
  ]) {
    assert.equal(accept(normalizeQuestion({ ...mcq, ...change })), undefined);
  }
  assert.ok(accept(normalizeQuestion(mcq)));
  assert.equal(
    accept(normalizeQuestion({ ...mcq, question: " 2  + 2! " })),
    undefined,
  );
});

test("respect selected types and count even when the model returns extras", () => {
  const accept = createQuestionFilter({
    ...request,
    questionsTypes: ["Short Answer"],
  });
  assert.equal(accept(normalizeQuestion(mcq)), undefined);
  const item = { questionType: "Short Answer", answer: "42" };
  for (let i = 0; i < 10; i++)
    assert.ok(accept({ ...item, question: String(i) }));
  assert.equal(accept({ ...item, question: "extra" }), undefined);
});
