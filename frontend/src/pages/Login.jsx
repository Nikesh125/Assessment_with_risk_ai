import { useState } from "react";
import { api, saveSession } from "../api.js";
import { useLocation, useNavigate } from "react-router-dom";

const EMPTY = {
  role: "STUDENT", record_id: "", full_name: "", faculty: "BIT",
  phone: "", address: "", email: "", password: "", confirm: "",
};

const FACULTIES = ["BIT", "BCA", "BE", "BScCSIT"];
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$/;
const PHONE_RE = /^(\+\d{7,14}|\d{7,15})$/;
const ID_RE = /^[A-Za-z0-9]{1,10}$/;

function validate(form, isRegister) {
  const errors = {};
  if (!EMAIL_RE.test(form.email.trim())) errors.email = "Enter a valid email, like name@example.com";
  if (!form.password) errors.password = "Enter your password";
  if (!isRegister) return errors;

  const who = form.role === "STUDENT" ? "Student" : "Teacher";
  if (!ID_RE.test(form.record_id.trim())) errors.record_id = `${who} ID can only have letters and numbers (max 10)`;
  if (!form.full_name.trim()) errors.full_name = "Enter your full name";
  if (!PHONE_RE.test(form.phone.trim())) errors.phone = "Enter digits only, 7 to 15 numbers (a leading + is fine)";
  if (!form.address.trim()) errors.address = "Enter your address";
  if (form.password.length < 8) errors.password = "Password must be at least 8 characters";
  if (form.confirm !== form.password) errors.confirm = "Passwords do not match";
  return errors;
}

function EyeIcon({ off }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" />
      <circle cx="12" cy="12" r="3" />
      {off && <path d="M3 3l18 18" />}
    </svg>
  );
}

function Field({ label, name, error, hint, children }) {
  return (
    <div>
      <label htmlFor={name} className="form-label mb-1">{label}</label>
      {children}
      {error ? <div className="invalid-feedback d-block">{error}</div> : hint && <div className="form-text">{hint}</div>}
    </div>
  );
}

export default function Login({ onLogin }) {
  const location = useLocation();
  const navigate = useNavigate();
  const isRegister = location.pathname === "/register";
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [message, setMessage] = useState(location.state?.message ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const change = (e) => {
    let { name, value } = e.target;
    if (name === "phone") value = value.replace(/[^\d+]/g, "");
    if (name === "record_id") value = value.replace(/[^A-Za-z0-9]/g, "");
    setForm({ ...form, [name]: value });
    if (errors[name]) setErrors({ ...errors, [name]: undefined });
  };

  const toggle = () => navigate(isRegister ? "/login" : "/register");

  const submit = async (e) => {
    e.preventDefault();
    setMessage("");
    setError("");
    const found = validate(form, isRegister);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setBusy(true);
    try {
      const email = form.email.trim().toLowerCase();
      if (isRegister) {
        const payload = {
          ...form, email,
          record_id: form.record_id.trim(), full_name: form.full_name.trim(),
          phone: form.phone.trim(), address: form.address.trim(),
        };
        delete payload.confirm;
        const res = await api.post("/auth/register", payload);
        navigate("/login", { state: { message: res.message } });
      } else {
        const session = await api.post("/auth/login", { email, password: form.password });
        saveSession(session);
        onLogin(session);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const input = (name, extra = {}) => ({
    id: name, name, value: form[name], onChange: change,
    className: `form-control${errors[name] ? " is-invalid" : ""}`, ...extra,
  });

  const isStudent = form.role === "STUDENT";

  return (
    <div className="container py-5" style={{ maxWidth: 460 }}>
      <h1 className="h4 mb-1">{isRegister ? "Create account" : "Log in"}</h1>
      <p className="text-muted small mb-3">
        {isRegister ? "Your account must be approved by the admin before you can log in." : ""}
      </p>
      {error && <div className="alert alert-danger">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      <form onSubmit={submit} noValidate className="d-grid gap-3">
        {isRegister && (
          <>
            <div>
              <div className="form-label mb-1">I am a</div>
              {["STUDENT", "TEACHER"].map((r) => (
                <label key={r} className="me-3">
                  <input type="radio" name="role" value={r} checked={form.role === r} onChange={change} /> {r === "STUDENT" ? "Student" : "Teacher"}
                </label>
              ))}
            </div>

            <Field label={isStudent ? "Student ID" : "Teacher ID"} name="record_id" error={errors.record_id}
              hint="">
              <input {...input("record_id", { maxLength: 10, placeholder: isStudent ? "e.g. S001" : "e.g. T001", autoComplete: "off" })} />
            </Field>

            <Field label="Full name" name="full_name" error={errors.full_name}>
              <input {...input("full_name", { maxLength: 255, placeholder: "e.g. Sandesh Shrestha", autoComplete: "name" })} />
            </Field>

            {isStudent && (
              <Field label="Faculty" name="faculty">
                <select {...input("faculty", { className: "form-select" })}>
                  {FACULTIES.map((f) => <option key={f} value={f}>{f}</option>)}
                </select>
              </Field>
            )}

            <div className="row g-3">
              <div className="col-sm-6">
                <Field label="Phone" name="phone" error={errors.phone}>
                  <input {...input("phone", { type: "tel", inputMode: "tel", maxLength: 15, placeholder: "e.g. 9800000000", autoComplete: "tel" })} />
                </Field>
              </div>
              <div className="col-sm-6">
                <Field label="Address" name="address" error={errors.address}>
                  <input {...input("address", { maxLength: 255, placeholder: "e.g. Kathmandu", autoComplete: "street-address" })} />
                </Field>
              </div>
            </div>
          </>
        )}

        <Field label="Email" name="email" error={errors.email}>
          <input {...input("email", { type: "email", placeholder: "name@example.com", autoComplete: "email" })} />
        </Field>

        <Field label="Password" name="password" error={errors.password} hint={isRegister ? "At least 8 characters" : undefined}>
          <div className="input-group has-validation">
            <input {...input("password", { type: showPassword ? "text" : "password", autoComplete: isRegister ? "new-password" : "current-password" })} />
            <button type="button" className="btn btn-outline-secondary" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Hide password" : "Show password"}>
              <EyeIcon off={showPassword} />
            </button>
          </div>
        </Field>

        {isRegister && (
          <Field label="Confirm password" name="confirm" error={errors.confirm}>
            <div className="input-group has-validation">
            <input {...input("confirm", { type: showConfirm ? "text" : "password", autoComplete: "new-password" })} />
            <button type="button" className="btn btn-outline-secondary" onClick={() => setShowConfirm(!showConfirm)} aria-label={showConfirm ? "Hide confirm password" : "Show confirm password"}>
              <EyeIcon off={showConfirm} />
            </button>
          </div>
          </Field>
        )}

        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy ? "Please wait..." : isRegister ? "Register" : "Log in"}
        </button>
      </form>

      <button className="btn btn-link px-0 mt-2" type="button" onClick={toggle}>
        {isRegister ? "Already have an account? Log in" : "New here? Create an account"}
      </button>
    </div>
  );
}