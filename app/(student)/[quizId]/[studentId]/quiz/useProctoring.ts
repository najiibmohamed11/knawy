"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation } from "convex/react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import {
  isSplitScreenViewport,
  type ProctoringEventType,
} from "@/lib/proctoring";

function getOrCreateTabSessionId(studentId: string): string {
  const key = `knowy_session_${studentId}`;
  try {
    const existing = window.sessionStorage.getItem(key);
    if (existing) return existing;
    const generated =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    window.sessionStorage.setItem(key, generated);
    return generated;
  } catch {
    return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }
}

interface UseProctoringOptions {
  active: boolean;
  quizId: string;
  studentId: string;
  currentQuestionId?: Id<"questions">;
  settings?: Doc<"quizzes">["settings"];
  activeSessionId?: string;
  onPasteAttempt?: () => void;
}

export function useProctoring({
  active,
  quizId,
  studentId,
  currentQuestionId,
  settings,
  activeSessionId,
  onPasteAttempt,
}: UseProctoringOptions) {
  const reportFocus = useMutation(api.student.reportFocus);
  const logEventMutation = useMutation(api.student.logProctoringEvent);
  const claimSessionMutation = useMutation(api.student.claimSession);

  const [sessionId, setSessionId] = useState<string>("");
  const [isBlurred, setIsBlurred] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(true);
  const [isSplitScreen, setIsSplitScreen] = useState(false);

  const hadEnteredFullscreenRef = useRef(false);
  const currentQuestionRef = useRef<Id<"questions"> | undefined>(
    currentQuestionId,
  );
  const lastEventAtRef = useRef<Record<string, number>>({});
  const onPasteAttemptRef = useRef(onPasteAttempt);

  useEffect(() => {
    currentQuestionRef.current = currentQuestionId;
  }, [currentQuestionId]);

  useEffect(() => {
    onPasteAttemptRef.current = onPasteAttempt;
  }, [onPasteAttempt]);

  const logEvent = useCallback(
    (
      type: ProctoringEventType,
      detail?: string,
      throttleMs = 1500,
    ) => {
      if (!active) return;
      const now = Date.now();
      const prev = lastEventAtRef.current[type] ?? 0;
      if (now - prev < throttleMs) return;
      lastEventAtRef.current[type] = now;
      void logEventMutation({
        quizId: quizId as Id<"quizzes">,
        studentId: studentId as Id<"students">,
        questionId: currentQuestionRef.current,
        type,
        detail,
      }).catch(() => {});
    },
    [active, quizId, studentId, logEventMutation],
  );

  // 1. Single-session claim
  const claimThisSession = useCallback(() => {
    if (!active || !sessionId) return;
    void claimSessionMutation({
      quizId: quizId as Id<"quizzes">,
      studentId: studentId as Id<"students">,
      sessionId,
    }).catch(() => {});
  }, [active, quizId, studentId, sessionId, claimSessionMutation]);

  useEffect(() => {
    if (!studentId) return;
    setSessionId(getOrCreateTabSessionId(studentId));
  }, [studentId]);

  const claimedOnceRef = useRef(false);
  useEffect(() => {
    if (!active || !sessionId || !settings?.singleSessionLock) return;
    if (!claimedOnceRef.current) {
      claimedOnceRef.current = true;
      claimThisSession();
    }
  }, [active, sessionId, settings?.singleSessionLock, claimThisSession]);

  const sessionConflict = Boolean(
    active &&
      settings?.singleSessionLock &&
      sessionId &&
      activeSessionId &&
      activeSessionId !== sessionId,
  );

  // 2. Tab / window focus tracking + instant privacy blur
  useEffect(() => {
    if (!active) {
      setIsBlurred(false);
      return;
    }
    let previous: boolean | undefined;
    function report(away: boolean, reason?: "tab_switch" | "window_blur") {
      setIsBlurred(away);
      if (away === previous) return;
      previous = away;
      void reportFocus({
        quizId: quizId as Id<"quizzes">,
        studentId: studentId as Id<"students">,
        away,
        questionId: currentQuestionRef.current,
        reason,
      }).catch(() => {
        if (previous === away) previous = undefined;
      });
    }
    const leaveBlur = () => report(true, "window_blur");
    const leaveTab = () => report(true, "tab_switch");
    const resume = () => {
      if (!document.hidden) report(false);
    };
    const visibility = () => {
      if (document.hidden) leaveTab();
      else if (document.hasFocus()) resume();
    };
    visibility();
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("blur", leaveBlur);
    window.addEventListener("focus", resume);
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("blur", leaveBlur);
      window.removeEventListener("focus", resume);
    };
  }, [active, quizId, studentId, reportFocus]);

  // 3. Fullscreen enforcement
  const enterFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      toast.error("Please allow fullscreen mode to continue the quiz.");
    }
  }, []);

  useEffect(() => {
    if (!active || !settings?.requireFullscreen) {
      setIsFullscreen(true);
      return;
    }
    const syncFullscreen = () => {
      const inFs = Boolean(document.fullscreenElement);
      setIsFullscreen(inFs);
      if (inFs) {
        hadEnteredFullscreenRef.current = true;
      } else if (hadEnteredFullscreenRef.current) {
        logEvent("fullscreen_exit", "Student exited fullscreen mode", 2000);
        toast.error("Fullscreen exited", {
          description: "This event has been reported to your teacher.",
        });
      }
    };
    syncFullscreen();
    document.addEventListener("fullscreenchange", syncFullscreen);
    return () => {
      document.removeEventListener("fullscreenchange", syncFullscreen);
    };
  }, [active, settings?.requireFullscreen, logEvent]);

  // 4. Split-screen / AI sidebar detection
  useEffect(() => {
    if (!active || !settings?.blockSplitScreen) {
      setIsSplitScreen(false);
      return;
    }
    const checkViewport = () => {
      const split = isSplitScreenViewport(
        window.innerWidth,
        window.innerHeight,
        window.screen.availWidth,
        window.screen.availHeight,
      );
      setIsSplitScreen(split);
      if (split) {
        logEvent(
          "split_screen",
          `Viewport ${window.innerWidth}x${window.innerHeight} of ${window.screen.availWidth}x${window.screen.availHeight}`,
          5000,
        );
      }
    };
    checkViewport();
    window.addEventListener("resize", checkViewport);
    return () => {
      window.removeEventListener("resize", checkViewport);
    };
  }, [active, settings?.blockSplitScreen, logEvent]);

  // 5. Clipboard, right-click, drag/drop, beforeinput & restricted shortcuts
  useEffect(() => {
    if (!active || !settings?.aiPrevention) return;

    const handleClipboard = (e: ClipboardEvent) => {
      e.preventDefault();
      const map: Record<string, ProctoringEventType> = {
        copy: "copy_attempt",
        cut: "cut_attempt",
        paste: "paste_attempt",
      };
      const eventType = map[e.type] ?? "copy_attempt";
      if (e.type === "paste") {
        onPasteAttemptRef.current?.();
      }
      logEvent(eventType, `Blocked ${e.type}`);
      toast.error(`Not allowed to ${e.type}`, {
        description: "This action has been reported to your teacher.",
        duration: 4000,
      });
    };

    const handleBeforeInput = (e: Event) => {
      const inputEvent = e as InputEvent;
      if (
        inputEvent.inputType === "insertFromPaste" ||
        inputEvent.inputType === "insertFromDrop"
      ) {
        e.preventDefault();
        onPasteAttemptRef.current?.();
        logEvent(
          inputEvent.inputType === "insertFromDrop"
            ? "drag_drop"
            : "paste_attempt",
          `Blocked ${inputEvent.inputType}`,
        );
        toast.error("Pasting or dropping text is disabled", {
          description: "This action has been reported to your teacher.",
        });
      }
    };

    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      logEvent("context_menu", "Blocked right-click", 3000);
    };

    const handleDragDrop = (e: DragEvent) => {
      e.preventDefault();
      logEvent("drag_drop", `Blocked ${e.type}`, 2000);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      const key = e.key.toLowerCase();

      if (
        e.key === "F12" ||
        (mod && e.shiftKey && (key === "i" || key === "j" || key === "c")) ||
        (mod && key === "u")
      ) {
        e.preventDefault();
        logEvent("devtools_shortcut", `Pressed ${e.key}`, 2500);
        toast.error("Developer shortcuts are disabled during the quiz.");
        return;
      }

      if (e.key === "PrintScreen") {
        e.preventDefault();
        logEvent("shortcut_blocked", "PrintScreen pressed", 2500);
        toast.error("Screenshots are not allowed during this quiz.");
        return;
      }

      if (mod && (key === "p" || key === "s")) {
        e.preventDefault();
        logEvent("shortcut_blocked", `Pressed Ctrl/Cmd+${key.toUpperCase()}`, 2500);
        toast.error("Printing and saving are disabled during this quiz.");
      }
    };

    document.addEventListener("copy", handleClipboard);
    document.addEventListener("cut", handleClipboard);
    document.addEventListener("paste", handleClipboard);
    document.addEventListener("beforeinput", handleBeforeInput);
    document.addEventListener("contextmenu", handleContextMenu);
    document.addEventListener("dragstart", handleDragDrop);
    document.addEventListener("drop", handleDragDrop);
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("copy", handleClipboard);
      document.removeEventListener("cut", handleClipboard);
      document.removeEventListener("paste", handleClipboard);
      document.removeEventListener("beforeinput", handleBeforeInput);
      document.removeEventListener("contextmenu", handleContextMenu);
      document.removeEventListener("dragstart", handleDragDrop);
      document.removeEventListener("drop", handleDragDrop);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [active, settings?.aiPrevention, logEvent]);

  const needsFullscreen = Boolean(
    active && settings?.requireFullscreen && !isFullscreen,
  );

  return {
    sessionId,
    isBlurred,
    needsFullscreen,
    isSplitScreen,
    sessionConflict,
    enterFullscreen,
    claimThisSession,
    logEvent,
  };
}
