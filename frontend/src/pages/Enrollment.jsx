import { useEffect, useState } from "react";
import { api } from "../api.js";

export default function Enrollments() {
  const [subjects, setSubjects] = useState([]);
  const [students, setStudents] = useState([]);
  const [enrollments, setEnrollments] = useState([]);
  const [subjectId, setSubjectId] = useState("");
  const [studentId, setStudentId] = useState("");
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

  const enrolledIds = enrollments.filter((e) => e.subject_id === Number(subjectId)).map((e) => e.student_id);
  const enrolled = students.filter((s) => enrolledIds.includes(s.id));
  const available = students.filter((s) => s.status === "ENROLLED" && !enrolledIds.includes(s.id));

  const add = async (e) => {
    e.preventDefault();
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
    if (!window.confirm(`Remove ${student.full_name} from this subject?`)) return;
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

      <div className="row g-2 mb-3">
        <div className="col-md-4">
          <select className="form-select" value={subjectId} onChange={(e) => { setSubjectId(e.target.value); setStudentId(""); setError(""); }}>
            <option value="">Choose a subject</option>
            {subjects.map((s) => <option key={s.id} value={s.id}>{s.sub_id} - {s.name}</option>)}
          </select>
        </div>
      </div>

      {subjectId && (
        <>
          <form onSubmit={add} className="row g-2 mb-4">
            <div className="col-md-4">
              <select className="form-select" value={studentId} onChange={(e) => setStudentId(e.target.value)} required>
                <option value="">Choose a student</option>
                {available.map((s) => <option key={s.id} value={s.id}>{s.s_id} - {s.full_name}</option>)}
              </select>
            </div>
            <div className="col-md-2"><button className="btn btn-primary" type="submit">Enroll student</button></div>
          </form>

          {enrolled.length === 0 ? (
            <p className="text-muted">No students in this subject yet.</p>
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