import LiveTracker from "../components/LiveTracker";
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api from "../api/axios";
import StatusBadge from "../components/StatusBadge";
import { formatDate, formatDuration, formatPrice, formatTime } from "../utils/format";

const POLL_MS = 15000;

export default function FlightDetail() {
  const { id } = useParams();
  const [flight, setFlight] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [lastUpdated, setLastUpdated] = useState(null);

  const [seats, setSeats] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState("");
  const [booking, setBooking] = useState(null);

  const loadFlight = useCallback(
    async (silent = false) => {
      try {
        const { data } = await api.get(`/flights/${id}/`);
        setFlight(data);
        setLastUpdated(new Date());
        setLoadError("");
      } catch (err) {
        if (!silent) {
          setLoadError(err.response?.status === 404 ? "Flight not found." : "Could not load this flight.");
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [id]
  );

  // Load once, then refresh quietly every 15 seconds
  useEffect(() => {
    loadFlight();
    const timer = setInterval(() => loadFlight(true), POLL_MS);
    return () => clearInterval(timer);
  }, [loadFlight]);

  const handleBook = async () => {
    setBookingError("");
    setSubmitting(true);
    try {
      const { data } = await api.post("/bookings/", { flight_id: flight.id, seats: seatCount });
      setBooking(data);
    } catch (err) {
      const data = err.response?.data;
      let message = "Could not complete the booking. Please try again.";
      if (data?.error) message = data.error;
      else if (data && typeof data === "object") message = Object.values(data).flat().join(" ");
      setBookingError(message);
    } finally {
      setSubmitting(false);
      loadFlight(true); // refresh the seat count either way
    }
  };

  if (loading) return <p className="text-slate-500">Loading flight...</p>;

  if (loadError || !flight) {
    return (
      <div className="space-y-3">
        <div className="text-sm rounded-lg px-3 py-2 border bg-red-50 text-red-700 border-red-200">
          {loadError || "Flight not found."}
        </div>
        <Link to="/" className="text-sky-700 hover:underline text-sm">← Back to search</Link>
      </div>
    );
  }

  const maxSeats = Math.min(9, flight.available_seats ?? 0);
  const seatCount = Math.min(seats, Math.max(maxSeats, 1));
  const departed = new Date(flight.departure_time) <= new Date();
  const cancelled = flight.status === "cancelled";
  const soldOut = flight.available_seats === 0;
  const bookable = !departed && !cancelled && !soldOut;
  const total = Number(flight.price) * seatCount;

  let unavailableReason = "";
  if (cancelled) unavailableReason = "This flight has been cancelled.";
  else if (departed) unavailableReason = "This flight has already departed.";
  else if (soldOut) unavailableReason = "This flight is sold out.";

  return (
    <div className="space-y-4">
      <Link to="/" className="text-sm text-sky-700 hover:underline">← Back to search</Link>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Flight details */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-6">
          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-xl font-bold text-slate-800">{flight.airline}</h1>
              <p className="text-sm text-slate-500">Flight {flight.flight_no}</p>
            </div>
            <div className="text-right">
              <StatusBadge status={flight.status} />
              <p className="text-xs text-slate-400 mt-1 flex items-center justify-end gap-1">
                <span className="inline-block h-2 w-2 rounded-full bg-green-500 animate-pulse" />
                Live · updated {lastUpdated?.toLocaleTimeString("en-IN")}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-center">
              <p className="text-3xl font-bold text-slate-800">{formatTime(flight.departure_time)}</p>
              <p className="text-lg font-semibold text-slate-600">{flight.origin}</p>
            </div>
            <div className="flex-1 text-center text-sm text-slate-500">
              <p>{formatDuration(flight.departure_time, flight.arrival_time)}</p>
              <div className="border-t-2 border-dashed border-slate-300 my-1" />
              <p>Non-stop</p>
            </div>
            <div className="text-center">
              <p className="text-3xl font-bold text-slate-800">{formatTime(flight.arrival_time)}</p>
              <p className="text-lg font-semibold text-slate-600">{flight.destination}</p>
            </div>
          </div>

          <dl className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm border-t border-slate-100 pt-4">
            <div>
              <dt className="text-slate-500">Date</dt>
              <dd className="font-medium text-slate-800">{formatDate(flight.departure_time)}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Price per seat</dt>
              <dd className="font-medium text-slate-800">{formatPrice(flight.price)}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Seats available</dt>
              <dd className="font-medium text-slate-800">{flight.available_seats} of {flight.total_seats}</dd>
            </div>
          </dl>
        </div>
        <LiveTracker flightId={flight.id} />
        {/* Booking panel */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-4 h-fit">
          {booking ? (
            <div className="space-y-4 text-center">
              <div className="text-4xl">🎉</div>
              <h2 className="text-lg font-bold text-slate-800">Booking confirmed</h2>
              <div className="bg-slate-50 rounded-lg p-3 text-sm space-y-1 text-left">
                <p><span className="text-slate-500">Reference:</span> <span className="font-mono font-semibold">{booking.booking_reference}</span></p>
                <p><span className="text-slate-500">Seats:</span> {booking.seats_booked}</p>
                <p><span className="text-slate-500">Total paid:</span> {formatPrice(booking.total_price)}</p>
                <p><span className="text-slate-500">Payment:</span> {booking.payment_status}</p>
              </div>
              <Link to="/my-trips" className="block bg-sky-600 hover:bg-sky-700 text-white font-medium rounded-lg py-2 transition">
                View my trips
              </Link>
              <Link to="/" className="block text-sm text-sky-700 hover:underline">Book another flight</Link>
            </div>
          ) : bookable ? (
            <>
              <h2 className="text-lg font-bold text-slate-800">Book this flight</h2>

              {bookingError && (
                <div className="text-sm rounded-lg px-3 py-2 border bg-red-50 text-red-700 border-red-200">
                  {bookingError}
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Seats</label>
                <select
                  value={seatCount}
                  onChange={(e) => setSeats(Number(e.target.value))}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                  {Array.from({ length: maxSeats }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                <span className="text-slate-500 text-sm">Total</span>
                <span className="text-xl font-bold text-sky-700">{formatPrice(total)}</span>
              </div>

              <button
                onClick={handleBook}
                disabled={submitting}
                className="w-full bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white font-medium rounded-lg py-2 transition"
              >
                {submitting ? "Processing payment..." : "Confirm booking"}
              </button>
              <p className="text-xs text-slate-400 text-center">Demo payment. No real charge is made.</p>
            </>
          ) : (
            <div className="text-center text-slate-500 py-4">
              <p className="font-medium text-slate-700">Booking unavailable</p>
              <p className="text-sm mt-1">{unavailableReason}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}