import { NextResponse } from "next/server";
import { cmsActor, sameOrigin, type CmsRole } from "@/lib/admin-auth";

export type AdminSession = { cookie: string; csrf?: string; role: CmsRole; name: string };
export function hasAdminRole(me: unknown): boolean {
    if (!me || typeof me !== "object" || !("authorities" in me) || !Array.isArray(me.authorities)) return false;
    return me.authorities.some((role: unknown) => {
        const authority = typeof role === "string" ? role : role && typeof role === "object" && "authority" in role ? role.authority : null;
        return authority === "ROLE_ADMIN" || authority === "ROLE_SUPER_ADMIN";
    });
}
export function backendUrl(path: string): URL {
    const backend = process.env.BACKEND_URL;
    if (!backend) throw Error("Backend unavailable");
    const root = new URL(backend.endsWith("/") ? backend : backend + "/");
    if (!["http:", "https:"].includes(root.protocol) || root.username || root.password) throw Error("Invalid backend URL");
    return new URL(path, root);
}
export async function sessionAdmin(req: Request, allowCms = false): Promise<AdminSession | NextResponse> {
    if (req.method !== "GET" && !sameOrigin(req)) return NextResponse.json({ error: "Cross-origin request denied" }, { status: 403 });
    const cookie = req.headers.get("cookie") ?? "";
    if (!cookie) return NextResponse.json({ error: "Admin authorization required" }, { status: 401 });
    try {
        const res = await fetch(backendUrl("api/me"), { headers: { cookie }, cache: "no-store", redirect: "manual" });
        if (!res.ok) throw Error();
        const me = await res.json();
        const actor = cmsActor(me);
        if (!actor || (!allowCms && !hasAdminRole(me))) throw Error();
        return { cookie, csrf: typeof me.csrfToken === "string" && me.csrfToken ? me.csrfToken : undefined,
            role: actor.role, name: actor.username };
    } catch { return NextResponse.json({ error: "Admin authorization required" }, { status: 401 }); }
}
export function requireCsrf(auth: AdminSession): NextResponse | null {
    return auth.csrf ? null : NextResponse.json({ error: "Session security token unavailable. Refresh the page and sign in again." }, { status: 503 });
}
/** Only return vetted messages; upstream error bodies may contain internal or sensitive data. */
export async function backendError(res: Response, context: "account" | "password" = "account"): Promise<NextResponse> {
    let detail = "";
    try { const data = await res.json(); if (typeof data?.detail === "string") detail = data.detail.toLowerCase(); } catch { /* Ignore untrusted response bodies. */ }
    if (res.status === 401) return NextResponse.json({ error: "Session expired. Please sign in again." }, { status: 401 });
    if (res.status === 403) return NextResponse.json({ error: context === "password" && detail.includes("current password incorrect") ? "Current password is incorrect." : "Permission denied or session security token rejected. Refresh and try again." }, { status: 403 });
    if (res.status === 404) return NextResponse.json({ error: "Account not found or endpoint unavailable." }, { status: 404 });
    if (res.status === 409) return NextResponse.json({ error: detail.includes("username exists") ? "Username already exists." : detail.includes("last active super admin") ? "Cannot remove the last active Super Admin." : detail.includes("own role") ? "You cannot change your own role or disable your own account." : "Account conflict. Refresh and try again." }, { status: 409 });
    if (res.status === 400) return NextResponse.json({ error: context === "password" ? "New password must be 12–256 characters." : detail.includes("password") ? "Password must be 12–256 characters." : detail.includes("username") ? "Username must be 1–64 letters, digits, dots, underscores or hyphens." : detail.includes("role") ? "Select a valid role or account status." : "Invalid account request." }, { status: 400 });
    return NextResponse.json({ error: `${context === "password" ? "Password" : "Account"} service unavailable.` }, { status: 503 });
}
export function publicUser(value: unknown) {
    if (!value || typeof value !== "object") throw Error("Invalid account response");
    const u = value as Record<string, unknown>;
    if (!Number.isSafeInteger(u.id) || typeof u.username !== "string" || typeof u.role !== "string" || typeof u.active !== "boolean") throw Error("Invalid account response");
    return { id: u.id, username: u.username, role: u.role, active: u.active };
}
