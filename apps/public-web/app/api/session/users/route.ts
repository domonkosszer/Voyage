import { NextResponse } from "next/server";
import { backendError, backendUrl, publicUser, requireCsrf, sessionAdmin } from "../_auth";

export const runtime = "nodejs";
const roles = ["SUPER_ADMIN", "ADMIN", "EDITOR", "AUTHOR", "VIEWER", "WORKER"];
export async function GET(req: Request) {
    const auth = await sessionAdmin(req);
    if (auth instanceof NextResponse) return auth;
    try {
        const res = await fetch(backendUrl("api/admin/users"), { headers: { cookie: auth.cookie }, redirect: "manual", cache: "no-store" });
        if (!res.ok) return backendError(res);
        const data: unknown = await res.json();
        if (!Array.isArray(data)) throw Error("Invalid accounts");
        return NextResponse.json(data.map(publicUser));
    } catch { return NextResponse.json({ error: "Account service unavailable." }, { status: 503 }); }
}
export async function POST(req: Request) {
    const auth = await sessionAdmin(req);
    if (auth instanceof NextResponse) return auth;
    const missing = requireCsrf(auth);
    if (missing) return missing;
    let body: Record<string, unknown>;
    try { body = await req.json(); if (!body || typeof body !== "object" || Array.isArray(body)) throw Error(); }
    catch { return NextResponse.json({ error: "Invalid account request." }, { status: 400 }); }
    if (typeof body.username !== "string" || !/^[A-Za-z0-9._-]{1,64}$/.test(body.username)) return NextResponse.json({ error: "Username must be 1–64 letters, digits, dots, underscores or hyphens." }, { status: 400 });
    if (typeof body.password !== "string" || body.password.length < 12 || body.password.length > 256) return NextResponse.json({ error: "Password must be 12–256 characters." }, { status: 400 });
    if (!roles.includes(body.role as string)) return NextResponse.json({ error: "Select a valid role." }, { status: 400 });
    if (auth.role !== "SUPER_ADMIN" && (body.role === "ADMIN" || body.role === "SUPER_ADMIN")) return NextResponse.json({ error: "Only a Super Admin can assign that role." }, { status: 403 });
    try {
        const res = await fetch(backendUrl("api/admin/users"), { method: "POST", headers: { cookie: auth.cookie, "content-type": "application/json", "X-CSRF-TOKEN": auth.csrf! }, body: JSON.stringify({ username: body.username, password: body.password, role: body.role }), redirect: "manual", cache: "no-store" });
        if (!res.ok) return backendError(res);
        return NextResponse.json(publicUser(await res.json()));
    } catch { return NextResponse.json({ error: "Account service unavailable." }, { status: 503 }); }
}
