export default function DashboardLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-7 w-56 rounded-lg bg-[#11151B]" />
          <div className="h-4 w-48 rounded bg-[#11151B]" />
        </div>
        <div className="flex gap-2">
          <div className="h-9 w-28 rounded-lg bg-[#11151B]" />
          <div className="h-9 w-28 rounded-lg bg-[#11151B]" />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="h-28 rounded-xl border border-[#1E2630] bg-[#11151B]"
          />
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="h-80 rounded-xl border border-[#1E2630] bg-[#11151B] lg:col-span-5" />
        <div className="h-80 rounded-xl border border-[#1E2630] bg-[#11151B] lg:col-span-7" />
      </div>
    </div>
  );
}
