import { useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/axios";

const EMPTY = { username: "", email: "", password: "", password2: "" };

function validate(form) {
  const errors = {};
  if (!form.username.trim()) errors.username = "Username is required.";
  if (!form.email.trim()) errors.email = "Email is required.";
  else if (!/^\S+@\S+\.\S+$/.test(form.email)) errors.email = "Enter a valid email address.";
  if (form.password.length < 8) errors.password = "Password must be at least 8 characters.";
  if (form.password2 !== form.password) errors.password2 = "Passwords do not match.";
  return errors;
}

function Field({ label, name, type = "text", form, errors, onChange, autoComplete }) {
  return (
    <div>
      <label className="block text-sm font-medium text-slate-700 mb-1">{label}</label>
      <input
        type={type}
        name={name}
        value={form[name]}
        onChange={onChange}
        autoComplete={autoComplete}
        className={`w-full border rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-sky-500 ${
          errors[name] ? "border-red-400" : "border-slate-300"
        }`}
      />
      {errors[name] && <p className="text-xs text-red-600 mt-1">{errors[name]}</p>}
    </div>
  );
}

export default function Register() {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");
    const clientErrors = validate(form);
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length > 0) return;

    setLoading(true);
    try {
      await api.post("/auth/register/", form);
      setSuccess(true);
    } catch (err) {
      const data = err.response?.data;
      if (data && typeof data === "object") {
        const fieldErrors = {};
        const general = [];
        Object.entries(data).forEach(([key, value]) => {
          const message = Array.isArray(value) ? value.join(" ") : String(value);
          if (key in EMPTY) fieldErrors[key] = message;
          else general.push(message); // e.g. weak-password messages arrive as non_field_errors
        });
        setErrors(fieldErrors);
        setFormError(general.join(" "));
      } else {
        setFormError("Could not reach the server. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 px-4">
        <div className="w-full max-w-sm bg-white rounded-2xl shadow-lg p-8 text-center space-y-4">
          <div className="text-4xl">✅</div>
          <h1 className="text-xl font-bold text-slate-800">Registration successful</h1>
          <p className="text-sm text-slate-600">
            An admin needs to approve your account before you can sign in. You will get an
            email when it is approved.
          </p>
          <Link
            to="/login"
            className="inline-block bg-sky-600 hover:bg-sky-700 text-white font-medium rounded-lg px-5 py-2 transition"
          >
            Back to sign in
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 px-4 py-8">
      <form onSubmit={handleSubmit} noValidate className="w-full max-w-sm bg-white rounded-2xl shadow-lg p-8 space-y-4">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-sky-700">✈ Create account</h1>
          <p className="text-slate-500 text-sm mt-1">Join AirBooking to search and book flights</p>
        </div>

        {formError && (
          <div className="text-sm rounded-lg px-3 py-2 border bg-red-50 text-red-700 border-red-200">
            {formError}
          </div>
        )}

        <Field label="Username" name="username" form={form} errors={errors} onChange={handleChange} autoComplete="username" />
        <Field label="Email" name="email" type="email" form={form} errors={errors} onChange={handleChange} autoComplete="email" />
        <Field label="Password" name="password" type="password" form={form} errors={errors} onChange={handleChange} autoComplete="new-password" />
        <Field label="Confirm password" name="password2" type="password" form={form} errors={errors} onChange={handleChange} autoComplete="new-password" />

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white font-medium rounded-lg py-2 transition"
        >
          {loading ? "Creating account..." : "Register"}
        </button>

        <p className="text-center text-sm text-slate-500">
          Already have an account?{" "}
          <Link to="/login" className="text-sky-700 font-medium hover:underline">Sign in</Link>
        </p>
      </form>
    </div>
  );
}