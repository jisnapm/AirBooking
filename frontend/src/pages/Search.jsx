import { useEffect, useState } from "react";
import api from "../api/axios";
import FlightCard from "../components/FlightCard";

const AIRPORTS = ["COK", "DEL", "BLR", "BOM", "MAA", "HYD"];
const EMPTY = { origin: "", destination: "", date: "", available: false };

export default function Search() {
  const [filters, setFilters] = useState(EMPTY);
  const [flights, setFlights] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchFlights = async (active) => {
    setLoading(true);
    setError("");
    try {
      const params = {};
      if (active.origin.trim()) params.origin = active.origin.trim();
      if (active.destination.trim()) params.destination = active.destination.trim();
      if (active.date) params.date = active.date;
      if (active.available) params.available = "true";
      const { data } = await api.get("/flights/search/", { params });
      setFlights(data);
    } catch (err) {
      setError(err.response?.data?.error || "Could not load flights. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // Load all upcoming flights when the page opens
  useEffect(() => {
    fetchFlights(EMPTY);
  }, []);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    if (type === "checkbox") setFilters({ ...filters, [name]: checked });
    else if (name === "origin" || name === "destination") setFilters({ ...filters, [name]: value.toUpperCase() });
    else setFilters({ ...filters, [name]: value });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    fetchFlights(filters);
  };

  const handleClear = () => {
    setFilters(EMPTY);
    fetchFlights(EMPTY);
  };

  const inputClass =
    "w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-sky-500";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Find your flight</h1>
        <p className="text-slate-500 text-sm">Search by route, date and availability.</p>
      </div>

      <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">From</label>
            <input name="origin" list="airports" maxLength={3} placeholder="COK" value={filters.origin} onChange={handleChange} className={inputClass} />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">To</label>
            <input name="destination" list="airports" maxLength={3} placeholder="DEL" value={filters.destination} onChange={handleChange} className={inputClass} />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Date</label>
            <input type="date" name="date" value={filters.date} onChange={handleChange} className={inputClass} />
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700 lg:self-end lg:pb-2">
            <input type="checkbox" name="available" checked={filters.available} onChange={handleChange} className="h-4 w-4 accent-sky-600" />
            Only flights with seats
          </label>
        </div>
        <datalist id="airports">
          {AIRPORTS.map((code) => <option key={code} value={code} />)}
        </datalist>

        <div className="flex gap-3">
          <button type="submit" className="bg-sky-600 hover:bg-sky-700 text-white font-medium rounded-lg px-5 py-2 transition">
            Search flights
          </button>
          <button type="button" onClick={handleClear} className="border border-slate-300 rounded-lg px-4 py-2 text-slate-600 hover:bg-slate-50">
            Clear
          </button>
        </div>
      </form>

      {error && <div className="text-sm rounded-lg px-3 py-2 border bg-red-50 text-red-700 border-red-200">{error}</div>}

      {loading ? (
        <p className="text-slate-500">Loading flights...</p>
      ) : flights.length === 0 && !error ? (
        <div className="text-center bg-white border border-dashed border-slate-300 rounded-xl py-12 text-slate-500">
          No flights match your search. Try different airports or a different date.
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-slate-500">{flights.length} flight{flights.length === 1 ? "" : "s"} found</p>
          {flights.map((flight) => <FlightCard key={flight.id} flight={flight} />)}
        </div>
      )}
    </div>
  );
}