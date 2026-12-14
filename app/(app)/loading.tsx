export default function AppLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="space-y-2">
        <div className="h-7 w-44 rounded-lg bg-[#11151B]" />
        <div className="h-4 w-64 rounded bg-[#11151B]" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="h-28 rounded-xl border border-[#1E2630] bg-[#11151B]" />
        <div className="h-28 rounded-xl border border-[#1E2630] bg-[#11151B]" />
        <div className="h-28 rounded-xl border border-[#1E2630] bg-[#11151B]" />
      </div>
      <div className="h-64 rounded-xl border border-[#1E2630] bg-[#11151B]" />
    </div>
  );
}
