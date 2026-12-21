import { useEffect, useState } from "react";
import { api } from "../api.js";

export default function Approvals() {
  const [users, setUsers] = useState([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [tab, setTab] = useState("PENDING");

  useEffect(() => {
    let ignore = false;
    api.get(`/users/?status=${tab}`)
      .then((rows) => { if (!ignore) setUsers(rows); })
      .catch((e) => { if (!ignore) setError(e.message); });
    return () => { ignore = true; };
  }, [tab]);

  const load = () =>
    api.get(`/users/?status=${tab}`).then(setUsers).catch((e) => setError(e.message));

  const changeTab = (next) => { setError(""); setMessage(""); setUsers([]); setTab(next); };

  const decide = async (user, status) => {
    setError("");
    setMessage("");
    try {
      await api.put(`/users/${user.id}/status`, { status });
      setMessage(`${user.full_name ?? user.email} ${status === "ACTIVE" ? "approved" : "rejected"}.`);
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div>
      <h1>Approvals</h1>
      {error && <div className="alert alert-danger">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      <ul className="nav nav-pills mb-3">
        {[["PENDING", "Waiting"], ["REJECTED", "Rejected"]].map(([key, label]) => (
          <li className="nav-item" key={key}>
            <button className={`nav-link ${tab === key ? "active" : ""}`} onClick={() => changeTab(key)}>{label}</button>
          </li>
        ))}
      </ul>

      {users.length === 0 ? (
        <p className="text-muted">{tab === "PENDING" ? "No accounts waiting for approval." : "No rejected accounts."}</p>
      ) : (
        <table className="table table-sm align-middle">
          <thead>
            <tr><th>Role</th><th>ID</th><th>Name</th><th>Email</th><th></th></tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td><span className="tag tag-neutral">{u.role}</span></td>
                <td>{u.record_code}</td>
                <td>{u.full_name}</td>
                <td>{u.email}</td>
                <td className="text-end">
                  <button className="btn btn-sm btn-primary me-2" onClick={() => decide(u, "ACTIVE")}>{tab === "REJECTED" ? "Approve anyway" : "Approve"}</button>
                  {tab === "PENDING" && <button className="btn btn-sm btn-outline-danger" onClick={() => decide(u, "REJECTED")}>Reject</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}