import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { readRoster, type RosterEntry } from "@/lib/roster";
import { createRosterTemplate } from "@/lib/roster-template";
import * as XLSX from "xlsx";

export default function ImportStudents({
  onImport,
  onPending,
}: {
  onPending: (pending: boolean) => void;
  onImport: (entries: RosterEntry[], column: string) => void;
}) {
  const [sheet, setSheet] = useState<ReturnType<typeof readRoster>>();
  const [column, setColumn] = useState("");
  const [error, setError] = useState("");
  const [reading, setReading] = useState(false);

  async function read(file: File) {
    setSheet(undefined);
    setError("");
    setReading(true);
    onPending(true);
    try {
      const workbook = XLSX.read(await file.arrayBuffer());
      const rows = XLSX.utils.sheet_to_json<string[]>(
        workbook.Sheets[workbook.SheetNames[0]],
        {
          header: 1,
          raw: false,
          defval: "",
          blankrows: false,
        },
      );
      const table = readRoster(rows);
      setSheet(table);
      setColumn(table.choices[0]);
    } catch (err) {
      onPending(false);
      setError(
        err instanceof Error ? err.message : "Could not read this workbook.",
      );
    } finally {
      setReading(false);
    }
  }

  return (
    <section className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="font-semibold" htmlFor="roster-file">
          Import roster
        </label>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() =>
            XLSX.writeFile(createRosterTemplate(), "student-roster.xlsx")
          }
        >
          Download template
        </Button>
      </div>
      <p className="text-muted-foreground text-sm">
        Fill in one student ID per row. Names are optional. Upload the completed
        Excel file here.
      </p>
      <Input
        id="roster-file"
        type="file"
        accept=".xls,.xlsx"
        disabled={reading}
        onChange={(e) => {
          const file = e.currentTarget.files?.[0];
          e.currentTarget.value = "";
          if (file) void read(file);
        }}
      />
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
      {!!sheet?.duplicates && (
        <p role="status" className="text-muted-foreground text-sm">
          Skipped {sheet.duplicates} duplicate ID{" "}
          {sheet.duplicates === 1 ? "row" : "rows"}. The first row for each ID
          will be imported.
        </p>
      )}
      {sheet && (
        <div className="flex flex-wrap items-center gap-2">
          <Label htmlFor="id-column">ID column</Label>
          <Select value={column} onValueChange={setColumn}>
            <SelectTrigger id="id-column" className="max-w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {sheet.choices.map((choice) => (
                <SelectItem key={choice} value={choice}>
                  {choice}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant="outline"
            onClick={() => {
              const index = sheet.columns.indexOf(column);
              onImport(
                sheet.data.map((row) => ({
                  id: row[index],
                  name: row[1 - index] ?? "",
                })),
                column,
              );
              setSheet(undefined);
              onPending(false);
            }}
          >
            Add {sheet.data.length} to roster
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              setSheet(undefined);
              onPending(false);
            }}
          >
            Cancel import
          </Button>
        </div>
      )}
    </section>
  );
}
