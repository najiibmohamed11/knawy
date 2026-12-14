import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { test } from "node:test";
import * as XLSX from "xlsx";
import { readRoster } from "../lib/roster.ts";

const rows = Array.from({ length: 80 }, (_, i) => [
  String(i + 1).padStart(3, "0"),
  "Class member " + (i + 1),
]);
for (const bookType of ["xlsx", "xls"]) {
  test(
    "80-student " + bookType + " roster preserves IDs and optional names",
    () => {
      const workbook = XLSX.utils.book_new();
      const sheet = XLSX.utils.aoa_to_sheet([
        ["Student ID", "Name"],
        ...rows,
        ["081"],
      ]);
      XLSX.utils.book_append_sheet(workbook, sheet, "Class");
      const file = XLSX.write(workbook, { type: "buffer", bookType });
      const parsed = XLSX.read(file);
      const table = readRoster(
        XLSX.utils.sheet_to_json(parsed.Sheets.Class, {
          header: 1,
          raw: false,
          blankrows: false,
          defval: "",
        }),
      );
      assert.deepEqual(table.choices, ["Student ID"]);
      assert.equal(table.data[79][0], "080");
      assert.equal(table.data[80][1], "");
    },
  );
}
test("invalid or ambiguous ID columns cannot be selected", () => {
  for (const data of [
    [],
    [["ID"]],
    [["ID"], [" "]],
    [["Code"], ["A"], [" a "]],
    [["Name"], ["Lee"]],
    [
      ["Student ID", "Name"],
      ["", "Lee"],
    ],
    [["ID"], ["a\nb"]],
  ]) {
    assert.throws(() => readRoster(data));
  }
  assert.deepEqual(
    readRoster([
      ["Full name", "ID"],
      ["Lee", "1"],
      ["Lee", "2"],
    ]).choices,
    ["ID"],
  );
});

test("repeated student IDs keep the first row and never turn names into IDs", () => {
  const table = readRoster([
    ["Name", "Student ID"],
    ["First student", "001"],
    ["Second student", "002"],
    ["Different name", " 001 "],
  ]);
  assert.deepEqual(table.choices, ["Student ID"]);
  assert.deepEqual(table.data, [
    ["First student", "001"],
    ["Second student", "002"],
  ]);
  assert.equal(table.duplicates, 1);
});

// Opt in only against an isolated anonymous local Convex instance.
test(
  "a locked quiz enforces admission and retains registered progress",
  {
    skip:
      process.env.CONVEX_AGENT_MODE !== "anonymous" ||
      !process.env.CONVEX_DEPLOYMENT?.startsWith("anonymous:"),
  },
  () => {
    const subject = process.env.QUIZ_TEST_TEACHER || "roster-test-teacher";
    const run = (fn, args, identity) => {
      const cli = ["run", fn, JSON.stringify(args)];
      if (identity)
        cli.push("--identity", JSON.stringify({ subject: identity }));
      const output = execFileSync("node_modules/.bin/convex", cli, {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
      })
        .split("\n")
        .filter((line) => !line.startsWith("[CONVEX "))
        .join("\n")
        .trim();
      return output ? JSON.parse(output) : null;
    };
    const quizId = run(
      "quiz:creatQuiz",
      { name: "Roster admission " + Date.now(), duration: 0 },
      subject,
    );
    const lock = (students, teacher = subject) =>
      run(
        "quiz:lockQuiz",
        {
          quizId,
          columns: ["ID", "Name"],
          uniqueColumnForSearch: "ID",
          students,
        },
        teacher,
      );
    const find = (uniqueId) =>
      run("student:findStudentInLockedQuiz", { quizId, uniqueId });
    const join = () =>
      run("student:createStudent", { quizId, name: "Registered student" });
    lock([]);
    assert.equal(find("unlisted"), "student not found");
    assert.throws(join, /requires an allowed student ID/);
    run("quiz:unlockQuiz", { quizId }, subject);
    const registered = join();
    const questionId = run("question:createQuestion", {
      quizId,
      questionType: "Short Answer",
      question: "What is your answer?",
    });
    const answer = {
      quizId,
      questionId,
      studentId: registered,
      decision: "waiting",
      answer: "Saved answer",
    };
    run("answers:submitAnswer", answer);
    lock([]);
    assert.equal(
      run("student:getFullQuizData", { quizId, studentId: registered }),
      null,
    );
    assert.throws(() => run("answers:submitAnswer", answer), /unavailable/);
    assert.throws(() => lock([], "another-teacher"), /Only the quiz owner/);
    for (const id of [" ", "ab\ncd"])
      assert.throws(() => lock([{ ID: id }]), /valid student ID/);
    assert.throws(() => lock([{ ID: "A" }, { ID: " a " }]), /Duplicate/);
    assert.equal(find("A"), "student not found");
    lock([
      { ID: registered, Name: "Registered student" },
      { ID: "Guest" },
      { ID: "Guest-2", Name: "Named guest" },
    ]);
    assert.equal(find(registered), registered);
    assert.notEqual(find("  GUEST "), "student not found");
    const roster = run("student:getAllStudentsInRoom", { quizId }, subject);
    assert.equal(
      roster.find((row) => row._id === registered).answers[0].answer,
      "Saved answer",
    );
    assert.equal(
      roster.find((row) => row.uniqueId === "guest-2").secondaryIdentifier,
      "Named guest",
    );
    lock(rows.map(([ID, Name]) => ({ ID, Name })));
    assert.notEqual(find("080"), "student not found");
    assert.equal(find("081"), "student not found");
    assert.equal(find("Guest"), "student not found");
    console.log("Verified local quiz", quizId);
  },
);

test("downloaded roster template accepts filled rows and keeps leading zeros", async () => {
  const { createRosterTemplate } = await import("../lib/roster-template.ts");
  const bytes = XLSX.write(createRosterTemplate(), {
    type: "buffer",
    bookType: "xlsx",
  });
  const sheet = XLSX.read(bytes, { cellNF: true }).Sheets.Students;
  assert.equal(sheet.A2.z, "@");
  assert.equal(sheet.A101.z, "@");
  XLSX.utils.sheet_add_aoa(sheet, [["0017", "Sam"], ["0018"]], {
    origin: "A2",
  });
  const rows = XLSX.utils.sheet_to_json(sheet, {
    header: 1,
    raw: false,
    defval: "",
    blankrows: false,
  });
  const roster = readRoster(rows);
  assert.deepEqual(roster.choices, ["Student ID"]);
  assert.deepEqual(roster.data, [
    ["0017", "Sam"],
    ["0018", ""],
  ]);
});
