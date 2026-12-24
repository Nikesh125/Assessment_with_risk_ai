import { useEffect, useState } from "react";
import { api } from "../api.js";
import { confirmDialog } from "../confirmDialog.js";

const FACULTIES = ["BIT", "BCA", "BE", "BScCSIT"];
const SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8];
const EMPTY = { sub_id: "", name: "", teacher_id: "", semester: "1", faculty: "BIT" };

export default function Subjects() {
  const [subjects, setSubjects] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState("");

  const load = () =>
    Promise.all([api.get("/subjects/"), api.get("/teachers/")])
      .then(([sub, tea]) => {
        setSubjects(sub);
        setTeachers(tea);
      })
      .catch((e) => setError(e.message));

  useEffect(() => { load(); }, []);

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const reset = () => {
    setForm(EMPTY);
    setEditingId(null);
  };

  const teacherName = (id) => teachers.find((t) => t.id === id)?.full_name ?? "-";

  const choices = teachers.filter((t) => t.status === "ACTIVE" || String(t.id) === form.teacher_id);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    const body = { ...form, teacher_id: form.teacher_id ? Number(form.teacher_id) : null, semester: Number(form.semester) };
    try {
      if (editingId) await api.put(`/subjects/${editingId}`, body);
      else await api.post("/subjects/", body);
      reset();
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const startEdit = (s) => {
    setError("");
    setEditingId(s.id);
    setForm({ sub_id: s.sub_id, name: s.name, teacher_id: s.teacher_id ? String(s.teacher_id) : "", semester: String(s.semester), faculty: s.faculty });
  };

  const remove = async (subject) => {
    if (!(await confirmDialog(`Delete ${subject.name}?`))) return;
    setError("");
    try {
      await api.del(`/subjects/${subject.id}`);
      if (editingId === subject.id) reset();
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div>
      <h1>Subjects</h1>
      {error && <div className="alert alert-danger">{error}</div>}

      <form onSubmit={submit} className="row g-2 mb-4">
        <div className="col-md-2"><input className="form-control" name="sub_id" placeholder="Subject code" maxLength={10} value={form.sub_id} onChange={change} required /></div>
        <div className="col-md-3"><input className="form-control" name="name" placeholder="Subject name" maxLength={255} value={form.name} onChange={change} required /></div>
        <div className="col-md-3">
          <select className="form-select" name="teacher_id" value={form.teacher_id} onChange={change}>
            <option value="">No teacher</option>
            {choices.map((t) => <option key={t.id} value={t.id}>{t.t_id} - {t.full_name}</option>)}
          </select>
        </div>
        <div className="col-md-2">
          <select className="form-select" name="semester" value={form.semester} onChange={change} aria-label="Semester">
            {SEMESTERS.map((n) => <option key={n} value={n}>Semester {n}</option>)}
          </select>
        </div>
        <div className="col-md-6">
          {FACULTIES.map((f) => (
            <label key={f} className="me-3">
              <input type="radio" name="faculty" value={f} checked={form.faculty === f} onChange={change} /> {f}
            </label>
          ))}
        </div>
        <div className="col-md-6">
          <button className="btn btn-primary me-2" type="submit">{editingId ? "Save changes" : "Add subject"}</button>
          {editingId && <button className="btn btn-outline-secondary" type="button" onClick={reset}>Cancel</button>}
        </div>
      </form>

      <table className="table table-sm align-middle">
        <thead><tr><th>Code</th><th>Name</th><th>Faculty</th><th>Semester</th><th>Teacher</th><th></th></tr></thead>
        <tbody>
          {subjects.map((s) => (
            <tr key={s.id}>
              <td>{s.sub_id}</td><td>{s.name}</td><td>{s.faculty}</td><td>{s.semester}</td><td>{teacherName(s.teacher_id)}</td>
              <td className="text-end">
                <button className="btn btn-sm btn-outline-secondary me-1" onClick={() => startEdit(s)}>Edit</button>
                <button className="btn btn-sm btn-outline-danger" onClick={() => remove(s)}>Delete</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}