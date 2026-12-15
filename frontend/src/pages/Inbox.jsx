import { useEffect, useState } from "react";
import { api } from "../api.js";

const KINDS = { CLASS: ["tag-neutral", "Class"], ASSIGNMENT: ["tag-warn", "Assignment"] };
const FILTERS = [["ALL", "All"], ["CLASS", "Classes"], ["ASSIGNMENT", "Assignments"]];
const today = () => new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD in local time

// The server may send times without a zone, treat those as UTC
const when = (s) => new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(s) ? s : s + "Z").toLocaleString();

export default function Inbox({ user }) {
  const seenKey = `inboxSeen_${user.id}`;
  const [messages, setMessages] = useState(null);
  const [filter, setFilter] = useState("ALL");
  const [seen] = useState(() => {
    try { return localStorage.getItem(seenKey) || ""; } catch { return ""; }
  });
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/messages/inbox")
      .then((rows) => {
        setMessages(rows);
        try {
          if (rows.length) localStorage.setItem(seenKey, rows.map((m) => m.created_at).sort().at(-1));
        } catch { /* storage can be blocked, the page still works */ }
      })
      .catch((e) => setError(e.message));
  }, [seenKey]);

  if (error) return <div className="alert alert-danger">{error}</div>;
  if (!messages) return <p className="text-muted">Loading...</p>;

  const shown = messages.filter((m) => filter === "ALL" || m.kind === filter);
  const unread = messages.filter((m) => m.created_at > seen).length;

  return (
    <div>
      <h1>Inbox</h1>
      <p className="text-muted">
        Messages from your teachers and the admin{unread > 0 ? ` · ${unread} new` : ""}
      </p>

      <ul className="nav nav-tabs mb-3">
        {FILTERS.map(([value, label]) => (
          <li className="nav-item" key={value}>
            <button className={`nav-link ${filter === value ? "active" : ""}`} onClick={() => setFilter(value)}>{label}</button>
          </li>
        ))}
      </ul>

      {shown.length === 0 ? (
        <p className="text-muted">{messages.length === 0 ? "No messages yet." : "No messages in this category."}</p>
      ) : (
        <div className="d-grid gap-3">
          {shown.map((m) => {
            const [cls, label] = KINDS[m.kind] || KINDS.CLASS;
            const overdue = m.kind === "ASSIGNMENT" && m.due_date && m.due_date < today();
            return (
              <div className="stat" key={m.id}>
                <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                  <span className={`tag ${cls}`}>{label}</span>
                  {m.created_at > seen && <span className="tag tag-good">New</span>}
                  <strong>{m.title}</strong>
                </div>
                <div className="small text-muted mb-2">
                  From {m.sender_name}
                  {m.sub_id ? ` · ${m.sub_id} ${m.subject_name}` : m.semester ? ` · Semester ${m.semester}` : ""}
                  {` · ${when(m.created_at)}`}
                </div>
                <div style={{ whiteSpace: "pre-wrap" }}>{m.body}</div>
                {m.due_date && (
                  <div className={`small mt-2 ${overdue ? "text-danger" : "text-muted"}`}>
                    Due {m.due_date}{overdue ? " (past due)" : ""}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}