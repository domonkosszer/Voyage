import { NextResponse } from "next/server";
import { backendError, backendUrl, publicUser, requireCsrf, sessionAdmin } from "../../_auth";

export const runtime = "nodejs";
const roles = ["SUPER_ADMIN", "ADMIN", "EDITOR", "AUTHOR", "VIEWER", "WORKER"];
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
    const auth = await sessionAdmin(req);
    if (auth instanceof NextResponse) return auth;
    const missing = requireCsrf(auth);
    if (missing) return missing;
    const { id } = await params;
    if (!/^[1-9][0-9]*$/.test(id) || !Number.isSafeInteger(Number(id))) return NextResponse.json({ error: "Invalid account ID." }, { status: 400 });
    let body: Record<string, unknown>;
    try { body = await req.json(); if (!body || typeof body !== "object" || Array.isArray(body)) throw Error(); }
    catch { return NextResponse.json({ error: "Invalid account request." }, { status: 400 }); }
    if (body.role === undefined && body.active === undefined) return NextResponse.json({ error: "Choose a role or status to update." }, { status: 400 });
    if (body.role !== undefined && !roles.includes(body.role as string)) return NextResponse.json({ error: "Select a valid role." }, { status: 400 });
    if (body.active !== undefined && typeof body.active !== "boolean") return NextResponse.json({ error: "Invalid account status." }, { status: 400 });
    if (auth.role !== "SUPER_ADMIN" && (body.role === "ADMIN" || body.role === "SUPER_ADMIN")) return NextResponse.json({ error: "Only a Super Admin can assign that role." }, { status: 403 });
    try {
        const res = await fetch(backendUrl(`api/admin/users/${id}`), { method: "PATCH", headers: { cookie: auth.cookie, "content-type": "application/json", "X-CSRF-TOKEN": auth.csrf! }, body: JSON.stringify({ ...(body.role !== undefined ? { role: body.role } : {}), ...(body.active !== undefined ? { active: body.active } : {}) }), redirect: "manual", cache: "no-store" });
        if (!res.ok) return backendError(res);
        return NextResponse.json(publicUser(await res.json()));
    } catch { return NextResponse.json({ error: "Account service unavailable." }, { status: 503 }); }
}
