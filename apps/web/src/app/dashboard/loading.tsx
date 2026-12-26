import { Skeleton } from "@/components/ui/badge";

export default function DashboardLoading() {
  return (
    <div className="min-h-screen bg-canvas">
      <div className="h-14 border-b border-line px-6 flex items-center justify-between">
        <Skeleton className="h-7 w-28" />
        <div className="flex items-center gap-2">
          <Skeleton className="h-8 w-36" />
          <Skeleton className="h-8 w-24" />
        </div>
      </div>
      <div className="mx-auto max-w-[1360px] px-5 py-10 lg:px-8 space-y-8">
        <div className="space-y-2">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-9 w-72" />
        </div>
        <div className="grid gap-8 xl:grid-cols-12">
          <div className="xl:col-span-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <Skeleton key={n} className="h-[340px] rounded-[12px]" />
            ))}
          </div>
          <div className="xl:col-span-4 space-y-5">
            <Skeleton className="h-[220px] rounded-[12px]" />
            <Skeleton className="h-[260px] rounded-[12px]" />
          </div>
        </div>
      </div>
    </div>
  );
}
