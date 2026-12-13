import { Skeleton } from "@/components/ui/skeleton";

export default function QuizDetailLoading() {
  return (
    <div className="grid gap-5" role="status" aria-label="Loading quiz">
      <Skeleton className="h-7 w-24" />
      <Skeleton className="h-8 w-56" />
      <Skeleton className="h-52 md:h-31" />
      <Skeleton className="h-9 w-full sm:w-80" />
      <Skeleton className="h-64" />
    </div>
  );
}
