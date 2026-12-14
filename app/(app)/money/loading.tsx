export default function MoneyLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-7 w-40 rounded-lg bg-[#142033]" />
          <div className="h-4 w-56 rounded bg-[#142033]" />
        </div>
        <div className="h-9 w-36 rounded-xl bg-[#142033]" />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="h-28 rounded-2xl border border-[#26344A] bg-[#142033]"
          />
        ))}
      </div>
      <div className="h-44 rounded-2xl border border-[#26344A] bg-[#142033]" />
      <div className="h-64 rounded-2xl border border-[#26344A] bg-[#0A101C]" />
    </div>
  );
}
