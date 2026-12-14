import { useState } from "react";
import { api, saveSession } from "../api.js";

const EMPTY = { role: "STUDENT", record_id: "", email: "", password: "", full_name: "", phone: "", address: "" };

export default function Login({ onLogin }) {
  const [isRegister, setIsRegister] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const toggle = () => {
    setIsRegister(!isRegister);
    setForm(EMPTY);
    setMessage("");
    setError("");
  };

  const submit = async (e) => {
    e.preventDefault();
    setMessage("");
    setError("");
    try {
      if (isRegister) {
        const res = await api.post("/auth/register", form);
        setIsRegister(false);
        setForm(EMPTY);
        setMessage(res.message);
      } else {
        const session = await api.post("/auth/login", { email: form.email, password: form.password });
        saveSession(session);
        onLogin(session);
      }
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="container py-5" style={{ maxWidth: 400 }}>
      <h1 className="h4 mb-3">{isRegister ? "Create account" : "Log in"}</h1>
      {error && <div className="alert alert-danger">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      <form onSubmit={submit} className="d-grid gap-2">
        {isRegister && (
          <>
            <div>
              {["STUDENT", "TEACHER"].map((r) => (
                <label key={r} className="me-3">
                  <input type="radio" name="role" value={r} checked={form.role === r} onChange={change} /> {r === "STUDENT" ? "Student" : "Teacher"}
                </label>
              ))}
            </div>
            <input className="form-control" name="record_id" placeholder={form.role === "STUDENT" ? "Student ID" : "Teacher ID"} maxLength={10} value={form.record_id} onChange={change} required />
            <input className="form-control" name="full_name" placeholder="Full name" maxLength={255} value={form.full_name} onChange={change} required />
            <input className="form-control" name="phone" placeholder="Phone" maxLength={15} value={form.phone} onChange={change} required />
            <input className="form-control" name="address" placeholder="Address" maxLength={255} value={form.address} onChange={change} required />
          </>
        )}
        <input className="form-control" type="email" name="email" placeholder="Email" value={form.email} onChange={change} required />
        <input className="form-control" type="password" name="password" placeholder="Password" minLength={isRegister ? 8 : undefined} value={form.password} onChange={change} required />
        <button className="btn btn-primary" type="submit">{isRegister ? "Register" : "Log in"}</button>
      </form>

      <button className="btn btn-link px-0 mt-2" type="button" onClick={toggle}>
        {isRegister ? "Already have an account? Log in" : "New here? Create an account"}
      </button>
    </div>
  );
}