import { Link } from "react-router-dom";
import StatusBadge from "./StatusBadge";
import { formatDate, formatDuration, formatPrice, formatTime } from "../utils/format";

export default function FlightCard({ flight }) {
  const cancelled = flight.status === "cancelled";
  const soldOut = flight.available_seats === 0;
  const lowSeats = flight.available_seats > 0 && flight.available_seats <= 10;
  const bookable = !cancelled && !soldOut;

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 flex flex-col md:flex-row md:items-center gap-4">
      <div className="md:w-40">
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

      <div className="md:text-right md:w-40 flex md:block items-center justify-between">
        <div>
          <p className="text-xl font-bold text-sky-700">{formatPrice(flight.price)}</p>
          <p className={`text-xs ${lowSeats ? "text-amber-600 font-medium" : "text-slate-500"}`}>
            {soldOut ? "Sold out" : `${flight.available_seats} seats left`}
          </p>
        </div>
        {bookable ? (
          <Link
            to={`/flights/${flight.id}`}
            className="md:mt-2 inline-block bg-sky-600 hover:bg-sky-700 text-white text-sm font-medium rounded-lg px-4 py-2 transition"
          >
            View &amp; book
          </Link>
        ) : (
          <span className="md:mt-2 inline-block text-sm text-slate-400">Unavailable</span>
        )}
      </div>
    </div>
  );
}