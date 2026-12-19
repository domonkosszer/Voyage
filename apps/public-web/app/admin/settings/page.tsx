import { headers } from "next/headers";
import PasswordForm from "./PasswordForm";
export const dynamic = "force-dynamic";
export default async function SettingsPage() {
    let account: { name?: string; username?: string; authorities?: (string | { authority?: string })[] } | null = null;
    try { const backend = process.env.BACKEND_URL; if (backend) { const url = new URL("api/me", backend.endsWith("/") ? backend : backend + "/"); const res = await fetch(url, { headers: { cookie: (await headers()).get("cookie") ?? "" }, cache: "no-store", redirect: "manual" }); if (res.ok) account = await res.json(); } } catch { /* Unavailable is shown below. */ }
    return <div><p className="admin-eyebrow">WORKSPACE / PROFILE</p><h1 className="admin-heading">Your account.</h1><p className="admin-lead">Account details supplied by the workspace service. You can change your password below; profile editing and global settings are not available.</p><section className="admin-card" style={{ maxWidth: 560, marginTop: 32 }}><p className="admin-eyebrow">CURRENT SESSION</p>{account ? <ul className="admin-list"><li><span>Name</span>{account.name ?? account.username ?? "Not provided"}</li><li><span>Access</span>{account.authorities?.map(a => typeof a === "string" ? a : a.authority).filter(Boolean).join(", ") || "Not provided"}</li></ul> : <p>Account details unavailable.</p>}</section>{account && <PasswordForm />}</div>;
}
