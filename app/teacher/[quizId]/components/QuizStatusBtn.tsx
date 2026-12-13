"use client";

import { useState, useEffect } from "react";
import { useMutation } from "convex/react";
import { Clock, Pause, Play, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { DurationPicker } from "@/components/ui/duration-picker";

function formatTime(ms: number) {
  const seconds = Math.ceil(ms / 1000);
  return [
    Math.floor(seconds / 3600),
    Math.floor(seconds / 60) % 60,
    seconds % 60,
  ]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
}

export default function QuizStatusBtn({ quiz }: { quiz: Doc<"quizzes"> }) {
  const changeStatus = useMutation(api.quiz.changeQuizStatus);
  const restart = useMutation(api.quiz.restartEndedQuiz);
  const [duration, setDuration] = useState(quiz.duration);
  const [pending, setPending] = useState(false);
  const [remaining, setRemaining] = useState(quiz.remainingTime);
  const { expiresAt, remainingTime, status } = quiz;
  const active = status === "active";

  useEffect(() => {
    if (!active || !expiresAt) {
      setRemaining(remainingTime);
      return;
    }
    const tick = () => {
      const time = Math.max(0, expiresAt - Date.now());
      setRemaining(time);
      if (!time) clearInterval(interval);
    };
    const interval = setInterval(tick, 1000);
    tick();
    return () => clearInterval(interval);
  }, [active, expiresAt, remainingTime]);

  const ended = quiz.duration > 0 && remaining === 0;
  async function update() {
    if (pending) return;
    setPending(true);
    try {
      if (ended) await restart({ quizId: quiz._id, duration });
      else await changeStatus({ quizId: quiz._id });
    } catch {
      toast.error("Couldn’t update the quiz. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      {ended ? (
        <Dialog
          onOpenChange={(open) => {
            if (open) setDuration(quiz.duration);
          }}
        >
          <DialogTrigger asChild>
            <Button>
              <RotateCcw /> Restart quiz
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Restart quiz</DialogTitle>
              <DialogDescription>
                Choose a time limit for the next run.
              </DialogDescription>
            </DialogHeader>
            <form
              className="grid gap-5"
              onSubmit={(event) => {
                event.preventDefault();
                void update();
              }}
            >
              <DurationPicker value={duration} onChange={setDuration} />
              <DialogFooter>
                <Button disabled={pending} type="submit">
                  {pending ? "Restarting…" : "Restart quiz"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      ) : (
        <Button
          disabled={pending}
          variant={active ? "outline" : "default"}
          onClick={update}
        >
          {active ? (
            <>
              <Pause /> Pause quiz
            </>
          ) : (
            <>
              <Play />{" "}
              {remaining < quiz.duration ? "Resume quiz" : "Start quiz"}
            </>
          )}
        </Button>
      )}
      <span className="text-muted-foreground flex items-center gap-2 text-sm tabular-nums">
        <Clock className="size-4" />
        {!quiz.duration
          ? "No time limit"
          : ended
            ? "Time’s up"
            : formatTime(remaining)}
      </span>
    </div>
  );
}
