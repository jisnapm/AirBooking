import { useEffect, useState } from "react";
import api from "../api/axios";

const LABELS = {
  scheduled: "Scheduled",
  "en-route": "In the air",
  landed: "Landed",
  "on-ground": "On the ground",
};

export default function LiveTracker({ flightId }) {
  const [live, setLive] = useState(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const { data } = await api.get(`/flights/${flightId}/live/`);
        if (active) setLive(data);
      } catch {
        if (active) setLive({ available: false, reason: "Live tracking is temporarily unavailable." });
      }
    };
    load();
    const timer = setInterval(load, 30000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [flightId]);

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
      <div className="flex items-center justify-between mb-3">
        <h2 className="font-semibold text-slate-800">Live tracking</h2>
        {live?.available && <span className="text-xs text-slate-400">via {live.source}</span>}
      </div>

      {!live && <p className="text-sm text-slate-500">Checking live tracking...</p>}

      {live && !live.available && (
        <p className="text-sm text-slate-500">
          {live.reason} The status shown above comes from the airline's schedule.
        </p>
      )}

      {live?.available && (
        <div className="space-y-3">
          <p className="flex items-center gap-2 font-medium text-slate-800">
            {live.status === "en-route" && (
              <span className="inline-block h-2.5 w-2.5 rounded-full bg-green-500 animate-pulse" />
            )}
            {LABELS[live.status] || live.status}
          </p>

          {live.status === "scheduled" ? (
            <p className="text-sm text-slate-500">
              This aircraft has not taken off yet, so there is no position data.
            </p>
          ) : (
            <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
              <div>
                <dt className="text-slate-400">Altitude</dt>
                <dd className="font-medium">{live.altitude_m != null ? `${Math.round(live.altitude_m)} m` : "—"}</dd>
              </div>
              <div>
                <dt className="text-slate-400">Speed</dt>
                <dd className="font-medium">{live.speed_kmh != null ? `${Math.round(live.speed_kmh)} km/h` : "—"}</dd>
              </div>
              <div>
                <dt className="text-slate-400">Latitude</dt>
                <dd className="font-medium">{live.lat != null ? live.lat.toFixed(3) : "—"}</dd>
              </div>
              <div>
                <dt className="text-slate-400">Longitude</dt>
                <dd className="font-medium">{live.lng != null ? live.lng.toFixed(3) : "—"}</dd>
              </div>
            </dl>
          )}
        </div>
      )}
    </div>
  );
}