import { useEffect, useRef, useState } from "react";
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
  { key: "present", label: "Present", from: "#4ade80", to: "#16a34a" },
  { key: "late", label: "Late", from: "#fde047", to: "#eab308" },
  { key: "absent", label: "Absent", from: "#fb7185", to: "#dc2626" },
];
const SIZE = 260;
const MID = SIZE / 2;
const RADIUS = 92;
const THICK = 30;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const GAP = 4;

function useTween(values) {
  const key = values.join(",");
  const [shown, setShown] = useState(values.map(() => 0));
  const current = useRef(values.map(() => 0));

  useEffect(() => {
    const goal = key.split(",").map(Number);
    const begin = current.current;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    const duration = reduce ? 0 : 900;
    let start = null;
    let frame;
    const tick = (now) => {
      if (start === null) start = now;
      const t = duration === 0 ? 1 : Math.min(Math.max((now - start) / duration, 0), 1);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = begin.map((from, i) => from + (goal[i] - from) * eased);
      current.current = next;
      setShown(next);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [key]);

  return shown;
}

function AttendancePie({ data }) {
  const [choice, setChoice] = useState("");
  const [hover, setHover] = useState(null);

  const counts = data ? data.subjects.find((s) => s.sub_id === choice) : null;
  const total = counts ? counts.total : 0;
  const fractions = SLICES.map((sl) => (total ? counts[sl.key] / total : 0));
  const shown = useTween(fractions);
  if (!data) return null;

  const gap = fractions.filter((f) => f > 0).length > 1 ? GAP : 0;
  const lengths = shown.map((value) => value * CIRCUMFERENCE);
  const arcs = SLICES.map((sl, i) => ({ ...sl, length: lengths[i], offset: lengths.slice(0, i).reduce((sum, v) => sum + v, 0) }));
  const attended = Math.round((shown[0] + shown[1]) * 100);
  const active = SLICES.find((sl) => sl.key === hover);

  const [big, small] = !choice
    ? ["Choose", "a subject"]
    : total === 0
      ? ["No classes", "recorded yet"]
      : active
        ? [String(counts[active.key]), `${active.label} ${counts[active.key] === 1 ? "day" : "days"}`]
        : [`${attended}%`, "attended"];

  return (
    <div className="stat mb-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <h2 className="h5 m-0">Attendance</h2>
        <select className="form-select form-select-sm w-auto" value={choice} onChange={(e) => { setChoice(e.target.value); setHover(null); }} aria-label="Subject for the attendance chart">
          <option value="">Choose Subject</option>
          {data.subjects.map((s) => <option key={s.sub_id} value={s.sub_id}>{s.sub_id} - {s.name}</option>)}
        </select>
      </div>

      <div className="d-flex flex-wrap align-items-center justify-content-center gap-4">
        <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" style={{ filter: "drop-shadow(0 8px 14px rgba(15, 23, 42, 0.18))" }}
          aria-label={counts ? `Attendance for ${counts.name}: ${SLICES.map((sl) => `${counts[sl.key]} ${sl.label.toLowerCase()}`).join(", ")} out of ${total} days` : "Attendance chart. Choose a subject."}>
          <defs>
            {SLICES.map((sl) => (
              <linearGradient key={sl.key} id={`slice-${sl.key}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor={sl.from} />
                <stop offset="100%" stopColor={sl.to} />
              </linearGradient>
            ))}
          </defs>

          <circle cx={MID} cy={MID} r={RADIUS} fill="none" stroke="#e5e7eb" strokeWidth={THICK} />
          {arcs.filter((a) => a.length > 0.5).map((a) => (
            <circle
              key={a.key} cx={MID} cy={MID} r={RADIUS} fill="none"
              stroke={`url(#slice-${a.key})`}
              strokeWidth={hover === a.key ? THICK + 10 : THICK}
              strokeDasharray={`${Math.max(a.length - gap, 0)} ${CIRCUMFERENCE}`}
              strokeDashoffset={-a.offset}
              transform={`rotate(-90 ${MID} ${MID})`}
              style={{ transition: "stroke-width 0.2s ease", cursor: "pointer" }}
              onMouseEnter={() => setHover(a.key)} onMouseLeave={() => setHover(null)}
            />
          ))}

          <circle cx={MID} cy={MID} r={RADIUS - THICK / 2 - 8} fill="#fff" style={{ filter: "drop-shadow(0 2px 6px rgba(15, 23, 42, 0.14))" }} />
          <text x={MID} y={MID - 2} textAnchor="middle" fontSize={choice && total && !active ? 40 : 26} fontWeight="700" fill={active ? `url(#slice-${active.key})` : choice ? "#1f2937" : "#9ca3af"}>{big}</text>
          <text x={MID} y={MID + 22} textAnchor="middle" fontSize="13" fill="#6b7280">{small}</text>
        </svg>

        <div style={{ minWidth: 230 }}>
          <div className="mb-3">
            <div className="stat-label">Working days</div>
            <div className="stat-value">{choice ? total : "-"}</div>
          </div>
          <div className="d-grid gap-2">
            {SLICES.map((sl) => (
              <div
                key={sl.key} className="d-flex align-items-center gap-3 px-3 py-2"
                style={{
                  borderRadius: 10, background: hover === sl.key ? "#f3f4f6" : "#fafafa", border: "1px solid #eef0f2",
                  boxShadow: hover === sl.key ? "0 4px 10px rgba(15, 23, 42, 0.10)" : "none",
                  transform: hover === sl.key ? "translateX(4px)" : "none", transition: "all 0.2s ease",
                }}
                onMouseEnter={() => setHover(sl.key)} onMouseLeave={() => setHover(null)}
              >
                <span style={{ width: 14, height: 14, borderRadius: "50%", background: `linear-gradient(135deg, ${sl.from}, ${sl.to})` }} />
                <span className="flex-grow-1">{sl.label}</span>
                <strong>{counts ? counts[sl.key] : "-"}</strong>
                <span className="text-muted small" style={{ width: 52, textAlign: "right" }}>{counts && total ? `${((counts[sl.key] * 100) / total).toFixed(1)}%` : "-"}</span>
              </div>
            ))}
          </div>
          {counts && total > 0 && <div className="small text-muted mt-2">Attended (present + late): {(((counts.present + counts.late) * 100) / total).toFixed(1)}% of {total} recorded days</div>}
        </div>
      </div>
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
    api.get("/dashboard/me").then(setAttendance).catch(() => {});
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
      <AttendancePie data={attendance} />
      {subjects.length === 0 ? (
        <p className="text-muted">You are not enrolled in any subjects yet.</p>
      ) : (
        <div className="table-responsive">
          <table className="table table-sm align-middle">
            <thead>
              <tr><th>Subject</th><th>Attendance</th><th>Midterm</th><th>Pre-board</th><th>Predicted overall</th><th>Status</th></tr>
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