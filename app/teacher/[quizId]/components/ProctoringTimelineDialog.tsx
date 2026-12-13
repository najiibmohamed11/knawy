"use client";

import { useState } from "react";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  computeIntegritySummary,
  PROCTORING_EVENT_META,
  type ProctoringEventType,
} from "@/lib/proctoring";
import { ShieldAlert, ShieldCheck, AlertTriangle, RotateCcw, Ban } from "lucide-react";

interface ProctoringTimelineDialogProps {
  quizId: Id<"quizzes">;
  student: Doc<"students"> & {
    answers: Doc<"answers">[];
    events?: Doc<"proctoringEvents">[];
  };
  studentLabel: string;
}

function formatDuration(ms?: number) {
  if (ms === undefined) return null;
  if (ms < 1000) return `${ms}ms`;
  const secs = Math.round(ms / 1000);
  if (secs < 60) return `${secs}s`;
  const mins = Math.floor(secs / 60);
  return `${mins}m ${secs % 60}s`;
}

function formatClosedReason(reason?: Doc<"students">["closedReason"]) {
  switch (reason) {
    case "departures":
      return "departure limit";
    case "awayTime":
      return "time away";
    case "violations":
      return "integrity violations";
    case "teacher":
      return "closed by teacher";
    default:
      return null;
  }
}

export default function ProctoringTimelineDialog({
  quizId,
  student,
  studentLabel,
}: ProctoringTimelineDialogProps) {
  const reopenAttempt = useMutation(api.student.reopenAttempt);
  const closeAttempt = useMutation(api.student.closeAttemptByTeacher);
  const [busy, setBusy] = useState(false);

  const events = student.events ?? [];
  const summary = computeIntegritySummary({
    departures: student.departures,
    closedReason: student.closedReason,
    events: events.map((e) => ({
      type: e.type as ProctoringEventType,
      durationMs: e.durationMs,
    })),
    answers: student.answers,
  });

  const handleToggleAttempt = async () => {
    setBusy(true);
    try {
      if (student.closedReason) {
        await reopenAttempt({ quizId, studentId: student._id });
      } else {
        await closeAttempt({ quizId, studentId: student._id });
      }
    } finally {
      setBusy(false);
    }
  };

  const badgeClass =
    summary.level === "flagged"
      ? "bg-red-100 text-red-800 hover:bg-red-200 dark:bg-red-950 dark:text-red-300"
      : summary.level === "watch"
        ? "bg-amber-100 text-amber-800 hover:bg-amber-200 dark:bg-amber-950 dark:text-amber-300"
        : "bg-emerald-100 text-emerald-800 hover:bg-emerald-200 dark:bg-emerald-950 dark:text-emerald-300";

  const Icon =
    summary.level === "flagged"
      ? ShieldAlert
      : summary.level === "watch"
        ? AlertTriangle
        : ShieldCheck;

  const closedLabel = formatClosedReason(student.closedReason);

  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${badgeClass}`}
        >
          <Icon className="h-3.5 w-3.5" />
          <span className="capitalize">{summary.level}</span>
          {events.length > 0 && <span>({events.length})</span>}
        </button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between gap-2">
            <span>Integrity Report — {studentLabel}</span>
          </DialogTitle>
          <DialogDescription>
            Departures: {student.departures ?? 0} · Integrity flags:{" "}
            {student.violationCount ?? 0} · Risk score: {summary.score}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3">
            <div className="space-y-1 text-sm">
              <div className="flex items-center gap-2">
                <Badge
                  variant={
                    summary.level === "flagged"
                      ? "destructive"
                      : summary.level === "watch"
                        ? "secondary"
                        : "outline"
                  }
                >
                  {summary.level.toUpperCase()}
                </Badge>
                {student.awaySince !== undefined && (
                  <Badge variant="destructive">Away right now</Badge>
                )}
                {closedLabel && (
                  <span className="text-destructive text-xs font-medium">
                    Closed ({closedLabel})
                  </span>
                )}
              </div>
              {summary.reasons.length > 0 ? (
                <p className="text-muted-foreground text-xs">
                  {summary.reasons.join(" · ")}
                </p>
              ) : (
                <p className="text-muted-foreground text-xs">
                  No suspicious activity recorded.
                </p>
              )}
            </div>

            <Button
              size="sm"
              variant={student.closedReason ? "outline" : "destructive"}
              disabled={busy}
              onClick={() => void handleToggleAttempt()}
            >
              {student.closedReason ? (
                <>
                  <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                  Reopen
                </>
              ) : (
                <>
                  <Ban className="mr-1.5 h-3.5 w-3.5" />
                  Close attempt
                </>
              )}
            </Button>
          </div>

          <div>
            <h3 className="mb-2 text-sm font-medium">
              Event Timeline ({events.length})
            </h3>
            {events.length === 0 ? (
              <p className="text-muted-foreground rounded-md border border-dashed p-4 text-center text-xs">
                No proctoring events logged for this student.
              </p>
            ) : (
              <ScrollArea className="h-56 rounded-md border p-2">
                <div className="space-y-2">
                  {events.map((event) => {
                    const meta =
                      PROCTORING_EVENT_META[event.type as ProctoringEventType];
                    const dur = formatDuration(event.durationMs);
                    return (
                      <div
                        key={event._id}
                        className="bg-muted/40 flex items-start justify-between gap-2 rounded-md px-3 py-2 text-xs"
                      >
                        <div className="space-y-0.5">
                          <p className="font-medium">
                            {meta?.label ?? event.type}
                            {dur && (
                              <span className="text-muted-foreground ml-1.5 font-normal">
                                ({dur})
                              </span>
                            )}
                          </p>
                          {event.detail && (
                            <p className="text-muted-foreground">
                              {event.detail}
                            </p>
                          )}
                        </div>
                        <span className="text-muted-foreground shrink-0 font-mono">
                          {new Date(event.timestamp).toLocaleTimeString()}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </ScrollArea>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
