import { useEffect, useState } from "react";
import { api } from "../api.js";
import { confirmDialog } from "../confirmDialog.js";

const EMPTY = { t_id: "", full_name: "", email: "", phone: "", address: "", status: "ACTIVE" };
const STATUSES = ["ACTIVE", "ON_LEAVE", "SUSPENDED", "RESIGNED", "RETIRED"];
const tagFor = (status) => (status === "ACTIVE" ? "tag-good" : status === "RETIRED" ? "tag-neutral" : "tag-warn");

export default function Teachers() {
  const [teachers, setTeachers] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState("");

  const load = () => api.get("/teachers/").then(setTeachers).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const reset = () => {
    setForm(EMPTY);
    setEditingId(null);
  };

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      if (editingId) await api.put(`/teachers/${editingId}`, form);
      else await api.post("/teachers/", form);
      reset();
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const startEdit = (t) => {
    setError("");
    setEditingId(t.id);
    setForm({ t_id: t.t_id, full_name: t.full_name, email: t.email, phone: t.phone, address: t.address, status: t.status });
  };

  const remove = async (teacher) => {
    if (!(await confirmDialog(`Delete ${teacher.full_name}?`))) return;
    setError("");
    try {
      await api.del(`/teachers/${teacher.id}`);
      if (editingId === teacher.id) reset();
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div>
      <h1>Teachers</h1>
      {error && <div className="alert alert-danger">{error}</div>}

      <form onSubmit={submit} className="row g-2 mb-4">
        <div className="col-md-2"><input className="form-control" name="t_id" placeholder="Teacher ID" maxLength={10} value={form.t_id} onChange={change} required /></div>
        <div className="col-md-3"><input className="form-control" name="full_name" placeholder="Full name" maxLength={255} value={form.full_name} onChange={change} required /></div>
        <div className="col-md-3"><input className="form-control" type="email" name="email" placeholder="Email" maxLength={255} value={form.email} onChange={change} required /></div>
        <div className="col-md-2"><input className="form-control" name="phone" placeholder="Phone" maxLength={15} value={form.phone} onChange={change} required /></div>
        <div className="col-md-2"><input className="form-control" name="address" placeholder="Address" maxLength={255} value={form.address} onChange={change} required /></div>
        <div className="col-md-2">
          <select className="form-select" name="status" value={form.status} onChange={change}>
            {STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
        <div className="col-md-4">
          <button className="btn btn-primary me-2" type="submit">{editingId ? "Save changes" : "Add teacher"}</button>
          {editingId && <button className="btn btn-outline-secondary" type="button" onClick={reset}>Cancel</button>}
        </div>
      </form>

      <table className="table table-sm align-middle">
        <thead><tr><th>ID</th><th>Name</th><th>Email</th><th>Phone</th><th>Status</th><th></th></tr></thead>
        <tbody>
          {teachers.map((t) => (
            <tr key={t.id}>
              <td>{t.t_id}</td><td>{t.full_name}</td><td>{t.email}</td><td>{t.phone}</td>
              <td><span className={`tag ${tagFor(t.status)}`}>{t.status}</span></td>
              <td className="text-end">
                {t.status === "PENDING" ? (
                  <span className="small text-muted me-2">Approve in Approvals</span>
                ) : (
                  <button className="btn btn-sm btn-outline-secondary me-1" onClick={() => startEdit(t)}>Edit</button>
                )}
                {t.status !== "PENDING" && <button className="btn btn-sm btn-outline-danger" onClick={() => remove(t)}>Delete</button>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}