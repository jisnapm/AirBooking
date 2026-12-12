import { useCallback, useEffect, useState } from "react";
import api from "../../api/axios";
import { formatPrice } from "../../utils/format";

function StatCard({ label, value, tone = "text-slate-800" }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4">
      <p className="text-sm text-slate-500">{label}</p>
      <p className={`text-2xl font-bold mt-1 ${tone}`}>{value}</p>
    </div>
  );
}

export default function StatsPanel() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const { data } = await api.get("/admin/stats/");
      setStats(data);
      setError("");
    } catch {
      setError("Could not load statistics.");
    }
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, [load]);

  if (error) {
    return <div className="text-sm rounded-lg px-3 py-2 border bg-red-50 text-red-700 border-red-200">{error}</div>;
  }
  if (!stats) return <p className="text-slate-500">Loading statistics...</p>;

  const perFlight = [...stats.bookings_per_flight].sort((a, b) => b.booking_count - a.booking_count);
  const maxCount = Math.max(1, ...perFlight.map((f) => f.booking_count));

  return (
    <div className="space-y-6">
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        <StatCard label="Active bookings" value={stats.total_bookings} />
        <StatCard label="Cancelled bookings" value={stats.cancelled_bookings} tone="text-slate-500" />
        <StatCard label="Revenue" value={formatPrice(stats.total_revenue)} tone="text-sky-700" />
        <StatCard label="Users awaiting approval" value={stats.users_by_status.pending} tone="text-amber-600" />
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4">
        <h2 className="font-semibold text-slate-800 mb-3">Bookings per flight</h2>
        {perFlight.length === 0 ? (
          <p className="text-sm text-slate-500">No flights yet.</p>
        ) : (
          <ul className="space-y-2">
            {perFlight.map((f) => (
              <li key={f.id} className="flex items-center gap-3 text-sm">
                <span className="w-28 shrink-0 text-slate-700">
                  {f.flight_no} <span className="text-slate-400">{f.origin}→{f.destination}</span>
                </span>
                <div className="flex-1 bg-slate-100 rounded-full h-3 overflow-hidden">
                  <div
                    className="bg-sky-500 h-3 rounded-full"
                    style={{ width: `${(f.booking_count / maxCount) * 100}%` }}
                  />
                </div>
                <span className="w-6 text-right font-medium text-slate-700">{f.booking_count}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <p className="text-xs text-slate-400">
        Users: {stats.users_by_status.approved} approved · {stats.users_by_status.pending} pending ·{" "}
        {stats.users_by_status.rejected} rejected. Refreshes every 30 seconds.
      </p>
    </div>
  );
}