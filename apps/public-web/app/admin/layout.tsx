import { redirect } from "next/navigation";
import { headers } from "next/headers";
import Link from "next/link";
import AdminNav from "@/components/admin/AdminNav";
import LogoutButton from "./LogoutButton";
import { cmsActor } from "@/lib/admin-auth";
import "./admin.css";
import "./admin-monochrome.css";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
    const backend = process.env.BACKEND_URL;
    if (!backend) return <div className="admin-unavailable"><h1>Workspace unavailable</h1><p>Configure BACKEND_URL and start the workspace API to access admin.</p><Link href="/">Back to site →</Link></div>;
    const cookie = (await headers()).get("cookie") ?? "";
    let me: { name?: string; username?: string; authorities?: unknown } | null = null;
    try {
        const url = new URL("api/me", backend.endsWith("/") ? backend : backend + "/");
        if (!(["http:", "https:"].includes(url.protocol))) throw Error();
        const res = await fetch(url, { headers: { cookie }, cache: "no-store", redirect: "manual" });
        if (res.ok) me = await res.json();
    } catch {
        return <div className="admin-unavailable"><h1>Workspace unavailable</h1><p>The account service could not be reached. Please try again later.</p><Link href="/login">Back to sign in →</Link></div>;
    }
    if (!me) redirect("/login");
    const actor = cmsActor(me);
    if (!actor) redirect("/");
    const account = me!;
    return <div className="admin-shell"><aside className="admin-sidebar"><Link href="/admin" className="admin-logo">VOYAGE<span>®</span><small>OFFICE / CONTROL ROOM</small></Link><AdminNav role={actor.role} /><div className="admin-sidefoot"><Link href="/">View live site ↗</Link><LogoutButton /></div></aside><div className="admin-body"><header className="admin-topbar"><div><span className="admin-topmark">V /</span> WORKSPACE</div><div className="admin-identity"><span className="admin-status" /> {account.name ?? account.username ?? "Administrator"}</div></header><main className="admin-main">{children}</main></div></div>;
}
