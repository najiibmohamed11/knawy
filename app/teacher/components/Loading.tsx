import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardFooter } from "@/components/ui/card";

export default function TeacherLoading() {
  return (
    <div
      className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
      aria-label="Loading quizzes"
      role="status"
    >
      {Array.from({ length: 6 }, (_, index) => (
        <Card key={index} className="gap-4 pt-5 pb-0">
          <div className="flex justify-between px-5">
            <Skeleton className="h-6 w-1/2" />
            <Skeleton className="h-5 w-16 rounded-full" />
          </div>
          <div className="grid gap-2 px-5">
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-5 w-28" />
          </div>
          <CardFooter className="bg-primary/5 rounded-b-xl px-5 py-3">
            <Skeleton className="h-4 w-24" />
          </CardFooter>
        </Card>
      ))}
    </div>
  );
}
