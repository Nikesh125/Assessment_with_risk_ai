import { useEffect, useRef, useState } from "react";
import { api, getSession } from "../api.js";

const when = (s) => new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(s) ? s : s + "Z").toLocaleString();
const FACULTIES = ["BIT", "BCA", "BE", "BScCSIT"];
const EMPTY = { kind: "CLASS", title: "", body: "", due_date: "" };
const LOOK = { ASSIGNMENT: ["tag-warn", "Assignment"], WARNING: ["tag-danger", "Notice"], CLASS: ["tag-neutral", "Class"] };

export default function Messages() {
  const isAdmin = getSession()?.user.role === "ADMIN";
  const [subjects, setSubjects] = useState([]);
  const [roster, setRoster] = useState([]);
  const [sent, setSent] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [target, setTarget] = useState("SUBJECT");
  const [subjectId, setSubjectId] = useState("");
  const [studentId, setStudentId] = useState("");
  const [semester, setSemester] = useState("1");
  const [faculty, setFaculty] = useState("BIT");
  const [warning, setWarning] = useState(false);
  const latest = useRef("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadSent = () => api.get("/messages/sent").then(setSent).catch((e) => setError(e.message));

  useEffect(() => {
    api.get("/subjects/").then(setSubjects).catch((e) => setError(e.message));
    api.get("/messages/sent").then(setSent).catch((e) => setError(e.message));
  }, []);

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const chooseSubject = (e) => {
    const id = e.target.value;
    setSubjectId(id);
    setStudentId("");
    setRoster([]);
    latest.current = id;
    if (id) api.get(`/attendance/roster/${id}`).then((rows) => { if (latest.current === id) setRoster(rows); }).catch((err) => setError(err.message));
  };

  const send = async (e) => {
    e.preventDefault();
    setMessage("");
    setError("");
    const body = {
      kind: form.kind,
      title: form.title.trim(),
      body: form.body.trim(),
      due_date: form.kind === "ASSIGNMENT" && form.due_date ? form.due_date : null,
    };
    if (!body.title || !body.body) {
      setError("Title and message cannot be blank");
      return;
    }
    if (target === "SEMESTER") {
      body.semester = Number(semester);
      body.faculty = faculty;
    }
    else {
      body.subject_id = Number(subjectId);
      if (studentId) body.student_id = Number(studentId);
    }
    setBusy(true);
    try {
      const res = await api.post("/messages/", body);
      setMessage(`Sent to ${res.sent} student${res.sent === 1 ? "" : "s"}.`);
      setForm(EMPTY);
      await loadSent();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const warn = async () => {
    if (!window.confirm("Send the board exam notice to every student predicted to fail?")) return;
    if (warning) return;
    setMessage("");
    setError("");
    setWarning(true);
    try {
      const res = await api.post("/messages/warn-at-risk", {});
      setMessage(`Notice sent to ${res.warned} student${res.warned === 1 ? "" : "s"}. ${res.already_warned} already had one.`);
      await loadSent();
    } catch (err) {
      setError(err.message);
    } finally {
      setWarning(false);
    }
  };

  return (
    <div>
      <h1>Messages</h1>
      {error && <div className="alert alert-danger">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      {isAdmin && (
        <div className="mb-4">
          <button className="btn btn-outline-danger" type="button" onClick={warn} disabled={warning}>{warning ? "Sending..." : "Warn at-risk students"}</button>
        </div>
      )}

      <form onSubmit={send} className="d-grid gap-2 mb-4" style={{ maxWidth: 640 }}>
        <div className="row g-2">
          <div className="col-sm-5">
            <select className="form-select" name="kind" value={form.kind} onChange={change} aria-label="Type">
              <option value="CLASS">Class announcement</option>
              <option value="ASSIGNMENT">Assignment</option>
            </select>
          </div>
          {isAdmin && (
            <div className="col-sm-7">
              <select className="form-select" value={target} onChange={(e) => setTarget(e.target.value)} aria-label="Send to">
                <option value="SUBJECT">One subject's students</option>
                <option value="SEMESTER">A whole semester</option>
              </select>
            </div>
          )}
        </div>

        {target === "SEMESTER" ? (
          <div className="row g-2">
            <div className="col-sm-6">
              <select className="form-select" value={faculty} onChange={(e) => setFaculty(e.target.value)} aria-label="Faculty">
                {FACULTIES.map((f) => <option key={f} value={f}>{f}</option>)}
              </select>
            </div>
            <div className="col-sm-6">
              <select className="form-select" value={semester} onChange={(e) => setSemester(e.target.value)} aria-label="Semester">
                {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => <option key={n} value={n}>Semester {n}</option>)}
              </select>
            </div>
          </div>
        ) : (
          <div className="row g-2">
            <div className="col-sm-6">
              <select className="form-select" value={subjectId} onChange={chooseSubject} required aria-label="Subject">
                <option value="">Choose a subject</option>
                {subjects.map((s) => <option key={s.id} value={s.id}>{s.sub_id} - {s.name}</option>)}
              </select>
            </div>
            <div className="col-sm-6">
              <select className="form-select" value={studentId} onChange={(e) => setStudentId(e.target.value)} disabled={!subjectId} aria-label="Student">
                <option value="">Everyone in the class</option>
                {roster.map((s) => <option key={s.id} value={s.id}>{s.s_id} - {s.full_name}</option>)}
              </select>
            </div>
          </div>
        )}

        <input className="form-control" name="title" placeholder="Title" maxLength={255} value={form.title} onChange={change} required />
        <textarea className="form-control" name="body" rows={4} placeholder="Message" maxLength={2000} value={form.body} onChange={change} required />
        {form.kind === "ASSIGNMENT" && (
          <label className="small text-muted">Due date (optional)
            <input className="form-control" type="date" name="due_date" value={form.due_date} onChange={change} />
          </label>
        )}
        <div><button className="btn btn-primary" type="submit" disabled={busy}>{busy ? "Sending..." : "Send message"}</button></div>
      </form>

      <h2 className="h5">Sent messages</h2>
      {sent.length === 0 ? (
        <p className="text-muted">You have not sent any messages yet.</p>
      ) : (
        <div className="table-responsive">
          <table className="table table-sm align-middle">
            <thead><tr><th>Type</th><th>Title</th><th>To</th><th>Students</th><th>Due</th><th>Sent</th></tr></thead>
            <tbody>
              {sent.map((m, i) => {
                const [cls, label] = LOOK[m.kind] || LOOK.CLASS;
                return (
                  <tr key={i}>
                    <td><span className={`tag ${cls}`}>{label}</span></td>
                    <td>{m.title}</td>
                    <td>{m.sub_id ?? `Semester ${m.semester}`}</td>
                    <td>{m.recipients}</td>
                    <td>{m.due_date ?? "-"}</td>
                    <td>{when(m.created_at)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}