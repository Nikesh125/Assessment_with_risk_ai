import { BrowserRouter, Routes, Route, NavLink, Navigate } from "react-router-dom";
import Students from "./pages/Students.jsx";
import Subjects from "./pages/Subjects.jsx";
import Attendance from "./pages/Attendance.jsx";
import Enrollments from "./pages/Enrollments.jsx";
import Teachers from "./pages/Teachers.jsx";
import Grades from "./pages/Grades.jsx";

export default function App() {
  return (
    <BrowserRouter>
      <div className="layout">
        <nav className="sidebar">
          <div className="brand">Student Risk</div>
          <NavLink to="/students">Students</NavLink>
          <NavLink to="/teachers">Teachers</NavLink>
          <NavLink to="/subjects">Subjects</NavLink>
          <NavLink to="/enrollments">Enrollments</NavLink>
          <NavLink to="/attendance">Attendance</NavLink>
          <NavLink to="/grades">Grades</NavLink>
        </nav>
        <main className="content">
          <Routes>
            <Route path="/" element={<Navigate to="/students" replace />} />
            <Route path="/students" element={<Students />} />
            <Route path="/teachers" element={<Teachers />} />
            <Route path="/subjects" element={<Subjects />} />
            <Route path="/enrollments" element={<Enrollments />} />
            <Route path="/attendance" element={<Attendance />} />
            <Route path="/grades" element={<Grades />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}
