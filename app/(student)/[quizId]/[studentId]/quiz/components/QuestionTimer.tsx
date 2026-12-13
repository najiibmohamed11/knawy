"use client";

import { useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Clock } from "lucide-react";

interface QuestionTimerProps {
  questionKey: string;
  limitSeconds: number;
  paused: boolean;
  onTimeout: () => void;
}

export default function QuestionTimer({
  questionKey,
  limitSeconds,
  paused,
  onTimeout,
}: QuestionTimerProps) {
  const [remaining, setRemaining] = useState(limitSeconds);
  const firedRef = useRef(false);
  const onTimeoutRef = useRef(onTimeout);

  useEffect(() => {
    onTimeoutRef.current = onTimeout;
  }, [onTimeout]);

  useEffect(() => {
    setRemaining(limitSeconds);
    firedRef.current = false;
  }, [questionKey, limitSeconds]);

  useEffect(() => {
    if (paused) return;
    const interval = window.setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          if (!firedRef.current) {
            firedRef.current = true;
            queueMicrotask(() => onTimeoutRef.current());
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [paused, questionKey]);

  const mins = Math.floor(remaining / 60);
  const secs = remaining % 60;
  const urgent = remaining <= Math.min(10, Math.ceil(limitSeconds * 0.25));

  return (
    <Badge
      variant={urgent ? "destructive" : "secondary"}
      className="flex items-center gap-1 font-mono"
    >
      <Clock className="h-3.5 w-3.5" />
      <span>
        {mins > 0
          ? `${mins}:${String(secs).padStart(2, "0")}`
          : `${secs}s`}
      </span>
    </Badge>
  );
}
