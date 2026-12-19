import { headers } from "next/headers";
import AccountsClient from "./AccountsClient";
export const dynamic = "force-dynamic";
export default async function AccountsPage() {
    let role: "ADMIN" | "SUPER_ADMIN" | null = null;
    let username = "";
    try {
        const backend = process.env.BACKEND_URL;
        if (backend) {
            const res = await fetch(new URL("api/me", backend.endsWith("/") ? backend : backend + "/"), { headers: { cookie: (await headers()).get("cookie") ?? "" }, cache: "no-store", redirect: "manual" });
            if (res.ok) {
                const me = await res.json();
                if (Array.isArray(me.authorities)) {
                    role = me.authorities.includes("ROLE_SUPER_ADMIN") ? "SUPER_ADMIN" : me.authorities.includes("ROLE_ADMIN") ? "ADMIN" : null;
                    username = typeof me.name === "string" ? me.name : "";
                }
            }
        }
    } catch { /* Show authorization failure without exposing session data. */ }
    return <div><p className="admin-eyebrow">WORKSPACE / ACCESS</p><h1 className="admin-heading">Accounts.</h1><p className="admin-lead">Manage workspace accounts. Account changes are checked by the Spring service.</p>{role ? <AccountsClient role={role} username={username} /> : <p role="alert" className="admin-message admin-error">Account management unavailable. Please sign in again.</p>}</div>;
}
