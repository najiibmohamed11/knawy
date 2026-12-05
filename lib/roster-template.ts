import * as XLSX from "xlsx";

export function createRosterTemplate() {
  const sheet = XLSX.utils.aoa_to_sheet([["Student ID", "Name"]]);
  sheet["!cols"] = [{ wch: 24 }, { wch: 36 }];
  // Text formatting keeps leading zeros when teachers enter IDs in Excel.
  for (let row = 2; row <= 101; row++) {
    sheet[`A${row}`] = { t: "s", v: "", z: "@" };
  }
  sheet["!ref"] = "A1:B101";

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, "Students");
  return workbook;
}
