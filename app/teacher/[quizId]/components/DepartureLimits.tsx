import { useState, type FormEvent } from "react";
import { useMutation } from "convex/react";
import { ConvexError } from "convex/values";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export default function DepartureLimits({
  quizId,
  departureLimit,
  awaySeconds,
}: {
  quizId: Id<"quizzes">;
  departureLimit?: number;
  awaySeconds?: number;
}) {
  const save = useMutation(api.quiz.setDepartureLimits);
  const [count, setCount] = useState(String(departureLimit ?? ""));
  const [seconds, setSeconds] = useState(String(awaySeconds ?? ""));
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState("");
  async function submit(e: FormEvent) {
    e.preventDefault();
    setPending(true);
    setStatus("");
    try {
      await save({
        quizId,
        departureLimit: count ? Number(count) : undefined,
        awaySeconds: seconds ? Number(seconds) : undefined,
      });
      setStatus("Limits saved.");
    } catch (err) {
      setStatus(
        err instanceof ConvexError
          ? String(err.data)
          : "Could not save limits. Try again.",
      );
    } finally {
      setPending(false);
    }
  }
  return (
    <form onSubmit={submit} className="space-y-3">
      <h2 className="font-medium">Leaving the quiz</h2>
      <p className="text-muted-foreground text-sm">
        Student Answers records each time the quiz is hidden or loses focus.
        Close an attempt when either limit is reached. Leave both blank to
        record departures only.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm">
          Number of departures
          <Input
            type="number"
            min="1"
            max="86400"
            step="1"
            placeholder="No limit"
            value={count}
            onChange={(e) => {
              setStatus("");
              setCount(e.target.value);
            }}
          />
        </label>
        <label className="grid gap-1 text-sm">
          Seconds away in one visit
          <Input
            type="number"
            min="1"
            max="86400"
            step="1"
            placeholder="No limit"
            value={seconds}
            onChange={(e) => {
              setStatus("");
              setSeconds(e.target.value);
            }}
          />
        </label>
      </div>
      <p className="text-muted-foreground text-xs">
        Changes apply from the next departure. Submitted answers are kept.
      </p>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save limits"}
        </Button>
        <span role="status" className="text-sm">
          {status}
        </span>
      </div>
    </form>
  );
}
