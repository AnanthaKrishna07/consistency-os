export default function HabitsLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-7 w-32 rounded-lg bg-[#11151B]" />
          <div className="h-4 w-52 rounded bg-[#11151B]" />
        </div>
        <div className="h-9 w-28 rounded-lg bg-[#11151B]" />
      </div>
      <div className="h-20 rounded-xl border border-[#1E2630] bg-[#11151B]" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="h-44 rounded-2xl border border-[#1E2630] bg-[#11151B]"
          />
        ))}
      </div>
    </div>
  );
}
