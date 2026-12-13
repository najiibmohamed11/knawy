import type { Doc } from "@/convex/_generated/dataModel";

export default function DepartureNotice({
  settings,
  departures,
  violations,
}: {
  settings: Doc<"quizzes">["settings"];
  departures?: number;
  violations?: number;
}) {
  const activeRules: string[] = [];
  if (settings.aiPrevention) {
    activeRules.push("Copy, paste, right-click, and restricted shortcuts are blocked and logged.");
  }
  if (settings.requireFullscreen) {
    activeRules.push("Fullscreen mode is required.");
  }
  if (settings.blockSplitScreen) {
    activeRules.push("Split-screen and browser sidebars are blocked.");
  }
  if (settings.singleSessionLock) {
    activeRules.push("Only one active tab/device is allowed.");
  }
  if (settings.questionTimeLimitSeconds) {
    activeRules.push(
      `Each question has a ${settings.questionTimeLimitSeconds}s time limit.`,
    );
  }

  return (
    <div className="text-muted-foreground space-y-1 text-sm">
      <p>
        Your teacher can see how many times you switch away from the quiz tab or
        window.
      </p>
      {departures !== undefined && (
        <p>
          Departures: {departures}
          {settings.departureLimit ? ` / ${settings.departureLimit}` : ""}.
          {violations !== undefined && violations > 0 && (
            <>
              {" "}
              Flags: {violations}
              {settings.violationLimit ? ` / ${settings.violationLimit}` : ""}.
            </>
          )}
        </p>
      )}
      {settings.departureLimit && (
        <p>Your attempt closes on departure {settings.departureLimit}.</p>
      )}
      {settings.awaySeconds && (
        <p>
          Your attempt closes after {settings.awaySeconds} seconds continuously
          away.
        </p>
      )}
      {settings.violationLimit && (
        <p>
          Your attempt closes after {settings.violationLimit} integrity
          violation{settings.violationLimit === 1 ? "" : "s"}.
        </p>
      )}
      {activeRules.length > 0 && (
        <p className="text-xs">{activeRules.join(" ")}</p>
      )}
    </div>
  );
}
