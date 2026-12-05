export default function AdminLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-8 w-44 rounded-xl bg-stone-200" />
          <div className="h-4 w-72 rounded-lg bg-stone-200/70" />
        </div>
        <div className="h-9 w-36 rounded-full bg-stone-200" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="h-32 rounded-2xl bg-[#101E18]/90" />
        <div className="h-32 rounded-2xl bg-white border border-stone-200/70" />
        <div className="h-32 rounded-2xl bg-white border border-stone-200/70" />
        <div className="h-32 rounded-2xl bg-white border border-stone-200/70" />
      </div>
      <div className="h-64 rounded-2xl bg-white border border-stone-200/70" />
    </div>
  );
}
