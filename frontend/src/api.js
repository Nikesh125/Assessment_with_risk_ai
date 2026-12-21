const BASE = "http://127.0.0.1:8000";

export const getSession = () => {
  try {
    const session = JSON.parse(localStorage.getItem("session"));
    return session && session.token && session.user ? session : null;
  } catch {
    return null;
  }
};
export const saveSession = (session) => localStorage.setItem("session", JSON.stringify(session));
export const clearSession = () => localStorage.removeItem("session");

async function request(path, options = {}) {
  const session = getSession();
  const headers = { "Content-Type": "application/json" };
  if (session) headers.Authorization = `Bearer ${session.token}`;

  const res = await fetch(BASE + path, { ...options, headers });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && session) {
      clearSession();
      window.location.reload();
    }
    const detail = data && data.detail;
    
    if (typeof detail === "string") throw new Error(detail);
    if (Array.isArray(detail)) throw new Error(detail.map((d) => String(d.msg).replace(/^Value error, /, "")).join(", "));
    throw new Error("Request failed (" + res.status + ")");
  }
  return data;
}

export const api = {
  get: (path) => request(path),
  post: (path, body) => request(path, { method: "POST", body: JSON.stringify(body) }),
  put: (path, body) => request(path, { method: "PUT", body: JSON.stringify(body) }),
  del: (path) => request(path, { method: "DELETE" }),
};