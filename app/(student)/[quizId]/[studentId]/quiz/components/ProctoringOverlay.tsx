"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Maximize2, MonitorX, ShieldAlert, EyeOff } from "lucide-react";

interface ProctoringOverlayProps {
  sessionConflict: boolean;
  needsFullscreen: boolean;
  isSplitScreen: boolean;
  isBlurred: boolean;
  onEnterFullscreen: () => void;
  onClaimSession: () => void;
}

export default function ProctoringOverlay({
  sessionConflict,
  needsFullscreen,
  isSplitScreen,
  isBlurred,
  onEnterFullscreen,
  onClaimSession,
}: ProctoringOverlayProps) {
  if (sessionConflict) {
    return (
      <div className="bg-background/95 fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-md">
        <Card className="max-w-md text-center">
          <CardHeader className="items-center gap-2">
            <ShieldAlert className="text-destructive h-10 w-10" />
            <h2 className="text-lg font-semibold">
              Quiz opened in another tab or device
            </h2>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-muted-foreground text-sm">
              This quiz allows only one active browser session at a time. Opening
              it elsewhere has been logged for your teacher.
            </p>
            <Button onClick={onClaimSession} className="w-full">
              Continue in this tab
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (needsFullscreen) {
    return (
      <div className="bg-background/95 fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-md">
        <Card className="max-w-md text-center">
          <CardHeader className="items-center gap-2">
            <Maximize2 className="text-primary h-10 w-10" />
            <h2 className="text-lg font-semibold">Fullscreen required</h2>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-muted-foreground text-sm">
              Your teacher requires fullscreen mode for this quiz. Exiting
              fullscreen hides the question and is reported automatically.
            </p>
            <Button onClick={onEnterFullscreen} className="w-full">
              Enter Fullscreen
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isSplitScreen) {
    return (
      <div className="bg-background/95 fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-md">
        <Card className="max-w-md text-center">
          <CardHeader className="items-center gap-2">
            <MonitorX className="text-destructive h-10 w-10" />
            <h2 className="text-lg font-semibold">
              Maximize your browser window
            </h2>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground text-sm">
              Split-screen windows and browser sidebars are disabled for this
              quiz. Expand your window to full size to continue.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isBlurred) {
    return (
      <div className="bg-background/90 fixed inset-0 z-40 flex items-center justify-center p-4 backdrop-blur-lg">
        <div className="flex flex-col items-center gap-2 text-center">
          <EyeOff className="text-muted-foreground h-8 w-8" />
          <p className="text-sm font-medium">
            Question hidden while quiz window is unfocused
          </p>
        </div>
      </div>
    );
  }

  return null;
}
