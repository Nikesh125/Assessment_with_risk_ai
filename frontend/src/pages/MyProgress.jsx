import { useEffect, useState } from "react";
import { api } from "../api.js";

const LOOK = {
  AT_RISK: ["tag-danger", "At risk"],
  ON_TRACK: ["tag-good", "On track"],
  NO_DATA: ["tag-neutral", "Not enough data"],
};
const fmt = (v, suffix = "") => (v === null || v === undefined ? "-" : `${Number(v).toFixed(1)}${suffix}`);
const Badge = ({ status }) => {
  const [cls, text] = LOOK[status] || LOOK.NO_DATA;
  return <span className={`tag ${cls}`}>{text}</span>;
};

export default function MyProgress({ user }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user.student_id) return;
    api.get(`/risk/student/${user.student_id}`).then(setData).catch((e) => setError(e.message));
  }, [user.student_id]);

  if (!user.student_id) return <div className="alert alert-warning">Your account is not linked to a student record. Contact the admin.</div>;
  if (error) return <div className="alert alert-danger">{error}</div>;
  if (!data) return <p className="text-muted">Loading...</p>;

  const { student, subjects } = data;
  const atRisk = subjects.filter((s) => s.status === "AT_RISK");
  const scored = subjects.filter((s) => s.predicted_overall !== null);
  const average = scored.length ? scored.reduce((sum, s) => sum + s.predicted_overall, 0) / scored.length : null;

  return (
    <div>
      <h1>My progress</h1>
      <p className="text-muted">
        {student.full_name} · {student.s_id}{student.semester ? ` · Semester ${student.semester}` : ""}
      </p>

      {atRisk.length > 0 && (
        <div className="alert alert-danger">
          You are at risk of failing in {atRisk.length} subject{atRisk.length > 1 ? "s" : ""}: {atRisk.map((s) => s.subject_name).join(", ")}. Please talk to your teacher about extra support.
        </div>
      )}

      <div className="row g-3 mb-4">
        <div className="col-sm-4"><div className="stat"><div className="stat-label">Subjects</div><div className="stat-value">{subjects.length}</div></div></div>
        <div className="col-sm-4"><div className="stat"><div className="stat-label">At risk</div><div className={`stat-value ${atRisk.length ? "text-danger" : ""}`}>{atRisk.length}</div></div></div>
        <div className="col-sm-4"><div className="stat"><div className="stat-label">Average predicted result</div><div className="stat-value">{fmt(average, "%")}</div></div></div>
      </div>

      {subjects.length === 0 ? (
        <p className="text-muted">You are not enrolled in any subjects yet.</p>
      ) : (
        <div className="table-responsive">
          <table className="table table-sm align-middle">
            <thead>
              <tr><th>Subject</th><th>Attendance</th><th>Midterm</th><th>Final</th><th>Predicted overall</th><th>Status</th></tr>
            </thead>
            <tbody>
              {subjects.map((s) => (
                <tr key={s.subject_id}>
                  <td>{s.sub_id} - {s.subject_name}</td>
                  <td>{fmt(s.attendance_percentage, "%")}</td>
                  <td>{fmt(s.midterm_marks)}</td>
                  <td>{fmt(s.final_marks)}</td>
                  <td>{fmt(s.predicted_overall, "%")}</td>
                  <td title={s.message || ""}><Badge status={s.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="small text-muted">
        The predicted result comes from your attendance, midterm and final marks. It is an estimate to help you get support early, not your official grade.
      </p>
    </div>
  );
}