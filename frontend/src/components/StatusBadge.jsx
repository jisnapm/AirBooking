const STYLES = {
  on_time: "bg-green-100 text-green-700",
  delayed: "bg-amber-100 text-amber-700",
  cancelled: "bg-red-100 text-red-700",
};
const LABELS = { on_time: "On time", delayed: "Delayed", cancelled: "Cancelled" };

export default function StatusBadge({ status }) {
  return (
    <span className={`inline-block text-xs font-medium px-2 py-0.5 rounded-full ${STYLES[status] || "bg-slate-100 text-slate-600"}`}>
      {LABELS[status] || status}
    </span>
  );
}