export default function AdminRouteLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="flex items-center justify-between border-b border-slate-200 pb-4">
        <div className="h-7 w-60 rounded-lg bg-slate-200" />
        <div className="h-9 w-24 rounded-lg bg-slate-200" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <div key={item} className="h-24 rounded-xl border border-slate-200 bg-white p-4">
            <div className="h-3.5 w-28 rounded bg-slate-200" />
            <div className="mt-3 h-7 w-20 rounded bg-slate-100" />
          </div>
        ))}
      </div>
      <div className="h-80 rounded-xl border border-slate-200 bg-white" />
    </div>
  );
}
