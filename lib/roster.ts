export function normalizeStudentId(id: string) {
  return id.trim().toLowerCase();
}

export function validStudentId(id: string) {
  return normalizeStudentId(id).length > 0 && !/[\p{Cc}]/u.test(id);
}

export function isOnLockedRoster(student: {
  uniqueId?: string;
  admissionDenied?: boolean;
}) {
  return !!student.uniqueId && !student.admissionDenied;
}

export type RosterEntry = { id: string; name: string };

export function readRoster(rows: string[][]) {
  const [headers, ...body] = rows;
  const data = body.filter((row) => row.some((cell) => cell !== ""));
  const columns = headers?.map((cell) => cell.trim());
  if (
    !columns?.length ||
    columns.length > 2 ||
    columns.some((col) => !col) ||
    new Set(columns).size !== columns.length ||
    !data.length ||
    data.some((row) => row.length > columns.length)
  ) {
    throw new Error(
      "Use one or two named columns and at least one student row.",
    );
  }
  if (data.length > 100) throw new Error("Import up to 100 students per file.");
  const choices = columns.filter((_, index) => {
    const ids = data.map((row) => row[index] ?? "");
    return (
      ids.every(validStudentId) &&
      new Set(ids.map(normalizeStudentId)).size === ids.length
    );
  });
  if (!choices.length)
    throw new Error(
      "An ID column must contain a different, nonblank ID for every student.",
    );
  return { columns, data, choices };
}
