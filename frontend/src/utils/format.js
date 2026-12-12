export const formatTime = (iso) =>
  new Date(iso).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false });

export const formatDate = (iso) =>
  new Date(iso).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" });

export const formatPrice = (value) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number(value));

export function formatDuration(departureIso, arrivalIso) {
  const minutes = Math.round((new Date(arrivalIso) - new Date(departureIso)) / 60000);
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}