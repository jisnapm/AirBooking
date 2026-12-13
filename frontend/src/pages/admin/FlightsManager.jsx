import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../api/axios";
import StatusBadge from "../../components/StatusBadge";
import { formatDate, formatPrice, formatTime } from "../../utils/format";

const STATUS_OPTIONS = [
    { value: "on_time", label: "On time" },
    { value: "delayed", label: "Delayed" },
    { value: "cancelled", label: "Cancelled" },
];

const EMPTY_FORM = {
    flight_no: "", airline: "", origin: "", destination: "",
    departure_time: "", arrival_time: "", price: "", total_seats: "", available_seats: "",
};

// ISO string from the API -> value for <input type="datetime-local">
function toInputValue(iso) {
    const d = new Date(iso);
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function validate(form, isEdit) {
    const errors = {};
    if (!form.flight_no.trim()) errors.flight_no = "Required.";
    if (!form.airline.trim()) errors.airline = "Required.";
    if (!/^[A-Z]{3}$/.test(form.origin)) errors.origin = "Use a 3-letter airport code.";
    if (!/^[A-Z]{3}$/.test(form.destination)) errors.destination = "Use a 3-letter airport code.";
    else if (form.destination === form.origin) errors.destination = "Must differ from the origin.";
    if (!form.departure_time) errors.departure_time = "Required.";
    else if (!isEdit && new Date(form.departure_time) <= new Date()) {
        errors.departure_time = "Departure cannot be in the past.";
    }
    if (!form.arrival_time) errors.arrival_time = "Required.";
    else if (form.departure_time && form.arrival_time <= form.departure_time) {
        errors.arrival_time = "Must be after departure.";
    }
    if (!(Number(form.price) > 0)) errors.price = "Enter a price above 0.";
    const total = Number(form.total_seats);
    if (!Number.isInteger(total) || total < 1) errors.total_seats = "Enter a whole number, 1 or more.";
    if (isEdit) {
        const avail = Number(form.available_seats);
        if (!Number.isInteger(avail) || avail < 0) errors.available_seats = "Enter a whole number, 0 or more.";
        else if (avail > total) errors.available_seats = "Cannot exceed total seats.";
    }
    return errors;
}

function Field({ label, name, type = "text", form, errors, onChange, hint, ...rest }) {
    return (
        <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">{label}</label>
            <input
                type={type}
                name={name}
                value={form[name]}
                onChange={onChange}
                className={`w-full border rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-sky-500 ${errors[name] ? "border-red-400" : "border-slate-300"
                    }`}
                {...rest}
            />
            {hint && !errors[name] && <p className="text-xs text-slate-400 mt-1">{hint}</p>}
            {errors[name] && <p className="text-xs text-red-600 mt-1">{errors[name]}</p>}
        </div>
    );
}

function FlightForm({ flight, onSaved, onCancel }) {
    const isEdit = Boolean(flight);
    const [form, setForm] = useState(
        isEdit
            ? {
                flight_no: flight.flight_no,
                airline: flight.airline,
                origin: flight.origin,
                destination: flight.destination,
                departure_time: toInputValue(flight.departure_time),
                arrival_time: toInputValue(flight.arrival_time),
                price: flight.price,
                total_seats: String(flight.total_seats),
                available_seats: String(flight.available_seats),
            }
            : EMPTY_FORM
    );
    const [errors, setErrors] = useState({});
    const [formError, setFormError] = useState("");
    const [saving, setSaving] = useState(false);

    const handleChange = (e) => {
        const { name, value } = e.target;
        const upper = ["flight_no", "origin", "destination"].includes(name);
        setForm({ ...form, [name]: upper ? value.toUpperCase() : value });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setFormError("");
        const clientErrors = validate(form, isEdit);
        setErrors(clientErrors);
        if (Object.keys(clientErrors).length > 0) return;

        const payload = {
            flight_no: form.flight_no.trim(),
            airline: form.airline.trim(),
            origin: form.origin,
            destination: form.destination,
            departure_time: form.departure_time,
            arrival_time: form.arrival_time,
            price: form.price,
            total_seats: Number(form.total_seats),
        };
        if (isEdit) payload.available_seats = Number(form.available_seats);

        setSaving(true);
        try {
            const { data } = isEdit
                ? await api.put(`/admin/flights/${flight.id}/`, payload)
                : await api.post("/admin/flights/", payload);
            onSaved(data, isEdit);
        } catch (err) {
            const data = err.response?.data;
            if (data && typeof data === "object") {
                const fieldErrors = {};
                const general = [];
                Object.entries(data).forEach(([key, value]) => {
                    const message = Array.isArray(value) ? value.join(" ") : String(value);
                    if (key in EMPTY_FORM) fieldErrors[key] = message;
                    else general.push(message);
                });
                setErrors(fieldErrors);
                setFormError(general.join(" "));
            } else {
                setFormError("Could not save the flight. Please try again.");
            }
        } finally {
            setSaving(false);
        }
    };

    const shared = { form, errors, onChange: handleChange };

    return (
        <form onSubmit={handleSubmit} noValidate className="bg-white rounded-xl border border-sky-200 shadow-sm p-5 space-y-4">
            <h2 className="font-semibold text-slate-800">{isEdit ? `Edit ${flight.flight_no}` : "Add a flight"}</h2>

            {formError && (
                <div className="text-sm rounded-lg px-3 py-2 border bg-red-50 text-red-700 border-red-200">{formError}</div>
            )}

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <Field label="Flight number" name="flight_no" maxLength={10} placeholder="AI101" {...shared} />
                <Field label="Airline" name="airline" placeholder="Air India" {...shared} />
                <Field label="Price per seat (₹)" name="price" type="number" min="0" step="0.01" {...shared} />
                <Field label="From" name="origin" maxLength={3} placeholder="COK" {...shared} />
                <Field label="To" name="destination" maxLength={3} placeholder="DEL" {...shared} />
                <Field label="Total seats" name="total_seats" type="number" min="1" {...shared} />
                <Field label="Departure" name="departure_time" type="datetime-local" {...shared} />
                <Field label="Arrival" name="arrival_time" type="datetime-local" {...shared} />
                {isEdit && (
                    <Field
                        label="Seats available"
                        name="available_seats"
                        type="number"
                        min="0"
                        hint="Lower this too if you reduce the total."
                        {...shared}
                    />
                )}
            </div>

            <div className="flex gap-3">
                <button
                    type="submit"
                    disabled={saving}
                    className="bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white font-medium rounded-lg px-5 py-2 transition"
                >
                    {saving ? "Saving..." : isEdit ? "Save changes" : "Add flight"}
                </button>
                <button type="button" onClick={onCancel} className="border border-slate-300 rounded-lg px-4 py-2 text-slate-600 hover:bg-slate-50">
                    Cancel
                </button>
            </div>
        </form>
    );
}

export default function FlightsManager() {
    const [flights, setFlights] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");
    const [formTarget, setFormTarget] = useState(null); // null = hidden, "new" = create, flight object = edit
    const [busyId, setBusyId] = useState(null);

    const load = useCallback(async () => {
        try {
            const { data } = await api.get("/admin/flights/");
            setFlights(data);
            setError("");
        } catch {
            setError("Could not load flights.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    const handleSaved = (saved, wasEdit) => {
        setNotice(wasEdit ? `${saved.flight_no} updated.` : `${saved.flight_no} added.`);
        setError("");
        setFormTarget(null);
        load();
    };

    const startEdit = (flight) => {
        setFormTarget(flight);
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    const changeStatus = async (flight, status) => {
        setBusyId(flight.id);
        setError("");
        setNotice("");
        try {
            const { data } = await api.put(`/admin/flights/${flight.id}/status/`, { status });
            setFlights((current) => current.map((f) => (f.id === data.id ? data : f)));
            setNotice(`${data.flight_no} is now ${status.replace("_", " ")}. Passengers see it within seconds.`);
        } catch {
            setError("Could not update the status.");
        } finally {
            setBusyId(null);
        }
    };

    const removeFlight = async (flight) => {
        if (!window.confirm(`Delete flight ${flight.flight_no}? This cannot be undone.`)) return;
        setBusyId(flight.id);
        setError("");
        setNotice("");
        try {
            await api.delete(`/admin/flights/${flight.id}/`);
            setFlights((current) => current.filter((f) => f.id !== flight.id));
            setNotice(`${flight.flight_no} deleted.`);
        } catch (err) {
            setError(err.response?.data?.error || "Could not delete the flight.");
        } finally {
            setBusyId(null);
        }
    };

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between">
                <p className="text-sm text-slate-500">{flights.length} flights</p>
                {!formTarget && (
                    <button
                        onClick={() => setFormTarget("new")}
                        className="bg-sky-600 hover:bg-sky-700 text-white text-sm font-medium rounded-lg px-4 py-2 transition"
                    >
                        + Add flight
                    </button>
                )}
            </div>

            {notice && (
                <div className="text-sm rounded-lg px-3 py-2 border bg-green-50 text-green-700 border-green-200">{notice}</div>
            )}
            {error && (
                <div className="text-sm rounded-lg px-3 py-2 border bg-red-50 text-red-700 border-red-200">{error}</div>
            )}

            {formTarget && (
                <FlightForm
                    key={formTarget === "new" ? "new" : formTarget.id}
                    flight={formTarget === "new" ? null : formTarget}
                    onSaved={handleSaved}
                    onCancel={() => setFormTarget(null)}
                />
            )}

            {loading ? (
                <p className="text-slate-500">Loading flights...</p>
            ) : flights.length === 0 ? (
                <div className="text-center bg-white border border-dashed border-slate-300 rounded-xl py-12 text-slate-500">
                    No flights yet. Add the first one.
                </div>
            ) : (
                <ul className="space-y-3">
                    {flights.map((flight) => {
                        const departed = new Date(flight.departure_time) <= new Date();
                        return (
                            <li
                                key={flight.id}
                                className={`bg-white rounded-xl border border-slate-200 shadow-sm p-4 flex flex-col lg:flex-row lg:items-center gap-4 ${departed ? "opacity-70" : ""
                                    }`}
                            >
                                <div className="lg:w-44">
                                    <p className="font-semibold text-slate-800">{flight.flight_no}</p>
                                    <p className="text-sm text-slate-500">{flight.airline}</p>
                                    {departed && <span className="text-xs text-slate-400">Departed</span>}
                                </div>

                                <div className="flex-1 text-sm text-slate-600">
                                    <p className="font-medium text-slate-800">
                                        {flight.origin} → {flight.destination}
                                    </p>
                                    <p>
                                        {formatDate(flight.departure_time)}, {formatTime(flight.departure_time)} – {formatTime(flight.arrival_time)}
                                    </p>
                                </div>

                                <div className="text-sm lg:w-40">
                                    <p className="font-semibold text-sky-700">{formatPrice(flight.price)}</p>
                                    <p className="text-slate-500">{flight.available_seats} / {flight.total_seats} seats left</p>
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                    <StatusBadge status={flight.status} />
                                    <select
                                        value={flight.status}
                                        onChange={(e) => changeStatus(flight, e.target.value)}
                                        disabled={busyId === flight.id}
                                        className="border border-slate-300 rounded-lg px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                                    >
                                        {STATUS_OPTIONS.map((o) => (
                                            <option key={o.value} value={o.value}>{o.label}</option>
                                        ))}
                                    </select>
                                    <Link
                                        to={`/flights/${flight.id}`}
                                        className="text-sm border border-slate-300 hover:bg-slate-50 rounded-lg px-3 py-1"
                                    >
                                        Track
                                    </Link>
                                    <button
                                        onClick={() => startEdit(flight)}
                                        className="text-sm border border-slate-300 hover:bg-slate-50 rounded-lg px-3 py-1"
                                    >
                                        Edit
                                    </button>
                                    <button
                                        onClick={() => removeFlight(flight)}
                                        disabled={busyId === flight.id}
                                        className="text-sm border border-red-200 text-red-600 hover:bg-red-50 disabled:opacity-60 rounded-lg px-3 py-1"
                                    >
                                        Delete
                                    </button>
                                </div>
                            </li>
                        );
                    })}
                </ul>
            )}
        </div>
    );
}