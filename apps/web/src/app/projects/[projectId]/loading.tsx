import { Skeleton } from "@/components/ui/badge";

export default function ProjectLoading() {
  return (
    <div className="mx-auto max-w-[1240px] px-5 py-8 lg:px-8 space-y-8">
      <Skeleton className="h-[230px] w-full rounded-[14px]" />
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[1, 2, 3, 4, 5, 6].map((n) => (
          <Skeleton key={n} className="h-[74px] rounded-[10px]" />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-12">
        <Skeleton className="lg:col-span-8 h-[300px] rounded-[12px]" />
        <Skeleton className="lg:col-span-4 h-[300px] rounded-[12px]" />
      </div>
    </div>
  );
}
