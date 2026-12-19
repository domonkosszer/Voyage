import { NextResponse } from "next/server";
import { backendError, backendUrl, requireCsrf, sessionAdmin } from "../_auth";
export const runtime = "nodejs";
export async function POST(req: Request) {
    const auth = await sessionAdmin(req, true);
    if (auth instanceof NextResponse) return auth;
    const missing = requireCsrf(auth);
    if (missing) return missing;
    let body: Record<string, unknown>;
    try { body = await req.json(); if (!body || typeof body !== "object" || Array.isArray(body)) throw Error(); }
    catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
    if (typeof body.currentPassword !== "string" || !body.currentPassword || typeof body.newPassword !== "string" || body.newPassword.length < 12 || body.newPassword.length > 256)
        return NextResponse.json({ error: "Enter your current password and a new password of 12–256 characters." }, { status: 400 });
    try {
        const res = await fetch(backendUrl("api/me/password"), { method: "POST", headers: { cookie: auth.cookie, "content-type": "application/json", "X-CSRF-TOKEN": auth.csrf! }, body: JSON.stringify({ currentPassword: body.currentPassword, newPassword: body.newPassword }), cache: "no-store", redirect: "manual" });
        if (!res.ok) return backendError(res, "password");
        return NextResponse.json({ ok: true });
    } catch { return NextResponse.json({ error: "Password change unavailable." }, { status: 503 }); }
}
