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
const SLICES = [
  { key: "present", label: "Present", color: "var(--good)" },
  { key: "late", label: "Late", color: "var(--warn)" },
  { key: "absent", label: "Absent", color: "var(--danger)" },
];

// Pie chart drawn with plain SVG, so no chart library is needed
function AttendancePie({ data }) {
  const [choice, setChoice] = useState("all");
  if (!data) return null;

  const counts = choice === "all" ? data.working_days : data.subjects.find((s) => s.sub_id === choice) ?? data.working_days;
  const total = counts.total;
  const R = 90;
  const point = (fraction) => [100 + R * Math.sin(2 * Math.PI * fraction), 100 - R * Math.cos(2 * Math.PI * fraction)];

  const present = SLICES.filter((sl) => counts[sl.key] > 0);
  const arcs = present.map((sl, i) => {
    const before = present.slice(0, i).reduce((sum, p) => sum + counts[p.key], 0);
    const [x1, y1] = point(before / total);
    const [x2, y2] = point((before + counts[sl.key]) / total);
    const large = counts[sl.key] / total > 0.5 ? 1 : 0;
    return { ...sl, d: `M100 100 L${x1} ${y1} A${R} ${R} 0 ${large} 1 ${x2} ${y2} Z` };
  });
  const rate = total ? ((counts.present + counts.late) * 100) / total : null;

  return (
    <div className="stat mb-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
        <h2 className="h5 m-0">Attendance</h2>
        <select className="form-select form-select-sm w-auto" value={choice} onChange={(e) => setChoice(e.target.value)} aria-label="Subject for the attendance chart">
          <option value="all">All subjects</option>
          {data.subjects.map((s) => <option key={s.sub_id} value={s.sub_id}>{s.sub_id} - {s.name}</option>)}
        </select>
      </div>

      {total === 0 ? (
        <p className="text-muted m-0">No attendance has been recorded yet.</p>
      ) : (
        <div className="d-flex flex-wrap align-items-center gap-4">
          <svg width="200" height="200" viewBox="0 0 200 200" role="img"
            aria-label={`Attendance: ${SLICES.map((sl) => `${counts[sl.key]} ${sl.label.toLowerCase()}`).join(", ")} out of ${total} days`}>
            {arcs.length === 1
              ? <circle cx="100" cy="100" r={R} style={{ fill: arcs[0].color }} />
              : arcs.map((a) => <path key={a.key} d={a.d} style={{ fill: a.color }} stroke="#fff" strokeWidth="1.5" />)}
          </svg>
          <div>
            <table className="table table-sm align-middle mb-2" style={{ minWidth: 220 }}>
              <tbody>
                {SLICES.map((sl) => (
                  <tr key={sl.key}>
                    <td><span style={{ display: "inline-block", width: 12, height: 12, borderRadius: 3, background: sl.color }} /> {sl.label}</td>
                    <td>{counts[sl.key]} {counts[sl.key] === 1 ? "day" : "days"}</td>
                    <td>{((counts[sl.key] * 100) / total).toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="small text-muted">Attended (present + late): {rate.toFixed(1)}% of {total} recorded days</div>
          </div>
        </div>
      )}
    </div>
  );
}
export default function MyProgress({ user }) {
  const [data, setData] = useState(null);
  const [attendance, setAttendance] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user.student_id) return;
    api.get(`/risk/student/${user.student_id}`).then(setData).catch((e) => setError(e.message));
  }, [user.student_id]);
  api.get("/dashboard/me").then(setAttendance).catch(() => {}); 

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
         <AttendancePie data={attendance} />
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