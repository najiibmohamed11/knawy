import type { Doc } from "@/convex/_generated/dataModel";

export default function DepartureNotice({
  settings,
  departures,
}: {
  settings: Doc<"quizzes">["settings"];
  departures?: number;
}) {
  return (
    <div className="text-muted-foreground space-y-1 text-sm">
      <p>
        Your teacher can see how many times you switch away from the quiz tab or
        window.
      </p>
      {departures !== undefined && <p>Departures: {departures}.</p>}
      {settings.departureLimit && (
        <p>Your attempt closes on departure {settings.departureLimit}.</p>
      )}
      {settings.awaySeconds && (
        <p>
          Your attempt closes after {settings.awaySeconds} seconds continuously
          away.
        </p>
      )}
    </div>
  );
}
