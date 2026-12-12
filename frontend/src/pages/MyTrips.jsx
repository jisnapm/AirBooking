import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/axios";
import StatusBadge from "../components/StatusBadge";
import { formatDate, formatDuration, formatPrice, formatTime } from "../utils/format";

const POLL_MS = 20000;

const PAYMENT_STYLES = {
  paid: "bg-green-100 text-green-700",
  pending: "bg-amber-100 text-amber-700",
  failed: "bg-red-100 text-red-700",
};

function TripCard({ booking }) {
  const { flight } = booking;
  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      {flight.status !== "on_time" && (
        <div
          className={`px-4 py-2 text-sm font-medium ${
            flight.status === "cancelled" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-800"
          }`}
        >
          {flight.status === "cancelled"
            ? "This flight has been cancelled."
            : "This flight is delayed. Check back for updates."}
        </div>
      )}

      <div className="p-4 flex flex-col md:flex-row md:items-center gap-4">
        <div className="md:w-44">
          <p className="font-semibold text-slate-800">{flight.airline}</p>
          <p className="text-sm text-slate-500">{flight.flight_no}</p>
          <div className="mt-1"><StatusBadge status={flight.status} /></div>
        </div>

        <div className="flex-1 flex items-center gap-4">
          <div className="text-center">
            <p className="text-xl font-bold text-slate-800">{formatTime(flight.departure_time)}</p>
            <p className="text-sm font-medium text-slate-600">{flight.origin}</p>
          </div>
          <div className="flex-1 text-center text-xs text-slate-500">
            <p>{formatDuration(flight.departure_time, flight.arrival_time)}</p>
            <div className="border-t border-slate-300 my-1" />
            <p>{formatDate(flight.departure_time)}</p>
          </div>
          <div className="text-center">
            <p className="text-xl font-bold text-slate-800">{formatTime(flight.arrival_time)}</p>
            <p className="text-sm font-medium text-slate-600">{flight.destination}</p>
          </div>
        </div>

        <div className="md:text-right text-sm space-y-1 md:w-52">
          <p>
            <span className="text-slate-500">Ref </span>
            <span className="font-mono font-semibold text-slate-800">{booking.booking_reference}</span>
          </p>
          <p className="text-slate-600">
            {booking.seats_booked} seat{booking.seats_booked === 1 ? "" : "s"} · {formatPrice(booking.total_price)}
          </p>
          <span
            className={`inline-block text-xs font-medium px-2 py-0.5 rounded-full capitalize ${
              PAYMENT_STYLES[booking.payment_status] || "bg-slate-100 text-slate-600"
            }`}
          >
            {booking.payment_status}
          </span>
          <p className="text-xs text-slate-400">Booked {formatDate(booking.created_at)}</p>
        </div>
      </div>
    </div>
  );
}

export default function MyTrips() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("upcoming");

  const load = useCallback(async (silent = false) => {
    try {
      const { data } = await api.get("/bookings/");
      setBookings(data);
      setError("");
    } catch {
      if (!silent) setError("Could not load your trips. Please try again.");
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(() => load(true), POLL_MS);
    return () => clearInterval(timer);
  }, [load]);

  const now = new Date();
  const upcoming = bookings
    .filter((b) => new Date(b.flight.departure_time) > now)
    .sort((a, b) => new Date(a.flight.departure_time) - new Date(b.flight.departure_time));
  const past = bookings
    .filter((b) => new Date(b.flight.departure_time) <= now)
    .sort((a, b) => new Date(b.flight.departure_time) - new Date(a.flight.departure_time));
  const shown = tab === "upcoming" ? upcoming : past;

  const tabClass = (name) =>
    `px-4 py-2 text-sm font-medium rounded-lg transition ${
      tab === name ? "bg-sky-600 text-white" : "bg-white border border-slate-300 text-slate-600 hover:bg-slate-50"
    }`;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">My trips</h1>
        <p className="text-slate-500 text-sm">Your bookings, with live flight status.</p>
      </div>

      <div className="flex gap-2">
        <button onClick={() => setTab("upcoming")} className={tabClass("upcoming")}>
          Upcoming ({upcoming.length})
        </button>
        <button onClick={() => setTab("past")} className={tabClass("past")}>
          Past ({past.length})
        </button>
      </div>

      {error && (
        <div className="text-sm rounded-lg px-3 py-2 border bg-red-50 text-red-700 border-red-200">{error}</div>
      )}

      {loading ? (
        <p className="text-slate-500">Loading your trips...</p>
      ) : shown.length === 0 && !error ? (
        <div className="text-center bg-white border border-dashed border-slate-300 rounded-xl py-12 text-slate-500 space-y-2">
          <p>{tab === "upcoming" ? "You have no upcoming trips." : "No past trips yet."}</p>
          {tab === "upcoming" && (
            <Link to="/" className="text-sky-700 font-medium hover:underline">Search for flights</Link>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {shown.map((booking) => <TripCard key={booking.id} booking={booking} />)}
        </div>
      )}
    </div>
  );
}