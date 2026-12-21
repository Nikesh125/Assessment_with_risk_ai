import { useEffect, useState } from "react";
import { api } from "../api.js";

const OPTIONS = ["PRESENT", "ABSENT", "LATE"];
const localToday = () => new Date().toLocaleDateString("en-CA");

export default function Attendance() {
  const [subjects, setSubjects] = useState([]);
  const [subjectId, setSubjectId] = useState("");
  const [date, setDate] = useState(localToday());
  const [roster, setRoster] = useState([]);
  const [marks, setMarks] = useState({});
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get("/subjects/").then(setSubjects).catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    if (!subjectId) return undefined;
    let ignore = false;
    Promise.all([api.get(`/attendance/roster/${subjectId}`), api.get(`/attendance/subject/${subjectId}`)])
      .then(([students, records]) => {
        if (ignore) return;
        const saved = {};
        records.filter((r) => r.attendance_date === date).forEach((r) => { saved[r.student_id] = r.status; });
        const initial = {};
        students.forEach((s) => { initial[s.id] = saved[s.id] || "PRESENT"; });
        setRoster(students);
        setMarks(initial);
      })
      .catch((e) => { if (!ignore) setError(e.message); });
    return () => { ignore = true; };
  }, [subjectId, date]);

  const resetView = () => {
    setMessage("");
    setError("");
    setRoster([]);
    setMarks({});
  };
  const changeSubject = (value) => { resetView(); setSubjectId(value); };
  const changeDate = (value) => { resetView(); setDate(value); };

  const setAll = (status) => {
    const all = {};
    roster.forEach((s) => { all[s.id] = status; });
    setMarks(all);
  };

  const save = async () => {
    if (saving) return;
    setMessage("");
    setError("");
    setSaving(true);
    try {
      const body = {
        subject_id: Number(subjectId),
        attendance_date: date,
        marks: roster.map((s) => ({ student_id: s.id, status: marks[s.id] })),
      };
      const res = await api.post("/attendance/bulk", body);
      setMessage(`Saved ${res.saved} records`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const count = (status) => roster.filter((s) => marks[s.id] === status).length;

  return (
    <div>
      <h1>Attendance register</h1>
      {error && <div className="alert alert-danger">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      <div className="row g-2 mb-3">
        <div className="col-md-4">
          <select className="form-select" value={subjectId} onChange={(e) => changeSubject(e.target.value)}>
            <option value="">Choose a subject</option>
            {subjects.map((s) => <option key={s.id} value={s.id}>{s.sub_id} - {s.name}</option>)}
          </select>
        </div>
        <div className="col-md-3"><input className="form-control" type="date" value={date} max={localToday()} onChange={(e) => changeDate(e.target.value)} /></div>
      </div>

      {roster.length > 0 && (
        <>
          <div className="mb-2 d-flex align-items-center gap-3">
            <button className="btn btn-sm btn-outline-secondary" onClick={() => setAll("PRESENT")}>Mark all present</button>
            <span>Present {count("PRESENT")} · Absent {count("ABSENT")} · Late {count("LATE")}</span>
          </div>
          <table className="table table-sm align-middle">
            <thead><tr><th>ID</th><th>Name</th>{OPTIONS.map((o) => <th key={o}>{o}</th>)}</tr></thead>
            <tbody>
              {roster.map((s) => (
                <tr key={s.id}>
                  <td>{s.s_id}</td><td>{s.full_name}</td>
                  {OPTIONS.map((o) => (
                    <td key={o}><input type="radio" name={`status-${s.id}`} checked={marks[s.id] === o} onChange={() => setMarks({ ...marks, [s.id]: o })} /></td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <button className="btn btn-primary" onClick={save} disabled={saving}>{saving ? "Saving..." : "Save attendance"}</button>
        </>
      )}
      {subjectId && roster.length === 0 && !error && <p className="text-muted">No enrolled students in this subject.</p>}
    </div>
  );
}
