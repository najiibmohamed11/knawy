"use client";
import { useState } from "react";
import { Lock } from "lucide-react";
import { useMutation } from "convex/react";
import { ConvexError } from "convex/values";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import {
  isOnLockedRoster,
  isNameHeader,
  normalizeStudentId,
  validStudentId,
  type RosterEntry,
} from "@/lib/roster";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import ImportStudents from "./ImportStudents";

type Props = { students: Doc<"students">[]; quizId: string; column?: string };
export default function LockQuizModal(props: Props) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Lock />
          {props.column ? "Edit roster" : "Lock quiz"}
        </Button>
      </DialogTrigger>
      <DialogContent className="flex max-h-[92dvh] flex-col overflow-hidden p-4 sm:max-w-xl sm:p-6">
        <DialogHeader>
          <DialogTitle>
            {props.column ? "Edit allowed students" : "Lock quiz"}
          </DialogTitle>
          <DialogDescription>
            Choose who can enter this quiz by student ID.
          </DialogDescription>
        </DialogHeader>
        <RosterForm {...props} close={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function RosterForm({
  students,
  quizId,
  column,
  close,
}: Props & { close: () => void }) {
  const lock = useMutation(api.quiz.lockQuiz);
  const [entries, setEntries] = useState(
    () =>
      new Map(
        students.map((student) => {
          const id = normalizeStudentId(student.uniqueId ?? student._id);
          return [
            id,
            {
              id,
              name: student.secondaryIdentifier || student.name || "",
              selected: !column || isOnLockedRoster(student),
            },
          ];
        }),
      ),
  );
  const [idLabel, setIdLabel] = useState(column || "Student ID");
  const [id, setId] = useState("");
  const [name, setName] = useState("");
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [pendingImport, setPendingImport] = useState(false);
  const [saving, setSaving] = useState(false);
  const selected = [...entries.values()].filter((row) => row.selected);
  const term = search.trim().toLowerCase();
  const visible = [...entries.values()].filter(
    (row) => row.id.includes(term) || row.name.toLowerCase().includes(term),
  );

  function add(rows: RosterEntry[], repairSwapped = false) {
    setEntries((current) => {
      const next = new Map(current);
      if (repairSwapped) {
        const importedIds = new Set(
          rows.map((row) => normalizeStudentId(row.id)),
        );
        for (const entry of current.values()) {
          if (
            !importedIds.has(entry.id) &&
            importedIds.has(normalizeStudentId(entry.name))
          ) {
            next.set(entry.id, { ...entry, selected: false });
          }
        }
      }
      for (const row of rows) {
        const key = normalizeStudentId(row.id);
        next.set(key, {
          id: key,
          name: row.name.trim() || next.get(key)?.name || "",
          selected: true,
        });
      }
      return next;
    });
    setError("");
  }

  async function save() {
    setSaving(true);
    setError("");
    try {
      const nameLabel = idLabel === "Name" ? "Student name" : "Name";
      await lock({
        quizId,
        uniqueColumnForSearch: idLabel,
        columns: [idLabel, nameLabel],
        students: selected.map((row) => ({
          [idLabel]: row.id,
          [nameLabel]: row.name,
        })),
      });
      close();
    } catch (err) {
      setError(
        err instanceof ConvexError
          ? String(err.data)
          : "Could not save the roster. Try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div className="min-h-0 min-w-0 space-y-5 overflow-y-auto px-1 pb-1">
        <ImportStudents
          onPending={setPendingImport}
          onImport={(rows, label) => {
            add(rows, !!column && isNameHeader(column));
            setIdLabel(label);
          }}
        />
        <form
          className="space-y-2 border-t pt-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!validStudentId(id)) {
              setError("Enter a nonblank ID without control characters.");
              return;
            }
            if (entries.get(normalizeStudentId(id))?.selected) {
              setError("This ID is already allowed.");
              return;
            }
            add([{ id, name }]);
            setId("");
            setName("");
          }}
        >
          <h3 className="font-semibold">Allow a student</h3>
          <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
            <Input
              aria-label="Student ID"
              placeholder="Student ID"
              value={id}
              onChange={(e) => setId(e.target.value)}
            />
            <Input
              aria-label="Optional name"
              placeholder="Name (optional)"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <Button type="submit" variant="outline">
              Add
            </Button>
          </div>
        </form>
        <section className="space-y-2 border-t pt-4">
          <h3 className="font-semibold">Student roster</h3>
          <Input
            type="search"
            aria-label="Search roster"
            placeholder="Search by ID or name"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {visible.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {[true, false].map((value) => (
                <Button
                  size="sm"
                  variant="ghost"
                  key={String(value)}
                  onClick={() => {
                    const next = new Map(entries);
                    visible.forEach((row) =>
                      next.set(row.id, { ...row, selected: value }),
                    );
                    setEntries(next);
                  }}
                >
                  {value ? "Select" : "Clear"} {term ? "matches" : "all"}
                </Button>
              ))}
            </div>
          )}
          <div className="max-h-52 divide-y overflow-y-auto">
            {visible.map((row) => (
              <label
                key={row.id}
                className="flex min-h-11 cursor-pointer items-center gap-3 p-2"
              >
                <Checkbox
                  checked={row.selected}
                  onCheckedChange={(checked) =>
                    setEntries(
                      new Map(entries).set(row.id, {
                        ...row,
                        selected: checked === true,
                      }),
                    )
                  }
                />
                <span className="min-w-0 break-all">
                  {row.name && <strong className="block">{row.name}</strong>}
                  {row.id}
                </span>
              </label>
            ))}
            {!visible.length && (
              <p className="text-muted-foreground py-2 text-sm">
                {term ? "No matching students." : "No students in the roster."}
              </p>
            )}
          </div>
        </section>
      </div>
      <div className="space-y-2 border-t pt-3">
        {error && (
          <p role="alert" className="text-destructive text-sm">
            {error}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p aria-live="polite" className="text-sm">
            {selected.length
              ? selected.length + " allowed"
              : "Empty roster · No one can join"}
          </p>
          <Button
            onClick={save}
            disabled={saving || pendingImport || !!id || !!name}
          >
            {saving ? "Saving…" : column ? "Save roster" : "Lock quiz"}
          </Button>
        </div>
      </div>
    </>
  );
}
