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
  refunded: "bg-slate-100 text-slate-600",
};

function TripCard({ booking, onCancel, cancelling }) {
  const { flight } = booking;
  const isCancelled = booking.status === "cancelled";
  const canCancel = !isCancelled && new Date(flight.departure_time) > new Date();

  return (
    <div className={`bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden ${isCancelled ? "opacity-75" : ""}`}>
      {isCancelled ? (
        <div className="px-4 py-2 text-sm font-medium bg-slate-100 text-slate-600">
          Booking cancelled. Your seats were released and the payment refunded.
        </div>
      ) : (
        flight.status !== "on_time" && (
          <div
            className={`px-4 py-2 text-sm font-medium ${
              flight.status === "cancelled" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-800"
            }`}
          >
            {flight.status === "cancelled"
              ? "This flight has been cancelled. You can cancel your booking for a refund."
              : "This flight is delayed. Check back for updates."}
          </div>
        )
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
          {!isCancelled && (
            <Link
              to={`/flights/${flight.id}`}
              className="inline-block text-sm font-medium text-sky-700 hover:underline"
            >
              Track flight →
            </Link>
          )}
          {canCancel && (
            <button
              onClick={() => onCancel(booking)}
              disabled={cancelling}
              className="mt-1 text-sm text-red-600 border border-red-200 hover:bg-red-50 disabled:opacity-60 rounded-lg px-3 py-1 transition"
            >
              {cancelling ? "Cancelling..." : "Cancel booking"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function MyTrips() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [cancellingId, setCancellingId] = useState(null);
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

  const handleCancel = async (booking) => {
    const ok = window.confirm(
      `Cancel booking ${booking.booking_reference}? Your seats will be released and the payment refunded.`
    );
    if (!ok) return;
    setActionError("");
    setCancellingId(booking.id);
    try {
      const { data } = await api.post(`/bookings/${booking.id}/cancel/`);
      setBookings((current) => current.map((b) => (b.id === data.id ? data : b)));
    } catch (err) {
      setActionError(err.response?.data?.error || "Could not cancel this booking. Please try again.");
    } finally {
      setCancellingId(null);
    }
  };

  const now = new Date();
  const byDeparture = (a, b) => new Date(a.flight.departure_time) - new Date(b.flight.departure_time);
  const active = bookings.filter((b) => b.status !== "cancelled");
  const upcoming = active.filter((b) => new Date(b.flight.departure_time) > now).sort(byDeparture);
  const past = active.filter((b) => new Date(b.flight.departure_time) <= now).sort((a, b) => byDeparture(b, a));
  const cancelled = bookings.filter((b) => b.status === "cancelled").sort((a, b) => byDeparture(b, a));

  const lists = { upcoming, past, cancelled };
  const shown = lists[tab];
  const emptyText = {
    upcoming: "You have no upcoming trips.",
    past: "No past trips yet.",
    cancelled: "No cancelled bookings.",
  };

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

      <div className="flex flex-wrap gap-2">
        <button onClick={() => setTab("upcoming")} className={tabClass("upcoming")}>Upcoming ({upcoming.length})</button>
        <button onClick={() => setTab("past")} className={tabClass("past")}>Past ({past.length})</button>
        <button onClick={() => setTab("cancelled")} className={tabClass("cancelled")}>Cancelled ({cancelled.length})</button>
      </div>

      {(error || actionError) && (
        <div className="text-sm rounded-lg px-3 py-2 border bg-red-50 text-red-700 border-red-200">
          {error || actionError}
        </div>
      )}

      {loading ? (
        <p className="text-slate-500">Loading your trips...</p>
      ) : shown.length === 0 && !error ? (
        <div className="text-center bg-white border border-dashed border-slate-300 rounded-xl py-12 text-slate-500 space-y-2">
          <p>{emptyText[tab]}</p>
          {tab === "upcoming" && (
            <Link to="/" className="text-sky-700 font-medium hover:underline">Search for flights</Link>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {shown.map((booking) => (
            <TripCard
              key={booking.id}
              booking={booking}
              onCancel={handleCancel}
              cancelling={cancellingId === booking.id}
            />
          ))}
        </div>
      )}
    </div>
  );
}