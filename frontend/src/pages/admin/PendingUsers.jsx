import { useCallback, useEffect, useState } from "react";
import api from "../../api/axios";
import { formatDate } from "../../utils/format";

export default function PendingUsers() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get("/admin/users/pending/");
      setUsers(data);
      setError("");
    } catch {
      setError("Could not load pending users.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const act = async (user, action) => {
    if (action === "reject" && !window.confirm(`Reject ${user.username}?`)) return;
    setBusyId(user.id);
    setError("");
    setNotice("");
    try {
      const { data } = await api.post(`/admin/users/${user.id}/${action}/`);
      setNotice(action === "approve" ? `${data.message} A confirmation email was sent.` : data.message);
      setUsers((current) => current.filter((u) => u.id !== user.id));
    } catch (err) {
      setError(err.response?.data?.detail || "Action failed. Please try again.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      {notice && (
        <div className="text-sm rounded-lg px-3 py-2 border bg-green-50 text-green-700 border-green-200">{notice}</div>
      )}
      {error && (
        <div className="text-sm rounded-lg px-3 py-2 border bg-red-50 text-red-700 border-red-200">{error}</div>
      )}

      {loading ? (
        <p className="text-slate-500">Loading...</p>
      ) : users.length === 0 ? (
        <div className="text-center bg-white border border-dashed border-slate-300 rounded-xl py-12 text-slate-500">
          No users are waiting for approval.
        </div>
      ) : (
        <ul className="space-y-3">
          {users.map((user) => (
            <li
              key={user.id}
              className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div>
                <p className="font-semibold text-slate-800">{user.username}</p>
                <p className="text-sm text-slate-500">{user.email}</p>
                <p className="text-xs text-slate-400">Registered {formatDate(user.date_joined)}</p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => act(user, "approve")}
                  disabled={busyId === user.id}
                  className="bg-green-600 hover:bg-green-700 disabled:opacity-60 text-white text-sm font-medium rounded-lg px-4 py-2 transition"
                >
                  Approve
                </button>
                <button
                  onClick={() => act(user, "reject")}
                  disabled={busyId === user.id}
                  className="border border-red-200 text-red-600 hover:bg-red-50 disabled:opacity-60 text-sm font-medium rounded-lg px-4 py-2 transition"
                >
                  Reject
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}