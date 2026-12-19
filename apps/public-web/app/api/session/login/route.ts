import { NextResponse } from "next/server";
import { sameOrigin } from "@/lib/admin-auth";
import { cmsActor } from "@/lib/admin-auth";

export const runtime = "nodejs";
export async function POST(req: Request) {
    if (!sameOrigin(req)) return NextResponse.json({ error: "Cross-origin request denied" }, { status: 403 });
    const backend = process.env.BACKEND_URL;
    if (!backend) return NextResponse.json({ error: "Login unavailable: backend not configured" }, { status: 503 });
    let url: URL;
    try {
        url = new URL("login", backend.endsWith("/") ? backend : backend + "/");
        if (!(["http:", "https:"].includes(url.protocol))) throw Error();
    } catch { return NextResponse.json({ error: "Invalid backend configuration" }, { status: 503 }); }
    let data: unknown;
    try { data = await req.json(); } catch { return NextResponse.json({ error: "Invalid request" }, { status: 400 }); }
    const input = data as { username?: unknown; password?: unknown };
    if (typeof input?.username !== "string" || typeof input?.password !== "string" || !input.username || !input.password || input.username.length > 256 || input.password.length > 1024)
        return NextResponse.json({ error: "Enter a username and password" }, { status: 400 });
    try {
        const form = new URLSearchParams({ username: input.username, password: input.password });
        const login = await fetch(url, { method: "POST", body: form, headers: { "content-type": "application/x-www-form-urlencoded" }, redirect: "manual", cache: "no-store" });
        const session = login.headers.getSetCookie().map(c => /^JSESSIONID=([^;]+)/.exec(c)?.[1]).find(Boolean);
        if (!session || !login.ok && ![301, 302, 303].includes(login.status))
            return NextResponse.json({ error: "Invalid username or password" }, { status: 401 });
        const me = await fetch(new URL("api/me", url), { headers: { cookie: `JSESSIONID=${session}` }, redirect: "manual", cache: "no-store" });
        if (!me.ok) return NextResponse.json({ error: "Invalid username or password" }, { status: 401 });
        const account: unknown = await me.json();
        if (!cmsActor(account)) return NextResponse.json({ error: "This account does not have CMS access" }, { status: 403 });
        const result = NextResponse.json({ ok: true });
        result.cookies.set("JSESSIONID", session, { httpOnly: true, secure: req.url.startsWith("https:"), sameSite: "lax", path: "/" });
        return result;
    } catch { return NextResponse.json({ error: "Authentication service unavailable" }, { status: 503 }); }
}
