import { useState } from "react";
import StatsPanel from "./StatsPanel";
import PendingUsers from "./PendingUsers";
import FlightsManager from "./FlightsManager";

const TABS = [
  { key: "overview", label: "Overview" },
  { key: "users", label: "Pending users" },
  { key: "flights", label: "Flights" },
];

export default function AdminDashboard() {
  const [tab, setTab] = useState("overview");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Admin dashboard</h1>
        <p className="text-slate-500 text-sm">Approve users, manage flights and monitor bookings.</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-4 py-2 text-sm font-medium rounded-lg transition ${
              tab === t.key
                ? "bg-sky-600 text-white"
                : "bg-white border border-slate-300 text-slate-600 hover:bg-slate-50"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "overview" && <StatsPanel />}
      {tab === "users" && <PendingUsers />}
      {tab === "flights" && <FlightsManager />}
    </div>
  );
}