import { useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, NavLink, Navigate } from "react-router-dom";
import { clearSession, getSession } from "./api.js";

import Login from "./pages/Login.jsx";
import Students from "./pages/Students.jsx";
import Teachers from "./pages/Teachers.jsx";
import Subjects from "./pages/Subjects.jsx";
import Enrollments from "./pages/Enrollments.jsx";
import Attendance from "./pages/Attendance.jsx";
import Grades from "./pages/Grades.jsx";
import Approvals from "./pages/Approvals.jsx";
import Risk from "./pages/Risk.jsx";
import MyProgress from "./pages/MyProgress.jsx";
import Inbox from "./pages/Inbox.jsx";
import Messages from "./pages/Message.jsx";

const PAGES = [
  { path: "/students", label: "Students", element: <Students />, roles: ["ADMIN"] },
  { path: "/teachers", label: "Teachers", element: <Teachers />, roles: ["ADMIN"] },
  { path: "/subjects", label: "Subjects", element: <Subjects />, roles: ["ADMIN"] },
  { path: "/enrollments", label: "Enrollments", element: <Enrollments />, roles: ["ADMIN"] },
  { path: "/attendance", label: "Attendance", element: <Attendance />, roles: ["ADMIN", "TEACHER"] },
  { path: "/grades", label: "Grades", element: <Grades />, roles: ["ADMIN", "TEACHER"] },
  { path: "/approvals", label: "Approvals", element: <Approvals />, roles: ["ADMIN"] },
  { path: "/me", label: "My progress", render: (user) => <MyProgress user={user} />, roles: ["STUDENT"] },
  { path: "/inbox", label: "Inbox", render: (user) => <Inbox user={user} />, roles: ["STUDENT"] },
  { path: "/risk", label: "Risk prediction", element: <Risk />, roles: ["ADMIN", "TEACHER"] },
  { path: "/messages", label: "Messages", element: <Messages />, roles: ["ADMIN", "TEACHER"] },
];

export default function App() {
  const [session, setSession] = useState(getSession);
  const [navHidden, setNavHidden] = useState(false);

  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = Math.max(window.scrollY, 0);
      if (Math.abs(y - last) < 5) return;
      setNavHidden(y > last && y > 250);
      last = y;
    };
  window.addEventListener("scroll", onScroll, { passive: true });
  return () => window.removeEventListener("scroll", onScroll);
}, []);

  if (!session) {
    return (
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login onLogin={setSession} />} />
          <Route path="/register" element={<Login key="register" onLogin={setSession} />} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </BrowserRouter>
    );
  }

  const pages = PAGES.filter((p) => p.roles.includes(session.user.role));

  const logout = () => {
    clearSession();
    setSession(null);
  };

  return (
    <BrowserRouter>
      <div className="layout">
        <nav className={`sidebar ${navHidden ? "nav-hidden" : ""}`}>
            <div className="brand">Student Assessment System</div>
            <div className="nav-links">
              {pages.map((p) => <NavLink key={p.path} to={p.path}>{p.label}</NavLink>)}
            </div>
          <button className="btn btn-sm btn-outline-secondary mt-3" onClick={logout}>Log out</button>
        </nav>
        <main className="content">
          {pages.length === 0 ? (
            <p>Your records page is coming soon.</p>
          ) : (
            <Routes>
              {pages.map((p) => <Route key={p.path} path={p.path} element={p.render ? p.render(session.user) : p.element} />)}
              <Route path="*" element={<Navigate to={pages[0].path} replace />} />
            </Routes>
          )}
        </main>
      </div>
    </BrowserRouter>
  );
}