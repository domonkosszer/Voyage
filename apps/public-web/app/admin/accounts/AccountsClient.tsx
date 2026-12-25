"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
type Role = "SUPER_ADMIN" | "ADMIN" | "EDITOR" | "AUTHOR" | "VIEWER" | "WORKER";
type Account = { id: number; username: string; role: Role; active: boolean };
type Activity = { actorUsername: string; targetUsername: string; action: string; occurredAt: string };
const commonRoles: Role[] = ["EDITOR", "AUTHOR", "VIEWER", "WORKER"];
const errorText = (data: unknown, fallback: string) => typeof data === "object" && data !== null && "error" in data && typeof data.error === "string" ? data.error : fallback;
async function responseJson(res: Response): Promise<unknown> { try { return await res.json(); } catch { return null; } }
function AccountRow({ user, role, username, onUpdated }: { user: Account; role: "ADMIN" | "SUPER_ADMIN"; username: string; onUpdated: (user: Account) => void }) {
    const [selected, setSelected] = useState<Role>(user.role);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState("");
    const own = user.username === username;
    const canManage = !own && (role === "SUPER_ADMIN" || !["SUPER_ADMIN", "ADMIN"].includes(user.role));
    const choices = role === "SUPER_ADMIN" ? (["SUPER_ADMIN", "ADMIN", ...commonRoles] as Role[]) : commonRoles;
    async function update(change: { role?: Role; active?: boolean }) {
        setBusy(true); setMessage("");
        try {
            const res = await fetch(`/api/session/users/${user.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(change) });
            const data = await responseJson(res);
            if (!res.ok) { setMessage(errorText(data, "Account update failed.")); return; }
            onUpdated(data as Account); setMessage("Account updated.");
        } catch { setMessage("Account service unavailable."); } finally { setBusy(false); }
    }
    return <li style={{ display: "block" }}><div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}><strong>{user.username}{own ? " (you)" : ""}</strong><span>{user.role.replaceAll("_", " ")} · {user.active ? "Active" : "Disabled"}</span></div>
        {canManage && <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "end", marginTop: 12 }}><label>Role <select aria-label={`Role for ${user.username}`} value={selected} disabled={busy} onChange={e => setSelected(e.target.value as Role)}>{choices.map(r => <option key={r} value={r}>{r.replaceAll("_", " ")}</option>)}</select></label><button type="button" disabled={busy || selected === user.role} onClick={() => void update({ role: selected })}>Save role</button><button type="button" disabled={busy} onClick={() => void update({ active: !user.active })}>{user.active ? "Disable" : "Enable"}</button></div>}
        {message && <p role="status" className={`admin-message ${message === "Account updated." ? "" : "admin-error"}`}>{message}</p>}</li>;
}
export default function AccountsClient({ role, username }: { role: "ADMIN" | "SUPER_ADMIN"; username: string }) {
    const [users, setUsers] = useState<Account[] | null>(null);
    const [activity, setActivity] = useState<Activity[] | null>(null);
    const [listingError, setListingError] = useState("");
    const [activityError, setActivityError] = useState("");
    const [message, setMessage] = useState("");
    const [created, setCreated] = useState(false);
    const [busy, setBusy] = useState(false);
    const load = useCallback((signal?: AbortSignal) => {
        return fetch("/api/session/users", { cache: "no-store", signal })
            .then(async res => {
                const data = await responseJson(res);
                if (signal?.aborted) return;
                if (!res.ok || !Array.isArray(data)) {
                    setListingError(errorText(data, "Account listing unavailable."));
                    return;
                }
                setUsers(data);
                setListingError("");
            })
            .catch(() => { if (!signal?.aborted) setListingError("Account service unavailable."); });
    }, []);
    const loadActivity = useCallback((signal?: AbortSignal) => {
        return fetch("/api/session/users/activity", { cache: "no-store", signal })
            .then(async res => {
                const data = await responseJson(res);
                if (signal?.aborted) return;
                if (!res.ok || !Array.isArray(data)) {
                    setActivityError(errorText(data, "Activity log unavailable."));
                    return;
                }
                setActivity(data);
                setActivityError("");
            })
            .catch(() => { if (!signal?.aborted) setActivityError("Activity log unavailable."); });
    }, []);
    useEffect(() => {
        const controller = new AbortController();
        void load(controller.signal);
        if (role === "SUPER_ADMIN") void loadActivity(controller.signal);
        return () => controller.abort();
    }, [load, loadActivity, role]);
    async function create(e: FormEvent<HTMLFormElement>) {
        e.preventDefault(); const form = e.currentTarget; const values = new FormData(form); setBusy(true); setMessage(""); setCreated(false);
        try {
            const res = await fetch("/api/session/users", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username: values.get("username"), password: values.get("password"), role: values.get("role") }) });
            const data = await responseJson(res);
            if (!res.ok) { setMessage(errorText(data, "Account creation failed.")); return; }
            form.reset(); setCreated(true); setMessage("Account created."); void load(); if (role === "SUPER_ADMIN") void loadActivity();
        } catch { setMessage("Account service unavailable."); } finally { setBusy(false); }
    }
    function updated(user: Account) { setUsers(current => current?.map(u => u.id === user.id ? user : u) ?? null); if (role === "SUPER_ADMIN") void loadActivity(); }
    const choices: Role[] = role === "SUPER_ADMIN" ? ["SUPER_ADMIN", "ADMIN", ...commonRoles] : commonRoles;
    return <><div className="admin-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 340px), 1fr))" }}><section className="admin-card"><p className="admin-eyebrow">DIRECTORY</p><h2 style={{ marginTop: 14 }}>Workspace members</h2>{listingError ? <p role="alert" className="admin-message admin-error">{listingError}</p> : users === null ? <p>Loading accounts…</p> : users.length === 0 ? <p>No accounts returned.</p> : <ul className="admin-list">{users.map(user => <AccountRow key={user.id} user={user} role={role} username={username} onUpdated={updated} />)}</ul>}</section><section className="admin-card"><p className="admin-eyebrow">NEW MEMBER</p><h2 style={{ marginTop: 14 }}>Create account</h2><p>Set a password of 12–256 characters and share it securely with the member.</p><form onSubmit={create} className="admin-form"><label>Username<input name="username" autoComplete="off" required maxLength={64} pattern="[A-Za-z0-9._-]+" /></label><label>Initial password<input name="password" type="password" autoComplete="new-password" minLength={12} maxLength={256} required /></label><label>Role<select name="role">{choices.map(r => <option key={r} value={r}>{r.replaceAll("_", " ")}</option>)}</select></label><button disabled={busy} type="submit">{busy ? "Creating…" : "Create account →"}</button></form>{message && <p role="status" className={`admin-message ${created ? "" : "admin-error"}`}>{message}</p>}</section></div>{role === "SUPER_ADMIN" && <section className="admin-card" style={{ marginTop: 24 }}><p className="admin-eyebrow">AUDIT</p><h2>Recent account activity</h2>{activityError ? <p role="alert" className="admin-message admin-error">{activityError}</p> : activity === null ? <p>Loading activity…</p> : activity.length === 0 ? <p>No activity recorded.</p> : <ul className="admin-list">{activity.map((item, i) => <li key={i}><span>{item.actorUsername} · {item.action} · {item.targetUsername}</span><time dateTime={item.occurredAt}>{item.occurredAt}</time></li>)}</ul>}</section>}</>;
}
