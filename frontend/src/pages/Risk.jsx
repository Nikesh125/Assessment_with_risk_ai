import { useEffect, useState } from "react";
import { api, getSession } from "../api.js";

const LOOK = {
  AT_RISK: ["tag-danger", "At risk"],
  ON_TRACK: ["tag-good", "On track"],
  NO_DATA: ["tag-neutral", "Not enough data"],
};
const ORDER = { AT_RISK: 0, NO_DATA: 1, ON_TRACK: 2 };
const fmt = (v, suffix = "") => (v === null || v === undefined ? "-" : `${Number(v).toFixed(1)}${suffix}`);
const Badge = ({ status }) => {
  const [cls, text] = LOOK[status] || LOOK.NO_DATA;
  return <span className={`tag ${cls}`}>{text}</span>;
};

export default function Risk() {
  const isAdmin = getSession()?.user.role === "ADMIN";
  const [subjects, setSubjects] = useState([]);
  const [subjectId, setSubjectId] = useState("");
  const [rows, setRows] = useState(null);
  const [onlyRisk, setOnlyRisk] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/subjects/").then(setSubjects).catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    let ignore = false;
    api.get(subjectId ? `/risk/subject/${subjectId}` : "/risk/overview")
      .then((data) => { if (!ignore) { setRows(data); setError(""); } })
      .catch((e) => { if (!ignore) setError(e.message); });
    return () => { ignore = true; };
  }, [subjectId]);

  const chooseSubject = (e) => { setRows(null); setSubjectId(e.target.value); };

  const count = (status) => (rows || []).filter((r) => r.status === status).length;
  const shown = (rows || [])
    .filter((r) => !onlyRisk || r.status === "AT_RISK")
    .sort((a, b) => ORDER[a.status] - ORDER[b.status] || (a.predicted_overall ?? 101) - (b.predicted_overall ?? 101));

  return (
    <div>
      <h1>Risk prediction</h1>
      {error && <div className="alert alert-danger">{error}</div>}

      <div className="row g-2 mb-3 align-items-center">
        <div className="col-md-4">
          <select className="form-select" value={subjectId} onChange={chooseSubject}>
            <option value="">{isAdmin ? "All subjects" : "All my subjects"}</option>
            {subjects.map((s) => <option key={s.id} value={s.id}>{s.sub_id} - {s.name}</option>)}
          </select>
        </div>
        <div className="col-md-4">
          <label className="form-check">
            <input className="form-check-input" type="checkbox" checked={onlyRisk} onChange={(e) => setOnlyRisk(e.target.checked)} />
            <span className="form-check-label">Show only at-risk students</span>
          </label>
        </div>
      </div>

      {rows === null ? (
        !error && <p className="text-muted">Predicting...please wait...</p>
      ) : (
        <>
          <div className="row g-3 mb-4">
            <div className="col-sm-4"><div className="stat"><div className="stat-label">At risk</div><div className="stat-value text-danger">{count("AT_RISK")}</div></div></div>
            <div className="col-sm-4"><div className="stat"><div className="stat-label">On track</div><div className="stat-value">{count("ON_TRACK")}</div></div></div>
            <div className="col-sm-4"><div className="stat"><div className="stat-label">Waiting for data</div><div className="stat-value">{count("NO_DATA")}</div></div></div>
          </div>

          {shown.length === 0 ? (
            <p className="text-muted">{onlyRisk ? "No students are at risk." : "No enrolled students found."}</p>
          ) : (
            <div className="table-responsive">
              <table className="table table-sm align-middle">
                <thead>
                  <tr><th>ID</th><th>Name</th>{!subjectId && <th>Subject</th>}<th>Attendance</th><th>Midterm</th><th>Final</th><th>Predicted</th><th>Status</th></tr>
                </thead>
                <tbody>
                  {shown.map((r) => (
                    <tr key={`${r.student_id}-${r.subject_id}`}>
                      <td>{r.s_id}</td><td>{r.full_name}</td>
                      {!subjectId && <td>{r.sub_id}</td>}
                      <td>{fmt(r.attendance_percentage, "%")}</td>
                      <td>{fmt(r.midterm_marks)}</td>
                      <td>{fmt(r.final_marks)}</td>
                      <td>{fmt(r.predicted_overall, "%")}</td>
                      <td title={r.message || ""}><Badge status={r.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="small text-muted">Attendance counts Present and Late as attended. A prediction needs attendance records plus midterm and final marks. Below 40% predicted is flagged at risk.</p>
        </>
      )}
    </div>
  );
}