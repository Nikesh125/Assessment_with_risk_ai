import { useEffect, useState } from "react";
import { api } from "../api.js";

const FACULTIES = ["BIT", "BCA", "BE", "BScCSIT"];
const EMPTY = { s_id: "", full_name: "", email: "", phone: "", address: "", faculty: "BIT", status: "ENROLLED" };
const STATUSES = ["ENROLLED", "DROPPED", "SUSPENDED", "GRADUATED"];
const tagFor = (status) => (status === "ENROLLED" ? "tag-good" : status === "GRADUATED" ? "tag-neutral" : "tag-warn");

export default function Students() {
  const [students, setStudents] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [confirmId, setConfirmId] = useState(null);
  const [error, setError] = useState("");

  const load = () => api.get("/students/").then(setStudents).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      if (editingId) await api.put(`/students/${editingId}`, form);
      else await api.post("/students/", form);
      setForm(EMPTY);
      setEditingId(null);
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const startEdit = (s) => {
    setError("");
    setEditingId(s.id);
    setForm({ s_id: s.s_id, full_name: s.full_name, email: s.email, phone: s.phone, address: s.address, faculty: s.faculty, status: s.status });
  };

  const askDelete = async (id) => {
    if (confirmId !== id) {
      setConfirmId(id);
      setTimeout(() => setConfirmId((cur) => (cur === id ? null : cur)), 5000);
      return;
    }
    setConfirmId(null);
    setError("");
    try {
      await api.del(`/students/${id}`);
      if (editingId === id) { setEditingId(null); setForm(EMPTY); }
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div>
      <h1>Students</h1>
      {error && <div className="alert alert-danger">{error}</div>}

      <form onSubmit={submit} className="row g-2 mb-4">
        <div className="col-md-2"><input className="form-control" name="s_id" placeholder="Student ID" maxLength={10} value={form.s_id} onChange={change} required /></div>
        <div className="col-md-3"><input className="form-control" name="full_name" placeholder="Full name" maxLength={255} value={form.full_name} onChange={change} required /></div>
        <div className="col-md-3"><input className="form-control" type="email" name="email" placeholder="Email" maxLength={255} value={form.email} onChange={change} required /></div>
        <div className="col-md-2"><input className="form-control" name="phone" placeholder="Phone" maxLength={15} value={form.phone} onChange={change} required /></div>
        <div className="col-md-2"><input className="form-control" name="address" placeholder="Address" maxLength={255} value={form.address} onChange={change} required /></div>
        <div className="col-md-2">
          <select className="form-select" name="status" value={form.status} onChange={change}>
            {STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
        <div className="col-md-6">
          {FACULTIES.map((f) => (
            <label key={f} className="me-3">
              <input type="radio" name="faculty" value={f} checked={form.faculty === f} onChange={change} /> {f}
            </label>
          ))}
        </div>
        <div className="col-md-4">
          <button className="btn btn-primary me-2" type="submit">{editingId ? "Save changes" : "Add student"}</button>
          {editingId && <button className="btn btn-outline-secondary" type="button" onClick={() => { setEditingId(null); setForm(EMPTY); }}>Cancel</button>}
        </div>
      </form>

      <table className="table table-sm align-middle">
        <thead><tr><th>ID</th><th>Name</th><th>Email</th><th>Phone</th><th>Faculty</th><th>Semester</th><th>Status</th><th></th></tr></thead>
        <tbody>
          {students.map((s) => (
            <tr key={s.id}>
              <td>{s.s_id}</td><td>{s.full_name}</td><td>{s.email}</td><td>{s.phone}</td>
              <td>{s.faculty}</td><td>{s.semester ?? "-"}</td>
              <td><span className={`tag ${tagFor(s.status)}`}>{s.status}</span></td>
              <td className="text-end">
                {s.status === "PENDING" ? (
                  <span className="small text-muted me-2">Approve in Approvals</span>
                ) : (
                  <button className="btn btn-sm btn-outline-secondary me-1" onClick={() => startEdit(s)}>Edit</button>
                )}
                {s.status !== "PENDING" && <button className={`btn btn-sm ${confirmId === s.id ? "btn-danger" : "btn-outline-danger"}`} onClick={() => askDelete(s.id)}>
                  {confirmId === s.id ? "Sure?" : "Delete"}
                </button>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}