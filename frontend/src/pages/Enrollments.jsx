import { useEffect, useState } from "react";
import { api } from "../api.js";
import { confirmDialog } from "../confirmDialog.js";

const FACULTIES = ["BIT", "BCA", "BE", "BScCSIT"];
const SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8];

export default function Enrollments() {
  const [subjects, setSubjects] = useState([]);
  const [students, setStudents] = useState([]);
  const [enrollments, setEnrollments] = useState([]);
  const [subjectId, setSubjectId] = useState("");
  const [studentId, setStudentId] = useState("");
  const [semStudent, setSemStudent] = useState("");
  const [semNumber, setSemNumber] = useState("1");
  const [promoteFaculty, setPromoteFaculty] = useState("BIT");
  const [promoteSemester, setPromoteSemester] = useState("8");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = () =>
    Promise.all([api.get("/subjects/"), api.get("/students/"), api.get("/enrollments/")])
      .then(([sub, stu, enr]) => {
        setSubjects(sub);
        setStudents(stu);
        setEnrollments(enr);
      })
      .catch((e) => setError(e.message));

  useEffect(() => { load(); }, []);

  const activeIds = enrollments
    .filter((e) => e.is_active && e.subject_id === Number(subjectId))
    .map((e) => e.student_id);
  const enrolled = students.filter((s) => activeIds.includes(s.id));
  const available = students.filter((s) => s.status === "ENROLLED" && !activeIds.includes(s.id));
  const enrollable = students.filter((s) => s.status === "ENROLLED");

  const enrollSemester = async (e) => {
    e.preventDefault();
    setMessage("");
    setError("");
    try {
      const res = await api.post(`/semesters/${semNumber}/students/${semStudent}`, {});
      setMessage(`Student enrolled in semester ${semNumber} with ${res.enrolled_subjects} subject${res.enrolled_subjects === 1 ? "" : "s"}.`);
      setSemStudent("");
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const promote = async (e) => {
    e.preventDefault();
    const graduating = promoteSemester === "8";
    const question = graduating
      ? `Graduate all ${promoteFaculty} students of Semester 8?`
      : `Move every ${promoteFaculty} student in semester ${promoteSemester} to the next semester?`;
    if (!(await confirmDialog(question, { confirmText: graduating ? "Graduate" : "Promote" }))) return;
    setMessage("");
    setError("");
    try {
      const res = await api.post(`/semesters/${promoteSemester}/promote?faculty=${promoteFaculty}`, {});
      setMessage(`${res.promoted} student${res.promoted === 1 ? "" : "s"} ${graduating ? "graduated" : "moved up"}.`);
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const add = async (e) => {
    e.preventDefault();
    setMessage("");
    setError("");
    try {
      await api.post("/enrollments/", { student_id: Number(studentId), subject_id: Number(subjectId) });
      setStudentId("");
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const remove = async (student) => {
    if (!(await confirmDialog(`Remove ${student.full_name} from this subject?`, { confirmText: "Remove" }))) return;
    setMessage("");
    setError("");
    try {
      await api.del(`/enrollments/${student.id}/${subjectId}`);
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div>
      <h1>Enrollments</h1>
      {error && <div className="alert alert-danger">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      <h2 className="h5">Enroll a student in a semester</h2>
      <form onSubmit={enrollSemester} className="row g-2 mb-4">
        <div className="col-md-5">
          <select className="form-select" value={semStudent} onChange={(e) => setSemStudent(e.target.value)} required aria-label="Student">
            <option value="">Choose a student</option>
            {enrollable.map((s) => (
              <option key={s.id} value={s.id}>{s.s_id} - {s.full_name} ({s.faculty}, {s.semester ? `semester ${s.semester}` : "no semester"})</option>
            ))}
          </select>
        </div>
        <div className="col-md-3">
          <select className="form-select" value={semNumber} onChange={(e) => setSemNumber(e.target.value)} aria-label="Semester">
            {SEMESTERS.map((n) => <option key={n} value={n}>Semester {n}</option>)}
          </select>
        </div>
        <div className="col-md-3"><button className="btn btn-primary" type="submit">Enroll in semester</button></div>
      </form>

      <h2 className="h5">Promote a semester</h2>
      <form onSubmit={promote} className="row g-2 mb-4 align-items-center">
        <div className="col-md-5">
          {FACULTIES.map((f) => (
            <label key={f} className="me-3">
              <input type="radio" name="promoteFaculty" value={f} checked={promoteFaculty === f} onChange={(e) => setPromoteFaculty(e.target.value)} /> {f}
            </label>
          ))}
        </div>
        <div className="col-md-3">
          <select className="form-select" value={promoteSemester} onChange={(e) => setPromoteSemester(e.target.value)} aria-label="Semester to promote">
            {SEMESTERS.map((n) => <option key={n} value={n}>Semester {n}</option>)}
          </select>
        </div>
        <div className="col-md-3"><button className="btn btn-outline-danger" type="submit">Promote</button></div>
      </form>

      <h2 className="h5">Add a student to one subject</h2>
      <div className="row g-2 mb-3">
        <div className="col-md-4">
          <select className="form-select" value={subjectId} onChange={(e) => { setSubjectId(e.target.value); setStudentId(""); setError(""); }} aria-label="Subject">
            <option value="">Choose a subject</option>
            {subjects.map((s) => <option key={s.id} value={s.id}>{s.sub_id} - {s.name}</option>)}
          </select>
        </div>
      </div>

      {subjectId && (
        <>
          <form onSubmit={add} className="row g-2 mb-4">
            <div className="col-md-4">
              <select className="form-select" value={studentId} onChange={(e) => setStudentId(e.target.value)} required aria-label="Student">
                <option value="">Choose a student</option>
                {available.map((s) => <option key={s.id} value={s.id}>{s.s_id} - {s.full_name}</option>)}
              </select>
            </div>
            <div className="col-md-2"><button className="btn btn-primary" type="submit">Enroll student</button></div>
          </form>

          {enrolled.length === 0 ? (
            <p className="text-muted">No students in this subject right now.</p>
          ) : (
            <table className="table table-sm align-middle">
              <thead><tr><th>ID</th><th>Name</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {enrolled.map((s) => (
                  <tr key={s.id}>
                    <td>{s.s_id}</td><td>{s.full_name}</td><td>{s.status}</td>
                    <td className="text-end"><button className="btn btn-sm btn-outline-danger" onClick={() => remove(s)}>Remove</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
    </div>
  );
}