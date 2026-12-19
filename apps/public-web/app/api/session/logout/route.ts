import { NextResponse } from "next/server";
import { sameOrigin } from "@/lib/admin-auth";

export async function POST(req: Request) {
    if (!sameOrigin(req)) return NextResponse.json({ error: "Cross-origin request denied" }, { status: 403 });
    const backend = process.env.BACKEND_URL;
    const session = req.headers.get("cookie")?.match(/(?:^|;\s*)JSESSIONID=([^;]+)/)?.[1];
    if (backend && session) {
        try {
            const url = new URL("logout", backend.endsWith("/") ? backend : backend + "/");
            if (["http:", "https:"].includes(url.protocol)) await fetch(url, { method: "POST", headers: { cookie: `JSESSIONID=${session}` }, redirect: "manual", cache: "no-store" });
        } catch { /* Clear the local cookie even when the backend is unavailable. */ }
    }
    const response = NextResponse.json({ ok: true });
    response.cookies.set("JSESSIONID", "", { path: "/", httpOnly: true, maxAge: 0, sameSite: "lax" });
    return response;
}
