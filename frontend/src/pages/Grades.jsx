import { useEffect, useState } from "react";
import { api } from "../api.js";

const toInput = (value) => (value === null || value === undefined ? "" : String(value));
const toNumber = (value) => (value === "" ? null : Number(value));

export default function Grades() {
  const [subjects, setSubjects] = useState([]);
  const [subjectId, setSubjectId] = useState("");
  const [roster, setRoster] = useState([]);
  const [marks, setMarks] = useState({});
  const [graded, setGraded] = useState([]); // students who already have a grade record
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/subjects/").then(setSubjects).catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    if (!subjectId) return;
    let ignore = false; // skips a slow reply if the subject was changed meanwhile
    Promise.all([api.get(`/attendance/roster/${subjectId}`), api.get(`/grades/subject/${subjectId}`)])
      .then(([students, grades]) => {
        if (ignore) return;
        const initial = {};
        students.forEach((s) => {
          const g = grades.find((x) => x.student_id === s.id);
          initial[s.id] = { midterm: toInput(g?.midterm_marks), final: toInput(g?.final_marks) };
        });
        setRoster(students);
        setMarks(initial);
        setGraded(grades.map((g) => g.student_id));
        setLoaded(true);
      })
      .catch((e) => { if (!ignore) setError(e.message); });
    return () => { ignore = true; };
  }, [subjectId]);

  const chooseSubject = (e) => {
    setSubjectId(e.target.value);
    setRoster([]);
    setLoaded(false);
    setMessage("");
    setError("");
  };

  const change = (id, field, value) => {
    setMarks({ ...marks, [id]: { ...marks[id], [field]: value } });
    setMessage("");
  };

  const save = async (e) => {
    e.preventDefault();
    setMessage("");
    setError("");
    setSaving(true);
    const teacherId = subjects.find((s) => s.id === Number(subjectId))?.teacher_id;
    const done = [...graded];
    let count = 0;
    for (const s of roster) {
      const { midterm, final } = marks[s.id];
      const exists = done.includes(s.id);
      if (!exists && midterm === "" && final === "") continue;
      const body = {
        student_id: s.id,
        subject_id: Number(subjectId),
        midterm_marks: toNumber(midterm),
        final_marks: toNumber(final),
      };
      if (teacherId) body.graded_by = teacherId;
      try {
        if (exists) await api.put(`/grades/${s.id}/${subjectId}`, body);
        else {
          await api.post("/grades/", body);
          done.push(s.id);
        }
        count += 1;
      } catch (err) {
        setError(`${s.full_name}: ${err.message}`);
        break;
      }
    }
    setGraded(done);
    setMessage(`Saved ${count} grades`);
    setSaving(false);
  };

  const input = (s, field) => (
    <input
      className="form-control form-control-sm" type="number" min="0" max="100" step="0.01"
      aria-label={`${field} marks for ${s.full_name}`}
      value={marks[s.id][field]} onChange={(e) => change(s.id, field, e.target.value)}
    />
  );

  return (
    <div>
      <h1>Grades</h1>
      {error && <div className="alert alert-danger">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      <div className="row g-2 mb-3">
        <div className="col-md-4">
          <select className="form-select" value={subjectId} onChange={chooseSubject} disabled={saving}>
            <option value="">Choose a subject</option>
            {subjects.map((s) => <option key={s.id} value={s.id}>{s.sub_id} - {s.name}</option>)}
          </select>
        </div>
      </div>

      {roster.length > 0 && (
        <form onSubmit={save}>
          <table className="table table-sm align-middle">
            <thead><tr><th>ID</th><th>Name</th><th>Midterm (0-100)</th><th>Final (0-100)</th></tr></thead>
            <tbody>
              {roster.map((s) => (
                <tr key={s.id}>
                  <td>{s.s_id}</td><td>{s.full_name}</td>
                  <td>{input(s, "midterm")}</td><td>{input(s, "final")}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <button className="btn btn-primary" type="submit" disabled={saving}>{saving ? "Saving..." : "Save grades"}</button>
        </form>
      )}
      {subjectId && loaded && roster.length === 0 && <p className="text-muted">No enrolled students in this subject.</p>}
    </div>
  );
}