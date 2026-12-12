import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Navbar() {
  const { user, logout, isAdmin } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  const linkClass = ({ isActive }) =>
    `px-3 py-1.5 rounded-lg text-sm font-medium transition ${
      isActive ? "bg-sky-100 text-sky-700" : "text-slate-600 hover:text-sky-700"
    }`;

  return (
    <header className="bg-white border-b border-slate-200">
      <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
        <Link to="/" className="font-bold text-sky-700 text-lg">✈ AirBooking</Link>
        <nav className="flex items-center gap-1">
          {!isAdmin && (
            <>
              <NavLink to="/" end className={linkClass}>Search</NavLink>
              <NavLink to="/my-trips" className={linkClass}>My Trips</NavLink>
            </>
          )}
          {isAdmin && <NavLink to="/admin" className={linkClass}>Dashboard</NavLink>}
          <span className="hidden sm:inline text-sm text-slate-500 ml-3">
            {user?.username}{isAdmin && " (admin)"}
          </span>
          <button
            onClick={handleLogout}
            className="ml-2 text-sm border border-slate-300 rounded-lg px-3 py-1.5 hover:bg-slate-50"
          >
            Log out
          </button>
        </nav>
      </div>
    </header>
  );
}